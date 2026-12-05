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
