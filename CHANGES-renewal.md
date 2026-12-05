# Broker renewal — 27 Nov 2026

HausTalk: for renewal, brokers submit all the application documents again EXCEPT the PRC ID (only when it has expired),
the BIR Certificate and the Service Invoice. The 15 days on the first accounts are the window to renew; a renewal makes the
account valid for ONE YEAR from the day it is renewed.

## In the desk
- Broker: from 15 days before the end date (and after it), My Bookings shows the notice with "What to bring for renewal":
  a read-only checklist that shows what is still needed and what the office has ticked.
- Office: a renewal checklist per broker, like the application checklist — Administration ticks Submitted / Accepted,
  Sales Documentation ticks Verified. Renewal list items: Accreditation Form & Agreement, PRC ID (only if expired or no PRC
  validity date on file; "Still valid — not needed" takes it off), DHSUD ID, AMLA certificate, 1×1 ID photos, SEC/DTI papers
  (corporations / partnerships only). BIR Certificate and Service Invoice are shown as not needed.
- Owner / Administration press "Renew until <date one year from today>" (asks first when something is not verified yet). The
  account's "valid until" moves, the status becomes Accredited (unless suspended), the checklist starts empty for next year,
  and the renewal is kept in the broker's history.
- Where: Brokers page → "Renewal" filter and a "Renewal x/y" chip on each broker due or under way; the broker's dialog
  → "Renewal checklist"; Documents page → "Broker renewals" (with "to verify" for Sales Documentation).
- Also: the application status page no longer says "will give you your PIN" (brokers log in with a User ID).

## Data
people/<id>.renewal = {reqs:{baf|prc|dhsud|amla|photos|sec:{sAt,sBy,aAt,aBy,vAt,vBy}}, prcOk}, renewHistory = [{on,until,by}],
accred.renewedAt / renewedBy. No database change needed.

## When the account has ended (decided with HausTalk, 27 Nov 2026)
- The broker still logs in with the same User ID and password, but the desk shows only the "Renew your account" page: the date it
  ended, the renewal checklist with the office's ticks, and their reservations listed as on hold. Available Units, My Bookings,
  My Agents and Reports are closed until the office renews the account. Agents of that broker are locked with them.
- Their reservations are left exactly as they are: no automatic cancellation while the account has ended. The office sees
  "on hold · broker renewing" on those bookings.
- On renewal, every booking whose documents deadline fell after the end date gets the days on hold added (recorded in the
  booking's override log), so the broker does not come back to an instant cancellation.

# Printable forms on phones — 28 Nov 2026
- The Broker Accreditation Form, Purchase Application Form and the other printed forms are shrunk to the phone's width as a picture of
  the page (transform: scale) instead of CSS zoom, and the page tells phones not to enlarge small text by themselves
  (text-size-adjust: 100%). On iPhones the enlarged text made the headings run into each other.
- The form toolbar on a phone: the title on its own line, the three buttons in one row below it.
- The downloaded copy of a form also fits the phone's width. Printing is unchanged (full size).
