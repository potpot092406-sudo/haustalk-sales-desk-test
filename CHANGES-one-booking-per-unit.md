# One booking per unit: the first to save wins

Two people can open the reserve form for the same unit (two brokers, or a
broker and the office). Now only the **first save** counts:

- **Before saving,** the desk asks the database whether the unit already has
  an active booking, not only what this screen shows.
- **In the database:** `docs/supabase-one-booking-per-unit.sql` adds a
  unique rule allowing only one active booking per unit. This also covers two
  saves in the same second. Cancelled bookings don't count, so a unit can be
  reserved again after a cancellation.
- **The second person** sees **"Someone reserved this unit first"** with one
  button, **Refresh**. The desk re-reads the latest data, closes the reserve
  form and shows the units page, where the unit is no longer open.
- **The site demo and the preview** follow the same rule. Two windows in the
  same browser behave like two brokers.

Run once in the Supabase SQL Editor: `docs/supabase-one-booking-per-unit.sql`.
If any unit already has two active bookings, it lists them and changes
nothing. Without the SQL, the pre-save check still catches nearly every case.

Tests: `e2e/race_hosted.js` (pre-save check, and the database refusing a
same-moment save) and `e2e/race_demo.js` (two windows, two brokers).
