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
