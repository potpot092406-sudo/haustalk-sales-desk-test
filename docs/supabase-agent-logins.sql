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
