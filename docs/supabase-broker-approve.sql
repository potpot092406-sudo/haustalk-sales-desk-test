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
