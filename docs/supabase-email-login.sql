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
