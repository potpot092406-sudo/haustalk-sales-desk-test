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
