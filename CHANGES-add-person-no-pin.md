# Add person on the site: office staff, e-mail login, no PIN

On the live site, Setup → Users → **+ Add person** asked for a 4-digit PIN,
but nobody on the site logs in with a PIN. It is now for **HausTalk office
staff** (for example a Sales Documentation person):

- **User groups:** Owner, Administration, Sales Documentation, Billing &
  Collection. Administration can add only Sales Documentation and Billing &
  Collection. There is no Broker option: brokers join through Apply as a
  broker, and agents through their broker's My Agents.
- **Fields:** name, mobile, and the required **log-in e-mail**. No PIN,
  commission or accreditation fields.
- **Saving:** the database function `office_add_person`
  (docs/supabase-office-add.sql) creates their record and their own e-mail
  login, then shows a **temporary password once**. At their first log-in they
  choose their own password, as after a Reset password.
- **Site demo:** nothing reaches the database. The person gets a demo-only PIN
  so they appear in the sample sign-in list.
- Editing anyone on the site no longer shows a PIN field.

**Before you use it, run once:** `docs/supabase-office-add.sql` in the Supabase
SQL Editor. Until then, saving says that adding office staff is not switched
on yet.

Tests: `e2e/addoffice_hosted.js` and `e2e/addperson_demo.js`.
