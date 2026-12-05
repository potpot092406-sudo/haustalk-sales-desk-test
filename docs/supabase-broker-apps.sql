-- HAUSTALK Sales Desk — public broker applications
-- Run this ONCE in the Supabase dashboard: SQL Editor → New query → paste everything → Run.
-- It is safe to run again. It does not touch public.docs or any existing data.
-- THEN run supabase-broker-uploads.sql (online document upload). If you ever run this file again, run that one again after it.
--
-- What it sets up
--   • public.broker_apps — one row per "Apply as a broker" submission from the login page.
--   • The public (not logged in) can do exactly two things, both through functions:
--       submit_broker_app(...)   add one application
--       broker_app_status(...)   see the status and date of the latest application for one mobile number
--     They cannot read, list, change or delete applications.
--   • Signed-in staff can read the applications and change their status.
--   • Each application carries a requirements checklist (Submitted / Accepted / Verified per requirement), ticked by
--     office staff through broker_app_req(...). The applicant sees the progress through broker_app_status(...).

create table if not exists public.broker_apps (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  mobile      text not null,                       -- 11 digits, starts with 09
  email       text not null default '',
  biz         text not null default '',
  btype       text not null default 'individual',  -- 'individual' or 'corp'
  note        text not null default '',
  status      text not null default 'pending' check (status in ('pending','approved','dismissed')),
  created_at  timestamptz not null default now(),
  handled_at  timestamptz,
  handled_by  text
);
create index if not exists broker_apps_mobile_idx on public.broker_apps (mobile, created_at desc);

-- The requirements checklist of an application: reqs -> key -> {sAt,sBy,aAt,aBy,vAt,vBy}
-- (Submitted / Accepted / Verified: when, and by which staff member). Keys: baf, prc, dhsud, bir, amla, photos, sec.
alter table public.broker_apps add column if not exists reqs jsonb not null default '{}'::jsonb;

alter table public.broker_apps enable row level security;

-- True for office staff: the shared office login, or an office account's own login (staff = true in app_metadata).
-- False for a broker's own login and for the public.
create or replace function public.ht_is_staff() returns boolean
language sql stable as $$
  select coalesce(auth.role(), '') = 'authenticated'
     and (coalesce(auth.jwt() -> 'app_metadata' ->> 'personId', '') = ''
          or coalesce(auth.jwt() -> 'app_metadata' ->> 'staff', '') = 'true')
$$;
grant execute on function public.ht_is_staff() to anon, authenticated;

drop policy if exists "staff read broker applications" on public.broker_apps;
create policy "staff read broker applications" on public.broker_apps
  for select to authenticated using (public.ht_is_staff());

drop policy if exists "staff update broker applications" on public.broker_apps;
create policy "staff update broker applications" on public.broker_apps
  for update to authenticated using (public.ht_is_staff()) with check (public.ht_is_staff());

-- No insert or delete policy on purpose: the public adds rows only through the function below.
revoke all on table public.broker_apps from anon, authenticated;
grant select, update on table public.broker_apps to authenticated;

-- Mobile numbers are stored as 11 digits ("09171234567"), whatever spacing or +63 prefix was typed.
create or replace function public.ht_norm_mobile(p text) returns text
language sql immutable as $$
  select case
    when d ~ '^639[0-9]{9}$' then '0' || substr(d, 3)
    when d ~ '^09[0-9]{9}$'  then d
    else null end
  from (select regexp_replace(coalesce(p, ''), '[^0-9]', '', 'g') as d) x
$$;

create or replace function public.submit_broker_app(
  p_name text, p_mobile text, p_email text default '', p_biz text default '',
  p_btype text default 'individual', p_note text default '')
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_mobile text := public.ht_norm_mobile(p_mobile);
  v_name   text := btrim(coalesce(p_name, ''));
  v_row    public.broker_apps;
begin
  if v_mobile is null then raise exception 'bad_mobile'; end if;
  if char_length(v_name) < 2 or char_length(v_name) > 120 then raise exception 'bad_name'; end if;
  -- simple limits so the public form cannot be used to flood the table
  if (select count(*) from public.broker_apps where mobile = v_mobile and created_at > now() - interval '1 day') >= 3 then
    raise exception 'too_many';
  end if;
  if (select count(*) from public.broker_apps where created_at > now() - interval '1 day') >= 200 then
    raise exception 'busy';
  end if;
  insert into public.broker_apps (name, mobile, email, biz, btype, note)
  values (v_name, v_mobile,
          left(btrim(coalesce(p_email, '')), 160),
          left(btrim(coalesce(p_biz, '')), 160),
          case when p_btype = 'corp' then 'corp' else 'individual' end,
          left(btrim(coalesce(p_note, '')), 1000))
  returning * into v_row;
  return jsonb_build_object('id', v_row.id, 'status', v_row.status, 'created_at', v_row.created_at);
end
$$;

-- What the applicant sees: status, date, and the progress of each requirement (dates only — no staff names).
create or replace function public.broker_app_status(p_mobile text)
returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('status', a.status, 'created_at', a.created_at, 'btype', a.btype,
           'reqs', coalesce((select jsonb_object_agg(e.key, jsonb_build_object(
                                'sAt', coalesce(e.value ->> 'sAt', ''), 'aAt', coalesce(e.value ->> 'aAt', ''), 'vAt', coalesce(e.value ->> 'vAt', '')))
                             from jsonb_each(a.reqs) e), '{}'::jsonb))
  from public.broker_apps a
  where a.mobile = public.ht_norm_mobile(p_mobile)
  order by a.created_at desc
  limit 1
$$;

-- Office staff tick or untick one step of one requirement. Accepting also marks it submitted; verifying needs it accepted;
-- unticking a step clears the steps after it. Errors: not_allowed, bad_req, no_app, not_accepted.
create or replace function public.broker_app_req(p_id uuid, p_key text, p_step text, p_on boolean, p_by text default '')
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_reqs jsonb;
  r      jsonb;
  v_now  text := to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"');
  v_by   text := left(btrim(coalesce(p_by, '')), 80);
begin
  if not public.ht_is_staff() then raise exception 'not_allowed'; end if;
  if p_key not in ('baf', 'prc', 'dhsud', 'bir', 'amla', 'photos', 'sec')
     or p_step not in ('submitted', 'accepted', 'verified') then raise exception 'bad_req'; end if;
  select reqs into v_reqs from public.broker_apps where id = p_id for update;
  if not found then raise exception 'no_app'; end if;
  r := coalesce(v_reqs -> p_key, '{}'::jsonb);
  if p_on then
    if p_step = 'submitted' then
      if coalesce(r ->> 'sAt', '') = '' then r := r || jsonb_build_object('sAt', v_now, 'sBy', v_by); end if;
    elsif p_step = 'accepted' then
      if coalesce(r ->> 'sAt', '') = '' then r := r || jsonb_build_object('sAt', v_now, 'sBy', v_by); end if;
      r := r || jsonb_build_object('aAt', v_now, 'aBy', v_by);
    else
      if coalesce(r ->> 'aAt', '') = '' then raise exception 'not_accepted'; end if;
      r := r || jsonb_build_object('vAt', v_now, 'vBy', v_by);
    end if;
  else
    if p_step = 'submitted' then r := r || jsonb_build_object('sAt', '', 'sBy', ''); end if;
    if p_step in ('submitted', 'accepted') then r := r || jsonb_build_object('aAt', '', 'aBy', ''); end if;
    r := r || jsonb_build_object('vAt', '', 'vBy', '');
  end if;
  v_reqs := coalesce(v_reqs, '{}'::jsonb) || jsonb_build_object(p_key, r);
  update public.broker_apps set reqs = v_reqs where id = p_id;
  return v_reqs;
end
$$;

revoke all on function public.broker_app_req(uuid, text, text, boolean, text) from public;
grant execute on function public.broker_app_req(uuid, text, text, boolean, text) to authenticated;   -- checked inside: office login only
revoke all on function public.submit_broker_app(text, text, text, text, text, text) from public;
revoke all on function public.broker_app_status(text) from public;
grant execute on function public.submit_broker_app(text, text, text, text, text, text) to anon, authenticated;
grant execute on function public.broker_app_status(text) to anon, authenticated;
grant execute on function public.ht_norm_mobile(text) to anon, authenticated;

-- Optional: lets the Users page update by itself when a new application arrives.
do $$
begin
  alter publication supabase_realtime add table public.broker_apps;
exception when others then null;   -- already added, or realtime not enabled: the page still refreshes when opened
end
$$;
