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

-- ↓↓↓ The default password for the four office logins goes between the quotes. ↓↓↓
select public.office_accounts_setup('PUT-THE-DEFAULT-PASSWORD-HERE') as result;
