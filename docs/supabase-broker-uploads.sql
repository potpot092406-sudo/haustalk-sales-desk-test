-- HAUSTALK Sales Desk — applicants upload their accreditation documents online
-- Run from the Supabase SQL Editor AFTER supabase-broker-apps.sql. Safe to run again.
-- (If you ever run supabase-broker-apps.sql again, run this file again after it.)
--
-- What it sets up
--   • Each application gets a short code (HT-7K3P) that the applicant keeps, and a long secret token their browser remembers.
--     With the mobile number + code they can open their application on another phone or computer.
--   • A private storage bucket "broker-docs". An applicant can only ADD files to their own application's folder
--     (bucket path <application id>/<token>/<requirement>-<time>.<ext>). They cannot list, open, change or delete files.
--     Only signed-in office staff can open the files.
--   • Each requirement now has two stages:
--       1. Online:   file (uploaded by the applicant) → oAt/oBy  OK, or fAt/fBy/fNote  Needs fixing (they see the note, upload again)
--       2. Originals at the office, as before: sAt Submitted → aAt Accepted → vAt Verified
--     A requirement is cleared online when it is OK or already Submitted at the office. All cleared → "Ready to pass — bring the originals".
--
-- Public functions (no sign-in):  submit_broker_app, broker_app_status (mobile only: progress, no files or notes),
--                                  broker_app_open (mobile + code → access), broker_app_view, broker_app_file
-- Office functions:                broker_app_req (tick / untick), broker_app_fix (needs fixing + note)

-- ---------------------------------------------------------------- columns
alter table public.broker_apps add column if not exists code  text;
alter table public.broker_apps add column if not exists token text;

create or replace function public.ht_new_app_code() returns text
language plpgsql volatile set search_path = '' as $$
declare
  v_abc text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';   -- no I, L, O, 0, 1 (easy to misread)
  v     text;
  i     int;
begin
  loop
    v := 'HT-';
    for i in 1..4 loop v := v || substr(v_abc, 1 + floor(random() * 31)::int, 1); end loop;
    exit when not exists (select 1 from public.broker_apps a where a.code = v);
  end loop;
  return v;
end
$$;

-- applications sent before this update get a code and token too (the office can tell the applicant their code)
update public.broker_apps set code = public.ht_new_app_code() where code is null;
update public.broker_apps set token = replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '') where token is null;
create unique index if not exists broker_apps_code_idx on public.broker_apps (code);

-- failed "mobile + code" attempts, to stop guessing (nobody can read this table)
create table if not exists public.broker_app_tries (mobile text not null, at timestamptz not null default now());
create index if not exists broker_app_tries_idx on public.broker_app_tries (mobile, at desc);
alter table public.broker_app_tries enable row level security;
revoke all on table public.broker_app_tries from anon, authenticated;

-- ---------------------------------------------------------------- storage
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('broker-docs', 'broker-docs', false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- May this new file go in? Only into the folder of a pending application whose token matches, for a known requirement, max 30 files.
create or replace function public.ht_app_upload_ok(p_name text) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare
  v_id   uuid;
  v_tok  text := split_part(coalesce(p_name, ''), '/', 2);
  v_key  text := split_part(split_part(coalesce(p_name, ''), '/', 3), '-', 1);
begin
  if coalesce(array_length(string_to_array(coalesce(p_name, ''), '/'), 1), 0) <> 3 then return false; end if;
  begin v_id := split_part(p_name, '/', 1)::uuid; exception when others then return false; end;
  if v_key not in ('baf', 'prc', 'dhsud', 'bir', 'amla', 'photos', 'sec') or length(v_tok) < 32 then return false; end if;
  if not exists (select 1 from public.broker_apps a where a.id = v_id and a.status = 'pending' and a.token = v_tok) then return false; end if;
  if (select count(*) from storage.objects o where o.bucket_id = 'broker-docs' and o.name like v_id::text || '/%') >= 30 then return false; end if;
  return true;
end
$$;
grant execute on function public.ht_app_upload_ok(text) to anon, authenticated;

drop policy if exists "applicants add broker documents" on storage.objects;
create policy "applicants add broker documents" on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'broker-docs' and public.ht_app_upload_ok(name));
drop policy if exists "staff open broker documents" on storage.objects;
create policy "staff open broker documents" on storage.objects for select to authenticated
  using (bucket_id = 'broker-docs' and public.ht_is_staff());

-- ---------------------------------------------------------------- what the applicant sees (no staff names)
create or replace function public.ht_app_public(a public.broker_apps, p_full boolean) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('id', a.id, 'status', a.status, 'created_at', a.created_at, 'btype', a.btype)
    || case when p_full then jsonb_build_object('name', a.name, 'code', a.code, 'email', a.email, 'biz', a.biz) else '{}'::jsonb end
    || jsonb_build_object('reqs', coalesce((select jsonb_object_agg(e.key,
         jsonb_build_object('sAt', coalesce(e.value ->> 'sAt', ''), 'aAt', coalesce(e.value ->> 'aAt', ''),
                            'vAt', coalesce(e.value ->> 'vAt', ''), 'fAt', coalesce(e.value ->> 'fAt', ''), 'oAt', coalesce(e.value ->> 'oAt', ''))
         || case when p_full then jsonb_build_object('fNote', coalesce(e.value ->> 'fNote', ''),
              'file', case when e.value ? 'file' and coalesce(e.value -> 'file' ->> 'path', '') <> ''
                           then jsonb_build_object('name', e.value -> 'file' ->> 'name', 'size', e.value -> 'file' -> 'size', 'at', e.value -> 'file' ->> 'at')
                           else null end)
            else '{}'::jsonb end)
       from jsonb_each(a.reqs) e), '{}'::jsonb))
$$;

-- ---------------------------------------------------------------- submit (now returns the code and token)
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
  if (select count(*) from public.broker_apps where mobile = v_mobile and created_at > now() - interval '1 day') >= 3 then
    raise exception 'too_many';
  end if;
  if (select count(*) from public.broker_apps where created_at > now() - interval '1 day') >= 200 then
    raise exception 'busy';
  end if;
  insert into public.broker_apps (name, mobile, email, biz, btype, note, code, token)
  values (v_name, v_mobile,
          left(btrim(coalesce(p_email, '')), 160),
          left(btrim(coalesce(p_biz, '')), 160),
          case when p_btype = 'corp' then 'corp' else 'individual' end,
          left(btrim(coalesce(p_note, '')), 1000),
          public.ht_new_app_code(),
          replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''))
  returning * into v_row;
  return jsonb_build_object('id', v_row.id, 'status', v_row.status, 'created_at', v_row.created_at, 'code', v_row.code, 'token', v_row.token);
end
$$;

-- mobile only: the progress of the latest application (no files, notes, name or code)
create or replace function public.broker_app_status(p_mobile text)
returns jsonb
language sql stable security definer set search_path = public as $$
  select public.ht_app_public(a, false)
  from public.broker_apps a
  where a.mobile = public.ht_norm_mobile(p_mobile)
  order by a.created_at desc
  limit 1
$$;

-- mobile + code → {ok, id, token}. A wrong code is counted; 8 wrong tries in an hour locks that number for the hour.
create or replace function public.broker_app_open(p_mobile text, p_code text)
returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare
  v_m    text := public.ht_norm_mobile(p_mobile);
  v_code text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  v_id   uuid;
  v_tok  text;
begin
  if v_m is null then return jsonb_build_object('ok', false, 'reason', 'bad_mobile'); end if;
  if (select count(*) from public.broker_app_tries t where t.mobile = v_m and t.at > now() - interval '1 hour') >= 8
     or (select count(*) from public.broker_app_tries t where t.at > now() - interval '1 hour') >= 500 then
    return jsonb_build_object('ok', false, 'reason', 'too_many_tries');
  end if;
  if length(v_code) = 6 and left(v_code, 2) = 'HT' then v_code := substr(v_code, 3); end if;
  select a.id, a.token into v_id, v_tok from public.broker_apps a
   where a.mobile = v_m and replace(a.code, 'HT-', '') = v_code order by a.created_at desc limit 1;
  if v_id is null then
    insert into public.broker_app_tries (mobile) values (v_m);
    delete from public.broker_app_tries where at < now() - interval '1 day';
    return jsonb_build_object('ok', false, 'reason', 'bad_code');
  end if;
  return jsonb_build_object('ok', true, 'id', v_id, 'token', v_tok);
end
$$;

-- with the token: everything the applicant needs (their files' names, the office's notes)
create or replace function public.broker_app_view(p_id uuid, p_token text)
returns jsonb
language sql stable security definer set search_path = public as $$
  select public.ht_app_public(a, true) from public.broker_apps a
  where a.id = p_id and a.token = p_token and length(coalesce(p_token, '')) >= 32
$$;

-- after a file is uploaded to the bucket: record it on the requirement (it waits for the office's online check again)
create or replace function public.broker_app_file(p_id uuid, p_token text, p_key text, p_path text, p_name text, p_type text, p_size bigint)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_reqs jsonb;
  r      jsonb;
  v_now  text := to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"');
begin
  select reqs into v_reqs from public.broker_apps
   where id = p_id and token = p_token and length(coalesce(p_token, '')) >= 32 and status = 'pending' for update;
  if not found then raise exception 'no_access'; end if;
  if p_key not in ('baf', 'prc', 'dhsud', 'bir', 'amla', 'photos', 'sec') then raise exception 'bad_req'; end if;
  -- the path must be in this application's own folder (only the token holder can put a file there)
  if left(coalesce(p_path, ''), length(p_id::text || '/' || p_token || '/' || p_key || '-')) <> p_id::text || '/' || p_token || '/' || p_key || '-'
     or p_path ~ '\.\.' or length(p_path) > 300 then
    raise exception 'no_file';
  end if;
  r := coalesce(v_reqs -> p_key, '{}'::jsonb);
  if coalesce(r ->> 'oAt', '') <> '' or coalesce(r ->> 'sAt', '') <> '' then raise exception 'already_ok'; end if;
  r := r || jsonb_build_object('fAt', '', 'fBy', '', 'fNote', '',
            'file', jsonb_build_object('path', p_path, 'name', left(coalesce(p_name, 'file'), 120),
                                       'type', left(coalesce(p_type, ''), 60), 'size', coalesce(p_size, 0), 'at', v_now));
  update public.broker_apps set reqs = coalesce(v_reqs, '{}'::jsonb) || jsonb_build_object(p_key, r) where id = p_id;
  return public.broker_app_view(p_id, p_token);
end
$$;

-- ---------------------------------------------------------------- office
-- Tick / untick. Online: ok (checked, clears a "needs fixing" note). Originals: submitted → accepted → verified (needs accepted).
-- Errors: not_allowed, bad_req, no_app, not_accepted.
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
     or p_step not in ('ok', 'submitted', 'accepted', 'verified') then raise exception 'bad_req'; end if;
  select reqs into v_reqs from public.broker_apps where id = p_id for update;
  if not found then raise exception 'no_app'; end if;
  r := coalesce(v_reqs -> p_key, '{}'::jsonb);
  if p_step = 'ok' then
    r := r || case when p_on then jsonb_build_object('oAt', v_now, 'oBy', v_by, 'fAt', '', 'fBy', '', 'fNote', '')
                   else jsonb_build_object('oAt', '', 'oBy', '') end;
  elsif p_on then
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

-- Needs fixing: the note goes to the applicant and the online OK is cleared. Errors: not_allowed, bad_req, no_app, bad_note.
create or replace function public.broker_app_fix(p_id uuid, p_key text, p_note text, p_by text default '')
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_reqs jsonb;
  r      jsonb;
  v_note text := left(btrim(coalesce(p_note, '')), 500);
  v_now  text := to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"');
begin
  if not public.ht_is_staff() then raise exception 'not_allowed'; end if;
  if p_key not in ('baf', 'prc', 'dhsud', 'bir', 'amla', 'photos', 'sec') then raise exception 'bad_req'; end if;
  if char_length(v_note) < 3 then raise exception 'bad_note'; end if;
  select reqs into v_reqs from public.broker_apps where id = p_id for update;
  if not found then raise exception 'no_app'; end if;
  r := coalesce(v_reqs -> p_key, '{}'::jsonb) || jsonb_build_object('fAt', v_now, 'fBy', left(btrim(coalesce(p_by, '')), 80), 'fNote', v_note,
                                                                   'oAt', '', 'oBy', '');
  v_reqs := coalesce(v_reqs, '{}'::jsonb) || jsonb_build_object(p_key, r);
  update public.broker_apps set reqs = v_reqs where id = p_id;
  return v_reqs;
end
$$;

-- ---------------------------------------------------------------- permissions
revoke all on function public.ht_new_app_code() from public, anon, authenticated;
revoke all on function public.ht_app_public(public.broker_apps, boolean) from public, anon, authenticated;
revoke all on function public.submit_broker_app(text, text, text, text, text, text) from public;
revoke all on function public.broker_app_status(text) from public;
revoke all on function public.broker_app_open(text, text) from public;
revoke all on function public.broker_app_view(uuid, text) from public;
revoke all on function public.broker_app_file(uuid, text, text, text, text, text, bigint) from public;
revoke all on function public.broker_app_req(uuid, text, text, boolean, text) from public;
revoke all on function public.broker_app_fix(uuid, text, text, text) from public;
grant execute on function public.submit_broker_app(text, text, text, text, text, text) to anon, authenticated;
grant execute on function public.broker_app_status(text) to anon, authenticated;
grant execute on function public.broker_app_open(text, text) to anon, authenticated;
grant execute on function public.broker_app_view(uuid, text) to anon, authenticated;
grant execute on function public.broker_app_file(uuid, text, text, text, text, text, bigint) to anon, authenticated;
grant execute on function public.broker_app_req(uuid, text, text, boolean, text) to authenticated;   -- checked inside: office only
grant execute on function public.broker_app_fix(uuid, text, text, text) to authenticated;            -- checked inside: office only

select 'OK — applicants can now upload their documents; the office marks them OK or Needs fixing, then Submitted / Accepted / Verified for the originals.' as result;
