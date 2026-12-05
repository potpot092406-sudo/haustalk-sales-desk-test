# Changes — Brokers page and Setup → Users (27 Nov 2026)

On top of CHANGES-whistlewood.md.

- **Brokers page** (Owner, Administration): one card, "Accredited brokers", listing every broker with their User ID, realty, contact,
  accreditation and **login state** ("Not logged in yet" / "Logged in · date"), plus the standing columns as before.
  Filter: All / Logged in / Not logged in yet, with counts. Search by name, realty, User ID or mobile (across all pages).
  **20 rows a page** with Previous / Next. Agents keep their own card (paged the same way when there are more than 20).
- The **Office user groups** card is no longer on the Brokers page; office users are managed under Setup → Users (linked from
  the foot of the page).
- **Setup → Users**: search box, 20 rows a page, office users listed first.
- Fix: the brokers search shared its saved text with the Payments search (same key); they are separate now. Search boxes no longer
  trigger a second render when they are replaced.
- The brokers from HausTalk's accredited list appear here once the database setup file has been run in Supabase — it is what adds
  their records. (src/44-views.js `viewPeople`, `pageOf`, `pagerHTML`)
