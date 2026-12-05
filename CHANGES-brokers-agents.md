# Brokers & Agents page — 28 Nov 2026
- Sidebar "Brokers" is now "Brokers & Agents", with the number of pending broker applications on it.
- The page has three tabs: Accredited brokers · Agents · Applications. People who applied online are only under Applications
  (they are not accredited yet) — Pending / Approved / Dismissed, with each applicant's requirements progress.
- Clicking an applicant opens their application: details, the requirements checklist (Administration ticks Submitted / Accepted,
  Sales Documentation ticks Verified), and Approve / Dismiss.
- Approve gives the next broker User ID (after the highest HTB number, e.g. HTB-0492), an accredited record valid for one year,
  and a place on the accredited list, so the broker uses "Set up broker login" to choose a password. "Open their record" sets
  their commission rate. (Before: Approve opened Add person with a PIN, which could not log in.)
- Setup → Users' "Broker applications" button opens the Applications tab. Sales Documentation still opens the applications from
  the Documents page.
- Database: docs/supabase-broker-approve.sql (broker_approve). Run it once in Supabase.
