# Expired broker accounts can still reserve (tagged, no commission by default)

The office asked that brokers keep booking after their account expires, so
expiry no longer locks the account. Instead:

- **Booking continues.** A broker (or one of their agents) whose account has
  expired keeps the full menu and the Reserve button. Their banner now says
  they can still reserve but should renew as soon as possible. The
  renewal-only page and the "renew to reserve" chip are gone, and bookings are
  no longer put on hold.
- **Tagged.** A booking made while the account was expired is saved with
  `expiredBooking: {on, expiry, reviewedAt}` and starts with a 0% commission.
  The office sees a red **Booked while expired** chip in the booking file and
  in the bookings list. Brokers don't see the tag, and commissions stay hidden
  from them.
- **The office sets the commission.** In Edit buyer, the commission can be
  either a **% of the contract price** or a **fixed amount (₱)**
  (`commission.mode` = `rate` | `amount`, plus `commission.amount`). Saving a
  tagged booking marks it as checked (`reviewedAt`, `reviewedBy`); the tag
  itself stays.
- **Dashboard.** The office dashboard shows a "Booked while the broker's
  account had expired" card, with the unchecked bookings listed first and each
  one's commission and Checked or To check status. A "Needs attention" tile
  counts the bookings still to check.
- **Reserve form (office).** When the chosen broker's account has expired, the
  preview warns that the booking will be tagged with no commission.
- Commission labels in reports, the booking file and exports show
  "fixed ₱…" for fixed amounts. Totals use `commissionTotal()`, which handles
  both modes.
- Renewing no longer adds "days on hold" to deadlines, because nothing is held
  any more.

Not changed: database rule `ht_caller_broker()` (docs/supabase-broker-logins.sql)
still refuses an expired broker when they **add or reset an agent** in the
hosted app. Booking itself is not blocked by the database.

Test: `e2e/expired.js` and `e2e/agent_expired.js`.
