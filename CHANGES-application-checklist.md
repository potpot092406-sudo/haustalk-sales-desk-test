# Changes — requirements checklist for broker applicants (26 Nov 2026)

On top of CHANGES-2026-11-27-broker-logins.md. For new applicants only ("Apply as a broker").

## What it does
- Each application carries the list of requirements the applicant brings to the office (Accreditation Form & Agreement, PRC REB
  license, DHSUD ID, BIR COR & Service Invoice, AMLA certificate, 1×1 ID photos; SEC/DTI papers for corporations/partnerships).
- Every requirement has the same three steps as a booking's documents: **Submitted → Accepted → Verified**.
  Administration ticks Submitted and Accepted (ticking Accepted also marks it Submitted); Sales Documentation ticks Verified, and
  only once the requirement is accepted. Unticking a step clears the steps after it; a verified item is locked for
  Administration until Sales Documentation unticks it.
- The applicant sees the progress (read-only, dates only, no staff names) on the status page: right after applying, and any
  time under *Check your status* with their mobile number.
- *Check your status* and the status itself are full pages of their own (the photo panel slides away, like Apply as a broker).
  On a computer the three status steps are on the left and the requirements on the right; on a phone they stack.
- Office: **Broker applications** (Setup → Users for Administration; a button on the Documents page for Sales Documentation,
  with the number waiting to be verified). Applications are collapsed to one line each with "n of m verified"; open one to tick.
- **Approve** still creates the broker account. If some requirements are not verified it asks first; it does not block.

## Data
- `public.broker_apps.reqs` (jsonb): `reqs[key] = {sAt,sBy,aAt,aBy,vAt,vBy}`; keys `baf prc dhsud bir amla photos sec`.
- `broker_app_req(id, key, step, on, by)` — office login only — does one tick atomically; `broker_app_status(mobile)` now also
  returns `btype` and the requirement dates. Re-run `docs/supabase-broker-apps.sql` (safe on top of the earlier version).
- Preview: kept on the application inside `settings/main.brokerApps`, same shape. (src/40-constants.js `BA_REQS`, `baApplyStep`;
  src/42-supabase.js `setBrokerAppReq`; src/43-shell.js `baChecklistHTML`; src/48-modals.js `mBrokerApps`)

## Fixes found on the way
- The `hidden` attribute now always hides (`[hidden]{display:none!important}`). Before, anything with its own display ignored it:
  the "SEC/DTI papers" chip showed for individuals; the user dialog showed "Broker or agent?" and the accreditation row for
  office users; and on sign-out the previous page stayed in the document underneath the log-in screen.

## Log-in page
- The gold "Broker — first time logging in?" banner is gone. Under **Log in** there is now "Forgot password?" (opens a one-line
  note: ask the office to reset, then set a new password), and below it a second, outlined button with its own label:
  *Accredited broker without a login yet?* → **Set up my broker login**. The wording says who it is for, so someone who is not
  accredited does not take it for a sign-up; the page it opens is titled "Set up your broker login" and points the
  not-yet-accredited to Apply as a broker.
- When a User ID log-in fails, the error message itself links to the same page.
- "Try the demo" is one line of text with a link instead of a button and a paragraph, so the whole page fits a laptop screen
  without scrolling. Nothing is remembered per device any more except the last User ID. (src/42-supabase.js `renderLogin`)
