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
