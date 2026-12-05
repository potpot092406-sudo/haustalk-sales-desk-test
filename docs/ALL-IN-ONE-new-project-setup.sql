-- ============================================================================================================
-- HAUSTALK Sales Desk — ALL database setup in one file, for a NEW (test) Supabase project
-- Supabase → SQL Editor → New query → paste EVERYTHING → put the office default password in the VERY LAST LINE → Run.
-- Safe to run again. Contains no personal data and no broker list: the test desk starts with only the four office logins.
-- Same as running these files one by one, in this order:
--   supabase-setup.sql
--   supabase-broker-apps.sql
--   supabase-broker-logins.sql
--   supabase-office-accounts.sql
--   supabase-agent-logins.sql
--   supabase-broker-approve.sql
--   supabase-office-add.sql
--   supabase-email-login.sql
--   supabase-one-booking-per-unit.sql
--   supabase-broker-uploads.sql
-- ============================================================================================================


-- ############################################################ supabase-setup.sql

-- HAUSTALK Sales Desk — base database (run FIRST on a new Supabase project)
-- SQL Editor → New query → paste everything → Run. Safe to run again.
--
-- The desk keeps everything in one table, public.docs (collection, id, data jsonb), read and written by signed-in users only.
-- merge_doc() saves a change the way the desk expects: nested objects are merged key by key (arrays and plain values are replaced).
-- Realtime is switched on so every open desk sees changes at once.

create table if not exists public.docs (
  collection  text not null,
  id          text not null,
  data        jsonb not null default '{}'::jsonb,
  updated_at  timestamptz not null default now(),
  primary key (collection, id)
);

alter table public.docs enable row level security;

drop policy if exists "signed-in read"   on public.docs;
drop policy if exists "signed-in insert" on public.docs;
drop policy if exists "signed-in update" on public.docs;
drop policy if exists "signed-in delete" on public.docs;
create policy "signed-in read"   on public.docs for select to authenticated using (true);
create policy "signed-in insert" on public.docs for insert to authenticated with check (true);
create policy "signed-in update" on public.docs for update to authenticated using (true) with check (true);
create policy "signed-in delete" on public.docs for delete to authenticated using (true);

revoke all on table public.docs from anon;
grant select, insert, update, delete on table public.docs to authenticated;

-- deep merge: objects key by key, anything else replaced
create or replace function public.ht_jsonb_merge(a jsonb, b jsonb) returns jsonb
language sql immutable set search_path = '' as $$
  select case
    when jsonb_typeof(a) = 'object' and jsonb_typeof(b) = 'object' then
      coalesce((select jsonb_object_agg(k,
                  case when a ? k and b ? k then public.ht_jsonb_merge(a -> k, b -> k)
                       when b ? k then b -> k
                       else a -> k end)
                from (select jsonb_object_keys(a) as k union select jsonb_object_keys(b)) keys), '{}'::jsonb)
    else b end
$$;

-- merge_doc: apply a patch to one document. Runs as the caller, so the table's signed-in-only rule still applies.
-- Error "not_found" (P0002) when the document does not exist — the desk then creates it.
create or replace function public.merge_doc(p_collection text, p_id text, p_patch jsonb) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  update public.docs set data = public.ht_jsonb_merge(data, coalesce(p_patch, '{}'::jsonb)), updated_at = now()
   where collection = p_collection and id = p_id;
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
end
$$;
revoke all on function public.merge_doc(text, text, jsonb) from public, anon;
grant execute on function public.merge_doc(text, text, jsonb) to authenticated;
grant execute on function public.ht_jsonb_merge(jsonb, jsonb) to authenticated;

-- live updates for open desks
do $$
begin
  alter publication supabase_realtime add table public.docs;
exception when others then null;   -- already added
end
$$;

select 'OK — base table ready. Next: supabase-broker-apps.sql' as result;


-- ############################################################ supabase-broker-apps.sql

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


-- ############################################################ supabase-broker-logins.sql

-- HAUSTALK Sales Desk — broker logins (User ID + password)
-- Run this ONCE in the Supabase dashboard: SQL Editor → New query → paste everything → Run.
-- It is safe to run again. It does not delete anything, and it does not change any booking, unit or office user.
--
-- What it sets up
--   • public.broker_accounts — one row per broker who may log in with a User ID (HTB-0001 …). The list itself is loaded
--     by public.broker_preload(...) — see the separate "broker list" script.
--   • The public (not logged in) can do exactly two things, both through functions:
--       broker_find(text)        look a broker up by name: returns the name, realty and User ID of up to 8 matches
--       broker_activate(...)     first login: the broker sets a password for an account that has none yet
--     They cannot read the table, and an account that already has a password cannot be claimed again.
--   • Office staff (the shared office login) can reset one account with broker_reset(text): the password is removed and
--     the broker goes through "First time logging in" again.
--
-- How a broker's login works
--   Each activated broker gets their own Supabase Auth user. Its e-mail is only an internal label built from the User ID
--   (htb-0001@brokers.haustalk.internal) — no e-mail is ever sent to it. The Auth user carries the broker's person id in
--   app_metadata, which only the server can write, so the app opens straight into that broker's own account.

create table if not exists public.broker_accounts (
  login_id     text primary key,                 -- HTB-0001
  person_id    text not null unique,             -- id of the broker's record in public.docs (collection 'people')
  name         text not null,
  realty       text not null default '',
  search       text not null,                    -- lower-case, unaccented "first middle last realty", for the name search
  user_id      uuid,                             -- auth.users id once the broker has set a password
  activated_at timestamptz,
  activated_ip text,
  resets       integer not null default 0,
  created_at   timestamptz not null default now()
);

alter table public.broker_accounts enable row level security;
-- No policies on purpose: nobody reads or writes this table directly, only through the functions below.
revoke all on table public.broker_accounts from anon, authenticated;

-- Mobile numbers are stored as 11 digits ("09171234567"), whatever spacing or +63 prefix was typed.
create or replace function public.ht_norm_mobile(p text) returns text
language sql immutable as $$
  select case
    when d ~ '^639[0-9]{9}$' then '0' || substr(d, 3)
    when d ~ '^09[0-9]{9}$'  then d
    else null end
  from (select regexp_replace(coalesce(p, ''), '[^0-9]', '', 'g') as d) x
$$;

-- Text as the name search compares it: lower case, ñ and accented vowels plain, everything else a space.
create or replace function public.ht_search_text(p text) returns text
language sql immutable as $$
  select btrim(regexp_replace(translate(lower(coalesce(p, '')), 'ñáàäâéèëêíìïîóòöôúùüû', 'naaaaeeeeiiiioooouuuu'), '[^a-z0-9]+', ' ', 'g'))
$$;

-- The internal sign-in label for a User ID. The app builds the same string, so keep the two in step.
create or replace function public.ht_broker_email(p_login text) returns text
language sql immutable as $$
  select lower(btrim(p_login)) || '@brokers.haustalk.internal'
$$;

-- True for office staff: the shared office login, or an office account's own login (staff = true in app_metadata).
-- False for a broker's own login and for the public.
create or replace function public.ht_is_staff() returns boolean
language sql stable as $$
  select coalesce(auth.role(), '') = 'authenticated'
     and (coalesce(auth.jwt() -> 'app_metadata' ->> 'personId', '') = ''
          or coalesce(auth.jwt() -> 'app_metadata' ->> 'staff', '') = 'true')
$$;

-- ---------- name search (public) ----------
-- Needs at least 3 letters. Every word typed must appear somewhere in the broker's name or realty name.
create or replace function public.broker_find(p_q text)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_q     text := public.ht_search_text(left(coalesce(p_q, ''), 80));
  v_words text[];
  v_rows  jsonb;
  v_n     integer;
begin
  if char_length(replace(v_q, ' ', '')) < 3 then
    return jsonb_build_object('rows', '[]'::jsonb, 'more', false);
  end if;
  v_words := string_to_array(v_q, ' ');
  select count(*) into v_n
    from public.broker_accounts a
   where not exists (select 1 from unnest(v_words) w where position(w in a.search) = 0)
     and exists (select 1 from public.docs d where d.collection = 'people' and d.id = a.person_id);
  select coalesce(jsonb_agg(jsonb_build_object('loginId', t.login_id, 'name', t.name, 'realty', t.realty, 'ready', t.activated_at is not null) order by t.name), '[]'::jsonb)
    into v_rows
    from (select a.login_id, a.name, a.realty, a.activated_at
            from public.broker_accounts a
           where not exists (select 1 from unnest(v_words) w where position(w in a.search) = 0)
             and exists (select 1 from public.docs d where d.collection = 'people' and d.id = a.person_id)   -- a deleted broker is not listed
           order by a.name
           limit 8) t;
  return jsonb_build_object('rows', v_rows, 'more', v_n > 8);
end
$$;

-- ---------- first login (public) ----------
-- Sets the password for an account that has none yet, and records the broker's own mobile number and e-mail.
-- Errors: weak_password, bad_mobile, bad_email, no_account, already_active, too_many.
create or replace function public.broker_activate(p_login text, p_password text, p_mobile text, p_email text default '')
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_login  text := upper(btrim(coalesce(p_login, '')));
  v_mobile text := public.ht_norm_mobile(p_mobile);
  v_email  text := lower(btrim(coalesce(p_email, '')));
  v_mail   text;
  v_uid    uuid := gen_random_uuid();
  v_ip     text := '';
  a        public.broker_accounts;
begin
  if char_length(coalesce(p_password, '')) < 8 or octet_length(p_password) > 72 then raise exception 'weak_password'; end if;
  if v_mobile is null then raise exception 'bad_mobile'; end if;
  if v_email <> '' and (char_length(v_email) > 160 or v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[a-z]{2,}$') then raise exception 'bad_email'; end if;

  select * into a from public.broker_accounts where login_id = v_login for update;
  if not found then raise exception 'no_account'; end if;
  if a.activated_at is not null then raise exception 'already_active'; end if;
  if not exists (select 1 from public.docs d where d.collection = 'people' and d.id = a.person_id
                    and coalesce(d.data ->> 'active', 'true') <> 'false') then raise exception 'no_account'; end if;

  -- At most 10 first logins a day from one internet connection, so one visitor cannot walk through the whole list.
  begin
    v_ip := btrim(split_part(coalesce(
      nullif(current_setting('request.headers', true)::json ->> 'cf-connecting-ip', ''),
      nullif(current_setting('request.headers', true)::json ->> 'x-forwarded-for', ''), ''), ',', 1));
  exception when others then v_ip := '';
  end;
  if v_ip <> '' and (select count(*) from public.broker_accounts
                      where activated_ip = v_ip and activated_at > now() - interval '1 day') >= 10 then
    raise exception 'too_many';
  end if;

  v_mail := public.ht_broker_email(v_login);
  delete from auth.users where email = v_mail;   -- nothing to delete normally; clears a leftover from an older setup

  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                          raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                          confirmation_token, recovery_token, email_change_token_new, email_change)
  values ('00000000-0000-0000-0000-000000000000', v_uid, 'authenticated', 'authenticated', v_mail,
          extensions.crypt(p_password, extensions.gen_salt('bf', 10)), now(),
          jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email'),
                             'personId', a.person_id, 'loginId', v_login),
          jsonb_build_object('name', a.name), now(), now(), '', '', '', '');

  insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (v_uid::text, v_uid,
          jsonb_build_object('sub', v_uid::text, 'email', v_mail, 'email_verified', true, 'phone_verified', false),
          'email', now(), now(), now());

  update public.broker_accounts
     set user_id = v_uid, activated_at = now(), activated_ip = nullif(v_ip, '')
   where login_id = v_login;

  -- the broker's own record in the desk: contact details they just gave, and when they first logged in
  update public.docs
     set data = data
              || jsonb_build_object('phone', substr(v_mobile, 1, 4) || ' ' || substr(v_mobile, 5, 3) || ' ' || substr(v_mobile, 8),
                                    'activatedAt', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'))
              || case when v_email <> '' then jsonb_build_object('email', v_email) else '{}'::jsonb end,
         updated_at = now()
   where collection = 'people' and id = a.person_id;

  return jsonb_build_object('ok', true, 'loginId', v_login, 'email', v_mail);
end
$$;

-- ---------- reset one login (office staff only) ----------
-- Removes the broker's password and sign-in. Their record, bookings and User ID stay; they use "First time logging in" again.
create or replace function public.broker_reset(p_login text)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_login text := upper(btrim(coalesce(p_login, '')));
  a       public.broker_accounts;
begin
  if not public.ht_is_staff() then raise exception 'not_allowed'; end if;
  select * into a from public.broker_accounts where login_id = v_login for update;
  if not found then raise exception 'no_account'; end if;
  if a.user_id is not null then delete from auth.users where id = a.user_id; end if;
  delete from auth.users where email = public.ht_broker_email(v_login);
  update public.broker_accounts
     set user_id = null, activated_at = null, activated_ip = null, resets = resets + 1
   where login_id = v_login;
  update public.docs set data = data || jsonb_build_object('activatedAt', ''), updated_at = now()
   where collection = 'people' and id = a.person_id;
  return jsonb_build_object('ok', true, 'loginId', v_login);
end
$$;

-- ---------- load or refresh the list (run from the SQL Editor only) ----------
-- p_rows: [{"loginId":"HTB-0001","name":"Juan D. Cruz","realty":"…","search":"juan dela cruz …","rate":6}, …]
-- p_expiry: the date these accounts are valid until (the broker must renew after it).
-- A broker who is already in the desk under exactly the same name keeps that record (and its bookings); everyone else
-- gets a new broker record. Running it again never resets a password and never overwrites what the office has edited.
create or replace function public.broker_preload(p_rows jsonb, p_expiry date)
returns text
language plpgsql security definer set search_path = '' as $$
declare
  r        jsonb;
  v_login  text;
  v_name   text;
  v_pid    text;
  v_old    jsonb;
  v_new    jsonb;
  v_doc    jsonb;
  n_new    integer := 0;
  n_linked integer := 0;
  n_kept   integer := 0;
begin
  for r in select * from jsonb_array_elements(p_rows) loop
    v_login := upper(btrim(r ->> 'loginId'));
    v_name  := btrim(r ->> 'name');
    if v_login = '' or v_name = '' then continue; end if;

    select person_id into v_pid from public.broker_accounts where login_id = v_login;
    if found then
      n_kept := n_kept + 1;
      update public.broker_accounts
         set name = v_name, realty = coalesce(r ->> 'realty', ''), search = public.ht_search_text(coalesce(r ->> 'search', v_name))
       where login_id = v_login;
    else
      select d.id into v_pid
        from public.docs d
       where d.collection = 'people' and d.data ->> 'role' = 'broker'
         and coalesce(d.data ->> 'btype', 'broker') <> 'agent'
         and coalesce(d.data ->> 'loginId', '') = ''
         and public.ht_search_text(d.data ->> 'name') = public.ht_search_text(v_name)
         and not exists (select 1 from public.broker_accounts b where b.person_id = d.id)
       order by d.id
       limit 1;
      if found then n_linked := n_linked + 1;
      else v_pid := lower(regexp_replace(v_login, '[^A-Za-z0-9]', '', 'g')); n_new := n_new + 1;   -- HTB-0001 → htb0001
      end if;
      insert into public.broker_accounts (login_id, person_id, name, realty, search)
      values (v_login, v_pid, v_name, coalesce(r ->> 'realty', ''), public.ht_search_text(coalesce(r ->> 'search', v_name)));
    end if;

    v_new := jsonb_build_object(
      'name', v_name, 'role', 'broker', 'btype', 'broker', 'underBrokerId', '', 'phone', '', 'email', '',
      'agency', coalesce(r ->> 'realty', ''), 'rate', coalesce((r ->> 'rate')::numeric, 0), 'pin', '', 'active', true,
      'listNo', coalesce(r ->> 'listNo', ''),
      'accred', jsonb_build_object('status', 'accredited', 'realty', coalesce(r ->> 'realty', ''),
                                   'bizType', coalesce(r ->> 'bizType', 'individual'), 'expiry', to_char(p_expiry, 'YYYY-MM-DD')));
    select d.data into v_old from public.docs d where d.collection = 'people' and d.id = v_pid;
    if found then
      -- what is already on the record wins; only missing fields are filled in, then the User ID is attached
      v_doc := (v_new || v_old) || jsonb_build_object('accred', (v_new -> 'accred') || coalesce(v_old -> 'accred', '{}'::jsonb), 'loginId', v_login);
      update public.docs set data = v_doc, updated_at = now() where collection = 'people' and id = v_pid;
    else
      insert into public.docs (collection, id, data, updated_at)
      values ('people', v_pid, v_new || jsonb_build_object('loginId', v_login), now());
    end if;
  end loop;
  return (n_new + n_linked + n_kept) || ' broker accounts on the list: ' || n_new || ' new records, '
      || n_linked || ' attached to brokers already in the desk, ' || n_kept || ' already loaded before.';
end
$$;

-- ---------- a one-time check that this project can create logins this way (SQL Editor only) ----------
create or replace function public.broker_setup_check()
returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_uid  uuid := gen_random_uuid();
  v_mail text := 'setup-check-' || replace(v_uid::text, '-', '') || '@brokers.haustalk.internal';
begin
  begin
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                            raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                            confirmation_token, recovery_token, email_change_token_new, email_change)
    values ('00000000-0000-0000-0000-000000000000', v_uid, 'authenticated', 'authenticated', v_mail,
            extensions.crypt('setup-check-only', extensions.gen_salt('bf', 10)), now(),
            jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email')),
            '{}'::jsonb, now(), now(), '', '', '', '');
    insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (v_uid::text, v_uid, jsonb_build_object('sub', v_uid::text, 'email', v_mail, 'email_verified', true, 'phone_verified', false),
            'email', now(), now(), now());
    delete from auth.users where id = v_uid;
  exception when others then
    return 'PROBLEM — broker logins cannot be created yet: ' || sqlerrm || ' (' || sqlstate || '). Send this line to whoever set up the desk.';
  end;
  return 'OK — broker logins can be created. Accounts on the list: '
      || (select count(*) from public.broker_accounts) || ', already activated: '
      || (select count(*) from public.broker_accounts where activated_at is not null) || '.';
end
$$;

revoke all on function public.broker_find(text) from public;
revoke all on function public.broker_activate(text, text, text, text) from public;
revoke all on function public.broker_reset(text) from public;
revoke all on function public.broker_preload(jsonb, date) from public, anon, authenticated;
revoke all on function public.broker_setup_check() from public, anon, authenticated;
grant execute on function public.broker_find(text) to anon, authenticated;
grant execute on function public.broker_activate(text, text, text, text) to anon, authenticated;
grant execute on function public.broker_reset(text) to authenticated;          -- checked inside: office login only
grant execute on function public.ht_norm_mobile(text) to anon, authenticated;
grant execute on function public.ht_search_text(text) to anon, authenticated;
grant execute on function public.ht_broker_email(text) to anon, authenticated;
grant execute on function public.ht_is_staff() to anon, authenticated;

select public.broker_setup_check() as result;


-- ############################################################ supabase-office-accounts.sql

-- HAUSTALK Sales Desk — office logins by e-mail (live desk)
-- Run from the Supabase SQL Editor, after supabase-broker-logins.sql. Safe to run again.
--
-- Four office accounts, one per user group, each logging in with its own e-mail and password:
--   owner@haustalk.inc    Haustalk Owner                   (Owner)
--   admin@haustalk.inc    Haustalk Administrator           (Administration)
--   docs@haustalk.inc     Haustalk Sales Documentation     (Sales Documentation)
--   billing@haustalk.inc  Haustalk Billing & Collection    (Billing & Collection)
-- They start with the same DEFAULT password, written in the LAST LINE of this script (it is not kept in the code
-- repository). Each person can change their password and their log-in e-mail in the desk: tap your name at the lower left.
--
-- The e-mail is only what they type to log in: the desk does not send mail to it, so it does not need a real mailbox yet.
-- Each login is its own Supabase Auth user. Its app_metadata carries the person id and staff=true (only the server can write
-- these), so the desk opens straight into that account and the database treats it as office staff.
--
-- Re-running: a login is created, or moved from its earlier User ID label (ht-owner@brokers.haustalk.internal, made by the
-- version 4 setup) to its e-mail with the default password. A login that is already on an e-mail is LEFT UNCHANGED — its
-- password and e-mail stay whatever the person set.
--
-- Forgotten password: the Owner resets it in the desk (Setup → Users → the person → Reset password), or run here
--   select public.office_password_reset('owner@haustalk.inc');
-- Both return a new temporary password; the person chooses their own at the next log-in.

-- Office staff = the shared office login (no person attached), or an office account's own login (staff = true).
create or replace function public.ht_is_staff() returns boolean
language sql stable as $$
  select coalesce(auth.role(), '') = 'authenticated'
     and (coalesce(auth.jwt() -> 'app_metadata' ->> 'personId', '') = ''
          or coalesce(auth.jwt() -> 'app_metadata' ->> 'staff', '') = 'true')
$$;
grant execute on function public.ht_is_staff() to anon, authenticated;

-- A temporary password: 8 characters in two groups, no look-alike characters (0 O 1 l I).
create or replace function public.ht_temp_password() returns text
language plpgsql volatile set search_path = '' as $$
declare
  v_abc text := 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
  v_hex text := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
  v_out text := '';
begin
  for i in 0..7 loop
    v_out := v_out || substr(v_abc, (('x' || substr(v_hex, i * 4 + 1, 4))::bit(16)::int % length(v_abc)) + 1, 1);
    if i = 3 then v_out := v_out || '-'; end if;
  end loop;
  return v_out;
end
$$;
revoke all on function public.ht_temp_password() from public, anon, authenticated;

-- The version 4 setup had a different office_accounts_setup() without an argument; remove it so it cannot be run by mistake.
drop function if exists public.office_accounts_setup();

create or replace function public.office_accounts_setup(p_password text)
returns text
language plpgsql security definer set search_path = '' as $$
declare
  r        record;
  v_uid    uuid;
  v_cur    text;
  v_label  text;
  v_ready  text := '';
  v_kept   text := '';
  v_clash  text := '';
  v_others text;
begin
  if p_password is null or length(p_password) < 8 or length(p_password) > 72 or p_password ilike '%PUT-THE-DEFAULT%' then
    raise exception 'Write the default password (8 to 72 characters) in the last line of this script, between the quotes.';
  end if;
  for r in
    select * from (values
      ('ht_owner',   'HT-OWNER',   'owner@haustalk.inc',   'Haustalk Owner',                'owner'),
      ('ht_admin',   'HT-ADMIN',   'admin@haustalk.inc',   'Haustalk Administrator',        'admin'),
      ('ht_docs',    'HT-DOCS',    'docs@haustalk.inc',    'Haustalk Sales Documentation',  'docs'),
      ('ht_cashier', 'HT-BILLING', 'billing@haustalk.inc', 'Haustalk Billing & Collection', 'cashier')) as t(id, login, mail, name, role)
  loop
    v_label := public.ht_broker_email(r.login);
    -- the person's record: created, or (if an earlier setup made it with a PIN) switched to a login of its own
    if exists (select 1 from public.docs d where d.collection = 'people' and d.id = r.id) then
      update public.docs set data = data || jsonb_build_object('loginId', r.login, 'pin', ''), updated_at = now()
       where collection = 'people' and id = r.id;
    else
      insert into public.docs (collection, id, data, updated_at)
      values ('people', r.id,
              jsonb_build_object('name', r.name, 'role', r.role, 'loginId', r.login, 'pin', '',
                                 'phone', '', 'email', '', 'agency', 'HAUSTALK', 'rate', 0, 'active', true),
              now());
    end if;
    -- the login: found by the person it opens (it may already be on another e-mail the person chose)
    v_uid := null; v_cur := null;
    select u.id, u.email into v_uid, v_cur from auth.users u where u.raw_app_meta_data ->> 'personId' = r.id order by u.created_at limit 1;
    if v_uid is not null and lower(v_cur) <> v_label then   -- already on an e-mail: leave it exactly as it is
      update public.docs set data = data || jsonb_build_object('loginEmail', lower(v_cur)), updated_at = now() where collection = 'people' and id = r.id;
      v_kept := v_kept || case when v_kept = '' then '' else ', ' end || lower(v_cur);
      continue;
    end if;
    if exists (select 1 from auth.users u where lower(u.email) = r.mail and (v_uid is null or u.id <> v_uid)) then
      v_clash := v_clash || case when v_clash = '' then '' else ', ' end || r.mail;
      continue;
    end if;
    if v_uid is null then
      v_uid := gen_random_uuid();
      insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                              raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                              confirmation_token, recovery_token, email_change_token_new, email_change)
      values ('00000000-0000-0000-0000-000000000000', v_uid, 'authenticated', 'authenticated', r.mail,
              extensions.crypt(p_password, extensions.gen_salt('bf', 10)), now(),
              jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email'),
                                 'personId', r.id, 'loginId', r.login, 'staff', true),
              jsonb_build_object('name', r.name), now(), now(), '', '', '', '');
      insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
      values (v_uid::text, v_uid,
              jsonb_build_object('sub', v_uid::text, 'email', r.mail, 'email_verified', true, 'phone_verified', false),
              'email', now(), now(), now());
    else   -- made by the version 4 setup under its User ID label: move it to the e-mail, with the default password
      update auth.users
         set email = r.mail, encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf', 10)),
             email_confirmed_at = coalesce(email_confirmed_at, now()),
             raw_app_meta_data = raw_app_meta_data || jsonb_build_object('personId', r.id, 'loginId', r.login, 'staff', true),
             updated_at = now()
       where id = v_uid;
      update auth.identities set identity_data = identity_data || jsonb_build_object('email', r.mail), updated_at = now()
       where user_id = v_uid and provider = 'email';
    end if;
    update public.docs set data = data || jsonb_build_object('loginEmail', r.mail, 'mustChangePassword', false, 'defaultPassword', true), updated_at = now()
     where collection = 'people' and id = r.id;
    v_ready := v_ready || case when v_ready = '' then '' else ', ' end || r.mail;
  end loop;

  -- who else can sign in as office staff (names and user groups only), so old or sample accounts are easy to spot
  select string_agg((d.data ->> 'name') || ' (' || (d.data ->> 'role') || ')', ', ' order by d.data ->> 'role', d.data ->> 'name')
    into v_others
    from public.docs d
   where d.collection = 'people'
     and d.data ->> 'role' in ('owner', 'admin', 'docs', 'cashier')
     and d.id not in ('ht_owner', 'ht_admin', 'ht_docs', 'ht_cashier');

  return btrim(
       case when v_ready <> '' then 'OFFICE LOGINS READY with the default password: ' || v_ready || '.' else '' end
    || case when v_kept  <> '' then ' Already on their own e-mail, left unchanged: ' || v_kept || '.' else '' end
    || case when v_clash <> '' then ' NOT DONE, this e-mail is already used by another login: ' || v_clash || '.' else '' end
    || case when v_others is not null then ' Other office users in the database: ' || v_others || '.' else '' end);
end
$$;
revoke all on function public.office_accounts_setup(text) from public, anon, authenticated;

-- The office person a log-in name points to: their e-mail, or their internal id (HT-OWNER …).
create or replace function public.ht_office_person(p_who text) returns text
language sql stable security definer set search_path = '' as $$
  select d.id from public.docs d
   where d.collection = 'people' and d.data ->> 'role' in ('owner', 'admin', 'docs', 'cashier')
     and (lower(d.data ->> 'loginEmail') = lower(btrim(coalesce(p_who, ''))) or d.data ->> 'loginId' = upper(btrim(coalesce(p_who, ''))))
   limit 1
$$;
revoke all on function public.ht_office_person(text) from public, anon, authenticated;

-- A new temporary password for one office login. Allowed from the SQL Editor, and from the desk for a signed-in Owner.
-- p_login: the log-in e-mail (or HT-OWNER …). Errors: not_allowed, no_account.
drop function if exists public.office_password_reset(text);
create function public.office_password_reset(p_login text)
returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_role   text := coalesce(auth.role(), '');
  v_caller text := coalesce(auth.jwt() -> 'app_metadata' ->> 'personId', '');
  v_pid    text := public.ht_office_person(p_login);
  v_pw     text;
begin
  if v_role not in ('', 'service_role') then   -- '' = no API login at all: the SQL Editor
    if v_role <> 'authenticated' or coalesce(auth.jwt() -> 'app_metadata' ->> 'staff', '') <> 'true'
       or not exists (select 1 from public.docs d where d.collection = 'people' and d.id = v_caller and d.data ->> 'role' = 'owner') then
      raise exception 'not_allowed';
    end if;
  end if;
  if v_pid is null or not exists (select 1 from auth.users u where u.raw_app_meta_data ->> 'personId' = v_pid) then
    raise exception 'no_account';
  end if;
  v_pw := public.ht_temp_password();
  update auth.users set encrypted_password = extensions.crypt(v_pw, extensions.gen_salt('bf', 10)), updated_at = now()
   where raw_app_meta_data ->> 'personId' = v_pid;
  update public.docs set data = data || jsonb_build_object('mustChangePassword', true, 'defaultPassword', false), updated_at = now()
   where collection = 'people' and id = v_pid;
  return v_pw;
end
$$;
revoke all on function public.office_password_reset(text) from public, anon;
grant execute on function public.office_password_reset(text) to authenticated;   -- checked inside: a signed-in Owner only

-- Change the e-mail an office account logs in with. The person themselves, or the Owner; also from the SQL Editor.
-- p_person: the people record id (ht_owner …). Returns the new e-mail. Errors: not_allowed, bad_email, email_taken, no_account.
create or replace function public.office_set_login_email(p_person text, p_email text)
returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_role   text := coalesce(auth.role(), '');
  v_meta   jsonb := coalesce(auth.jwt() -> 'app_metadata', '{}'::jsonb);
  v_caller text := coalesce(v_meta ->> 'personId', '');
  v_mail   text := lower(btrim(coalesce(p_email, '')));
  v_uid    uuid;
begin
  if v_role not in ('', 'service_role') then
    if v_role <> 'authenticated' or coalesce(v_meta ->> 'staff', '') <> 'true' or v_caller = ''
       or (v_caller <> p_person and not exists (select 1 from public.docs d where d.collection = 'people' and d.id = v_caller and d.data ->> 'role' = 'owner')) then
      raise exception 'not_allowed';
    end if;
  end if;
  if v_mail !~ '^[a-z0-9._%+''-]+@[a-z0-9.-]+\.[a-z]{2,}$' or length(v_mail) > 120 or v_mail like '%@brokers.haustalk.internal' then
    raise exception 'bad_email';
  end if;
  if not exists (select 1 from public.docs d where d.collection = 'people' and d.id = p_person and d.data ->> 'role' in ('owner', 'admin', 'docs', 'cashier')) then
    raise exception 'no_account';
  end if;
  select u.id into v_uid from auth.users u where u.raw_app_meta_data ->> 'personId' = p_person order by u.created_at limit 1;
  if v_uid is null then raise exception 'no_account'; end if;
  if exists (select 1 from auth.users u where lower(u.email) = v_mail and u.id <> v_uid) then raise exception 'email_taken'; end if;
  update auth.users set email = v_mail, updated_at = now() where id = v_uid;
  update auth.identities set identity_data = identity_data || jsonb_build_object('email', v_mail), updated_at = now()
   where user_id = v_uid and provider = 'email';
  update public.docs set data = data || jsonb_build_object('loginEmail', v_mail), updated_at = now()
   where collection = 'people' and id = p_person;
  return v_mail;
end
$$;
revoke all on function public.office_set_login_email(text, text) from public, anon;
grant execute on function public.office_set_login_email(text, text) to authenticated;   -- checked inside


-- ############################################################ supabase-agent-logins.sql

-- HAUSTALK Sales Desk — agent logins (User ID + password), created by their broker
-- Run from the Supabase SQL Editor, after supabase-broker-logins.sql. Safe to run again. It changes no data by itself.
--
-- A broker adds an agent in My Agents: the database gives the agent the next User ID (HTA-0001, HTA-0002, …) and a login with the
-- temporary password the broker typed. At the agent's first log-in the desk makes them choose their own password.
-- Forgotten password: the agent's broker gives a new temporary password (My Agents → the agent → Reset password).
-- Like a broker's login, the agent's e-mail is only a label (hta-0001@brokers.haustalk.internal); no mail is sent to it.
--
--   agent_create(name, mobile, email, password[, person])   the signed-in broker; at most 5 agents; account not ended
--   agent_reset_password(person, password)                    the agent's own broker
--   agent_remove(person)                                      office staff (when an agent's record is deleted)
-- Errors: not_allowed, bad_name, bad_mobile, bad_email, weak_password, too_many, no_account.

-- The signed-in broker who may manage agents: their own login, a broker (not an agent), active, account not ended. NULL otherwise.
create or replace function public.ht_caller_broker() returns text
language sql stable security definer set search_path = '' as $$
  select d.id from public.docs d
   where coalesce(auth.role(), '') = 'authenticated'
     and d.collection = 'people'
     and d.id = coalesce(auth.jwt() -> 'app_metadata' ->> 'personId', '')
     and d.data ->> 'role' = 'broker'
     and coalesce(d.data ->> 'btype', '') <> 'agent'
     and coalesce(d.data ->> 'active', 'true') <> 'false'
     and (coalesce(d.data -> 'accred' ->> 'expiry', '') = ''
          or d.data -> 'accred' ->> 'expiry' >= to_char(now() at time zone 'Asia/Manila', 'YYYY-MM-DD'))
$$;
revoke all on function public.ht_caller_broker() from public, anon;
grant execute on function public.ht_caller_broker() to authenticated;

create or replace function public.agent_create(p_name text, p_mobile text, p_email text, p_password text, p_person text default null)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_broker text := public.ht_caller_broker();
  v_name   text := btrim(coalesce(p_name, ''));
  v_mobile text := public.ht_norm_mobile(p_mobile);
  v_email  text := lower(btrim(coalesce(p_email, '')));
  v_rate   numeric;
  v_n      int;
  v_login  text;
  v_mail   text;
  v_pid    text;
  v_uid    uuid := gen_random_uuid();
  v_body   jsonb;
begin
  if v_broker is null then raise exception 'not_allowed'; end if;
  if char_length(v_name) < 2 then raise exception 'bad_name'; end if;
  if v_mobile is null then raise exception 'bad_mobile'; end if;
  if v_email !~ '^[a-z0-9._%+''-]+@[a-z0-9.-]+\.[a-z]{2,}$' then raise exception 'bad_email'; end if;
  if char_length(coalesce(p_password, '')) < 8 or octet_length(p_password) > 72 then raise exception 'weak_password'; end if;

  if coalesce(p_person, '') <> '' then   -- an agent added before logins existed: give them a login now
    if not exists (select 1 from public.docs d where d.collection = 'people' and d.id = p_person
                     and d.data ->> 'btype' = 'agent' and d.data ->> 'underBrokerId' = v_broker and coalesce(d.data ->> 'loginId', '') = '') then
      raise exception 'no_account';
    end if;
  elsif (select count(*) from public.docs d where d.collection = 'people' and d.data ->> 'btype' = 'agent'
           and d.data ->> 'underBrokerId' = v_broker and coalesce(d.data ->> 'active', 'true') <> 'false') >= 5 then
    raise exception 'too_many';
  end if;

  perform pg_advisory_xact_lock(hashtext('ht_agent_ids'));
  select coalesce(max(substr(d.data ->> 'loginId', 5)::int), 0) + 1 into v_n
    from public.docs d where d.collection = 'people' and d.data ->> 'loginId' ~ '^HTA-[0-9]{4,}$';
  loop
    v_login := 'HTA-' || lpad(v_n::text, 4, '0');
    v_mail  := public.ht_broker_email(v_login);
    exit when not exists (select 1 from auth.users u where u.email = v_mail);
    v_n := v_n + 1;
  end loop;
  v_pid := coalesce(nullif(p_person, ''), 'hta' || lpad(v_n::text, 4, '0'));
  while coalesce(p_person, '') = '' and exists (select 1 from public.docs d where d.collection = 'people' and d.id = v_pid) loop
    v_pid := v_pid || 'x';
  end loop;

  select coalesce((d.data ->> 'rate')::numeric, 0) into v_rate from public.docs d where d.collection = 'people' and d.id = v_broker;
  v_body := jsonb_build_object('name', v_name, 'role', 'broker', 'btype', 'agent', 'underBrokerId', v_broker,
              'phone', substr(v_mobile, 1, 4) || ' ' || substr(v_mobile, 5, 3) || ' ' || substr(v_mobile, 8, 4),
              'email', v_email, 'pin', '', 'loginId', v_login, 'mustChangePassword', true, 'active', true);
  if coalesce(p_person, '') <> '' then
    update public.docs set data = data || v_body, updated_at = now() where collection = 'people' and id = v_pid;
  else
    insert into public.docs (collection, id, data, updated_at)
    values ('people', v_pid, v_body || jsonb_build_object('agency', '', 'rate', v_rate), now());
  end if;

  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                          raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                          confirmation_token, recovery_token, email_change_token_new, email_change)
  values ('00000000-0000-0000-0000-000000000000', v_uid, 'authenticated', 'authenticated', v_mail,
          extensions.crypt(p_password, extensions.gen_salt('bf', 10)), now(),
          jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email'), 'personId', v_pid, 'loginId', v_login, 'agent', true),
          jsonb_build_object('name', v_name), now(), now(), '', '', '', '');
  insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (v_uid::text, v_uid, jsonb_build_object('sub', v_uid::text, 'email', v_mail, 'email_verified', true, 'phone_verified', false),
          'email', now(), now(), now());
  return jsonb_build_object('ok', true, 'loginId', v_login, 'personId', v_pid);
end
$$;
revoke all on function public.agent_create(text, text, text, text, text) from public, anon;
grant execute on function public.agent_create(text, text, text, text, text) to authenticated;   -- checked inside: a broker only

create or replace function public.agent_reset_password(p_person text, p_password text)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_broker text := public.ht_caller_broker();
begin
  if v_broker is null then raise exception 'not_allowed'; end if;
  if char_length(coalesce(p_password, '')) < 8 or octet_length(p_password) > 72 then raise exception 'weak_password'; end if;
  if not exists (select 1 from public.docs d where d.collection = 'people' and d.id = p_person
                   and d.data ->> 'btype' = 'agent' and d.data ->> 'underBrokerId' = v_broker) then
    raise exception 'not_allowed';
  end if;
  if not exists (select 1 from auth.users u where u.raw_app_meta_data ->> 'personId' = p_person and u.raw_app_meta_data ->> 'agent' = 'true') then
    raise exception 'no_account';
  end if;
  update auth.users set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf', 10)), updated_at = now()
   where raw_app_meta_data ->> 'personId' = p_person and raw_app_meta_data ->> 'agent' = 'true';
  update public.docs set data = data || jsonb_build_object('mustChangePassword', true), updated_at = now()
   where collection = 'people' and id = p_person;
  return jsonb_build_object('ok', true);
end
$$;
revoke all on function public.agent_reset_password(text, text) from public, anon;
grant execute on function public.agent_reset_password(text, text) to authenticated;

create or replace function public.agent_remove(p_person text)
returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if not public.ht_is_staff() then raise exception 'not_allowed'; end if;
  delete from auth.users where raw_app_meta_data ->> 'personId' = p_person and raw_app_meta_data ->> 'agent' = 'true';
  return jsonb_build_object('ok', true);
end
$$;
revoke all on function public.agent_remove(text) from public, anon;
grant execute on function public.agent_remove(text) to authenticated;

select 'OK — agents can now be given a User ID (HTA-0001 …) by their broker.' as result;


-- ############################################################ supabase-broker-approve.sql

-- HAUSTALK Sales Desk — approving a broker application gives the new broker a User ID
-- Run from the Supabase SQL Editor, after supabase-broker-apps.sql and supabase-broker-logins.sql. Safe to run again.
--
-- When Owner or Administration approves an application (Brokers & Agents → Applications), the database:
--   • gives the next broker User ID (after the highest HTB number in use, e.g. HTB-0492),
--   • creates the broker's record (accredited, valid for one year from today), and puts them on the accredited list,
--   • marks the application approved.
-- The new broker then uses "Set up broker login" on the log-in page: they find their name, see their User ID, choose a password.
--
--   broker_approve(application id, approved by)  → {"loginId":"HTB-0492","personId":"htb0492","expiry":"2027-11-28"}
-- Errors: not_allowed (office staff only), no_app, not_pending.

create or replace function public.broker_approve(p_app uuid, p_by text default '')
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  a        public.broker_apps;
  v_n      int;
  v_login  text;
  v_pid    text;
  v_mobile text;
  v_expiry text := to_char((now() at time zone 'Asia/Manila')::date + interval '1 year', 'YYYY-MM-DD');
begin
  if not public.ht_is_staff() then raise exception 'not_allowed'; end if;
  select * into a from public.broker_apps where id = p_app for update;
  if not found then raise exception 'no_app'; end if;
  if a.status <> 'pending' then raise exception 'not_pending'; end if;

  perform pg_advisory_xact_lock(hashtext('ht_broker_ids'));
  select coalesce(max(substr(login_id, 5)::int), 0) + 1 into v_n from public.broker_accounts where login_id ~ '^HTB-[0-9]{4,}$';
  loop
    v_login := 'HTB-' || lpad(v_n::text, 4, '0');
    exit when not exists (select 1 from public.broker_accounts where login_id = v_login)
          and not exists (select 1 from auth.users where email = public.ht_broker_email(v_login))
          and not exists (select 1 from public.docs d where d.collection = 'people' and d.data ->> 'loginId' = v_login);
    v_n := v_n + 1;
  end loop;
  v_pid := 'htb' || lpad(v_n::text, 4, '0');
  while exists (select 1 from public.docs d where d.collection = 'people' and d.id = v_pid) loop v_pid := v_pid || 'x'; end loop;

  v_mobile := coalesce(public.ht_norm_mobile(a.mobile), a.mobile);
  insert into public.docs (collection, id, data, updated_at)
  values ('people', v_pid, jsonb_build_object(
    'name', a.name, 'role', 'broker', 'btype', 'broker', 'underBrokerId', '',
    'phone', case when v_mobile ~ '^09[0-9]{9}$' then substr(v_mobile, 1, 4) || ' ' || substr(v_mobile, 5, 3) || ' ' || substr(v_mobile, 8, 4) else a.mobile end,
    'email', coalesce(a.email, ''), 'agency', coalesce(a.biz, ''), 'rate', 0, 'pin', '', 'active', true, 'loginId', v_login, 'appId', a.id::text,
    'accred', jsonb_build_object('status', 'accredited', 'realty', coalesce(a.biz, ''), 'bizType', case when a.btype = 'corp' then 'corp' else 'individual' end,
                                 'expiry', v_expiry, 'approvedAt', to_char(now() at time zone 'Asia/Manila', 'YYYY-MM-DD'), 'approvedBy', coalesce(p_by, ''))), now());
  insert into public.broker_accounts (login_id, person_id, name, realty, search)
  values (v_login, v_pid, a.name, coalesce(a.biz, ''), public.ht_search_text(a.name || ' ' || coalesce(a.biz, '')));
  update public.broker_apps set status = 'approved', handled_at = now(), handled_by = coalesce(p_by, '') where id = p_app;
  return jsonb_build_object('ok', true, 'loginId', v_login, 'personId', v_pid, 'expiry', v_expiry);
end
$$;
revoke all on function public.broker_approve(uuid, text) from public, anon;
grant execute on function public.broker_approve(uuid, text) to authenticated;   -- checked inside: office staff only

select 'OK — approving an application now gives the broker a User ID.' as result;


-- ############################################################ supabase-office-add.sql

-- HAUSTALK Sales Desk — adding office staff from the desk (Setup → Users → + Add person)
-- Run from the Supabase SQL Editor, AFTER supabase-office-accounts.sql. Safe to run again. It contains no password.
--
-- The Owner (any office user group) or Administration (Sales Documentation, Billing & Collection only) adds a person:
-- the database creates their people record and their own login on the e-mail given, with a temporary password that
-- the desk shows ONCE. At their first log-in they choose their own password.
--
--   office_add_person(last, first, middle, suffix, role, e-mail, mobile)
--     → {"personId":"ht_docs_b","loginId":"HT-DOCSB","email":"name@haustalk.com.ph","password":"Ab3k-9QmT"}
-- Errors: not_allowed, bad_role, bad_name, bad_email, email_taken.

create or replace function public.office_add_person(
  p_last text, p_first text, p_middle text, p_suffix text, p_role text, p_email text, p_phone text default '')
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_role   text := coalesce(auth.role(), '');
  v_meta   jsonb := coalesce(auth.jwt() -> 'app_metadata', '{}'::jsonb);
  v_caller text := coalesce(v_meta ->> 'personId', '');
  v_crole  text;
  v_mail   text := lower(btrim(coalesce(p_email, '')));
  v_last   text := btrim(coalesce(p_last, ''));
  v_first  text := btrim(coalesce(p_first, ''));
  v_mid    text := btrim(coalesce(p_middle, ''));
  v_suf    text := btrim(coalesce(p_suffix, ''));
  v_name   text;
  v_base   text;
  v_login  text;
  v_pid    text;
  v_abc    text := 'BCDEFGHIJKLMNOPQRSTUVWXYZ';
  v_i      int := 0;
  v_pw     text;
  v_uid    uuid := gen_random_uuid();
begin
  -- who may add: a signed-in Owner (any office group) or Administration (Sales Documentation, Billing & Collection)
  if v_role not in ('', 'service_role') then   -- '' = the SQL Editor
    if v_role <> 'authenticated' or coalesce(v_meta ->> 'staff', '') <> 'true' or v_caller = '' then raise exception 'not_allowed'; end if;
    select d.data ->> 'role' into v_crole from public.docs d where d.collection = 'people' and d.id = v_caller;
    if v_crole is null or not (v_crole = 'owner' or (v_crole = 'admin' and p_role in ('docs', 'cashier'))) then raise exception 'not_allowed'; end if;
  end if;
  if p_role not in ('owner', 'admin', 'docs', 'cashier') then raise exception 'bad_role'; end if;
  if char_length(v_last) < 1 or char_length(v_first) < 1 or char_length(v_last || v_first) > 100 then raise exception 'bad_name'; end if;
  if v_mail !~ '^[a-z0-9._%+''-]+@[a-z0-9.-]+\.[a-z]{2,}$' or length(v_mail) > 120 or v_mail like '%@brokers.haustalk.internal' then
    raise exception 'bad_email';
  end if;
  if exists (select 1 from auth.users u where lower(u.email) = v_mail) then raise exception 'email_taken'; end if;

  v_name := v_first || case when v_mid <> '' then ' ' || left(v_mid, 1) || '.' else '' end || ' ' || v_last || case when v_suf <> '' then ' ' || v_suf else '' end;

  -- an internal id the desk recognises as an office login (HT- and letters only): HT-DOCSB, HT-DOCSC …
  perform pg_advisory_xact_lock(hashtext('ht_office_ids'));
  v_base := case p_role when 'owner' then 'OWNER' when 'admin' then 'ADMIN' when 'docs' then 'DOCS' else 'BILLING' end;
  loop
    v_i := v_i + 1;
    if v_i > 25 then raise exception 'too_many'; end if;
    v_login := 'HT-' || v_base || substr(v_abc, v_i, 1);
    v_pid := 'ht_' || lower(v_base) || '_' || lower(substr(v_abc, v_i, 1));
    exit when not exists (select 1 from public.docs d where d.collection = 'people' and (d.id = v_pid or d.data ->> 'loginId' = v_login));
  end loop;

  v_pw := public.ht_temp_password();
  insert into public.docs (collection, id, data, updated_at)
  values ('people', v_pid, jsonb_build_object(
    'name', v_name, 'lastName', v_last, 'firstName', v_first, 'middleName', v_mid, 'suffix', v_suf,
    'role', p_role, 'loginId', v_login, 'loginEmail', v_mail, 'email', v_mail, 'phone', btrim(coalesce(p_phone, '')),
    'pin', '', 'agency', 'HAUSTALK', 'rate', 0, 'active', true, 'mustChangePassword', true, 'defaultPassword', false), now());
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                          raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                          confirmation_token, recovery_token, email_change_token_new, email_change)
  values ('00000000-0000-0000-0000-000000000000', v_uid, 'authenticated', 'authenticated', v_mail,
          extensions.crypt(v_pw, extensions.gen_salt('bf', 10)), now(),
          jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email'), 'personId', v_pid, 'loginId', v_login, 'staff', true),
          jsonb_build_object('name', v_name), now(), now(), '', '', '', '');
  insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (v_uid::text, v_uid, jsonb_build_object('sub', v_uid::text, 'email', v_mail, 'email_verified', true, 'phone_verified', false),
          'email', now(), now(), now());
  return jsonb_build_object('ok', true, 'personId', v_pid, 'loginId', v_login, 'email', v_mail, 'password', v_pw);
end
$$;
revoke all on function public.office_add_person(text, text, text, text, text, text, text) from public, anon;
grant execute on function public.office_add_person(text, text, text, text, text, text, text) to authenticated;   -- checked inside

select 'OK — the Owner can now add office staff from Setup → Users → + Add person.' as result;


-- ############################################################ supabase-email-login.sql

-- HAUSTALK Sales Desk — brokers and agents sign in with their EMAIL (instead of the HTB-/HTA- User ID)
-- Run once in the Supabase SQL Editor, BEFORE the desk update that switches the log-in page to email. Safe to run again.
-- Contains no passwords and no personal data.
-- Release: December 5, 2026 (same function as before; safe to run again).
--
-- How it works: a broker's or agent's login in Supabase Auth is still kept under a label built from their User ID
-- (htb-0001@brokers.haustalk.internal). The log-in page asks this function which login belongs to the email typed, then signs in
-- with the password as before. The email is matched against the account's email and the email on record (recordEmail, from
-- HausTalk's broker list). Office staff already log in with their real email and are not affected.
--
--   ht_login_email('juan@gmail.com') → 'htb-0102@brokers.haustalk.internal'   one active broker/agent has this email
--                                    → 'ambiguous'                           more than one account has it (the office must fix)
--                                    → null                                  no broker/agent has it (an office email, or unknown)

create or replace function public.ht_login_email(p_email text)
returns text
language plpgsql stable security definer set search_path = '' as $$
declare
  v_mail  text := lower(btrim(coalesce(p_email, '')));
  v_n     integer;
  v_login text;
begin
  if v_mail = '' or position('@' in v_mail) = 0 then return null; end if;
  select count(*), min(d.data ->> 'loginId') into v_n, v_login
    from public.docs d
   where d.collection = 'people' and d.data ->> 'role' = 'broker'
     and coalesce(d.data ->> 'active', 'true') <> 'false'
     and coalesce(d.data ->> 'loginId', '') <> ''
     and (lower(btrim(coalesce(d.data ->> 'email', ''))) = v_mail or lower(btrim(coalesce(d.data ->> 'recordEmail', ''))) = v_mail);
  if v_n = 0 then return null; end if;
  if v_n > 1 then return 'ambiguous'; end if;
  return public.ht_broker_email(v_login);
end
$$;
revoke all on function public.ht_login_email(text) from public;
grant execute on function public.ht_login_email(text) to anon, authenticated;

-- Before switching the log-in page: brokers and agents who already have a password but NO email on their account.
-- They could not sign in with an email until the office adds one (Brokers & Agents → the person → Email).
select d.data ->> 'loginId' as user_id, d.data ->> 'name' as name, coalesce(d.data ->> 'btype', 'broker') as type
  from public.docs d
 where d.collection = 'people' and d.data ->> 'role' = 'broker' and coalesce(d.data ->> 'loginId', '') <> ''
   and (coalesce(d.data ->> 'activatedAt', '') <> '' or d.data ->> 'btype' = 'agent')
   and coalesce(d.data ->> 'email', '') = '' and coalesce(d.data ->> 'recordEmail', '') = ''
 order by 1;


-- ############################################################ supabase-one-booking-per-unit.sql

-- HAUSTALK Sales Desk — one active booking per unit (first to save wins)
-- Run from the Supabase SQL Editor. Safe to run again. Contains no password.
--
-- When two people reserve the same unit at almost the same time, the database keeps the FIRST save and refuses the second.
-- The desk then tells the second person "Someone reserved this unit first" and refreshes so they see the unit as taken.
-- A cancelled booking does not count, so a unit can be reserved again after its booking is cancelled.
--
-- If the result says some units ALREADY have two active bookings, nothing is changed: fix those bookings first
-- (cancel the extra one in the desk), then run this again.

do $$
declare
  v_dupes text;
begin
  select string_agg(lot || ' (' || n || ' bookings)', ', ') into v_dupes
    from (select d.data ->> 'lotId' as lot, count(*) as n
            from public.docs d
           where d.collection = 'sales' and coalesce(d.data ->> 'lotId', '') <> ''
             and coalesce(d.data ->> 'status', 'active') <> 'cancelled'
           group by 1 having count(*) > 1) t;
  if v_dupes is not null then
    raise notice 'NOT DONE — these units already have more than one active booking: %', v_dupes;
    return;
  end if;
  create unique index if not exists docs_one_active_booking_per_unit
    on public.docs ((data ->> 'lotId'))
    where collection = 'sales' and coalesce(data ->> 'lotId', '') <> '' and coalesce(data ->> 'status', 'active') <> 'cancelled';
  raise notice 'OK — one active booking per unit is now enforced.';
end
$$;

-- What is in place now (shows the rule if it was created):
select indexname as rule_in_place from pg_indexes where schemaname = 'public' and indexname = 'docs_one_active_booking_per_unit';


-- ############################################################ supabase-broker-uploads.sql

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


-- ############################################################ office logins (from supabase-office-accounts.sql)
-- Logs in: owner@haustalk.inc, admin@haustalk.inc, docs@haustalk.inc, billing@haustalk.inc — all with this default password at first.
-- ↓↓↓ The default password for the four office logins goes between the quotes. ↓↓↓
select public.office_accounts_setup('PUT-THE-DEFAULT-PASSWORD-HERE') as result;
