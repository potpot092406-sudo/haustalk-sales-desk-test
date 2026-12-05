# Changes (27 Nov 2026) — broker logins with a User ID

On top of CHANGES-2026-11-26.md. Record shapes only gain optional fields; `public.docs` is unchanged.
One new table and five functions (`docs/supabase-broker-logins.sql`, run once), then the broker list (delivered separately —
it holds the brokers' names and is not part of this repository). SEED_VERSION 14 → 15 (preview data upgraded in place).

## How it works
- Brokers on HausTalk's accredited list each have a User ID (`HTB-0001`, from the list number). No temporary passwords.
- **First time logging in** (button on the log-in page): type your name → the matching brokers and their User IDs are shown →
  pick yourself → set your own password, give your mobile number (email optional), tick "I am …" → the account opens.
- Afterwards: **User ID + password** on the normal log-in page. The same box takes the office email for staff.
- An account that already has a password cannot be claimed again. **Reset login** (Brokers → open the broker; office login
  only) removes the password so the broker repeats the first login. That is also the "forgot my password" path for now.
- The last User ID used on a device is remembered (never the password). (The first-time button was later replaced by a link —
  see CHANGES-application-checklist.md.)
- **Valid until** (`accred.expiry`): the list is loaded with one date. From 15 days before it a broker sees a notice; after
  it the broker still logs in and works on existing bookings but cannot reserve new units ("Expired"). Administration
  renews by setting a later date in the broker's record.

## Hosted desk
- `broker_find(text)` and `broker_activate(login, password, mobile, email)` are callable without a login;
  `broker_reset(login)` only by the office login; `broker_preload(jsonb, date)` and `broker_setup_check()` only from the SQL Editor.
  `public.broker_accounts` has row-level security and no policies: nobody reads it directly.
- Every activated broker is their own Supabase Auth user, created by `broker_activate` (no admin key in the browser, public
  sign-ups stay off). Its e-mail is only a label built from the User ID (`htb-0001@brokers.haustalk.internal`, see
  `BK_DOMAIN` in src/42-supabase.js and `ht_broker_email` in the SQL — keep them in step); no e-mail is ever sent to it.
- The Auth user carries `personId` in `app_metadata` (server-written). A session with a `personId` opens that broker's account
  directly and never shows the name + PIN list; "Sign out" logs that account out. (src/42-supabase.js `bootWeb`, `renderLogin`,
  `brokerSignIn`; src/42-data.js `afterLoad`; src/43-shell.js `renderGate`, `signOut`)
- The name + PIN list (office login) no longer lists brokers who have a User ID.
- First logins are limited to 10 a day per internet connection.
- `docs/supabase-broker-apps.sql`: broker applications are now readable by the office login only (`ht_is_staff()`), since
  brokers have logins of their own.

## Screens
- src/42-supabase.js — broker-login layer (`brokerFind`, `brokerActivate`, `brokerSignIn`, `brokerReset`), log-in form.
- src/43-shell.js — `renderFirstLogin`, `renderFirstSet`; "valid until" notice; the splash no longer waits 8 s on the hosted
  log-in page (it was waiting for the name + PIN button, which that page does not have).
- src/44-views.js — Brokers page: User ID, "not logged in yet", how many have logged in, a search box; Setup → Users shows the User ID.
- src/48-modals.js — user dialog: User ID, login state, Reset login, "Account valid until"; no PIN for User-ID brokers;
  expired brokers are refused in `mNewSale` and left out of the office's broker picker (now sorted A–Z).
- src/40-constants.js — `accredExpiry`, `accredExpired`, `accredDaysLeft`, `accredBlocked`, `bkNorm`.
- Offline preview: four invented list brokers (HTB-9001…9004) to try the flow; the password is kept hashed in this browser.

## Known limits (unchanged by this work, more visible with 200+ outside logins)
- What each user group may see is enforced in the browser. Any logged-in account can still read every record through the
  database API. Per-broker database rules are the next step before the desk holds sensitive buyer papers at scale.
- Agents added by a broker still use a PIN on the office login; they do not have User IDs yet.
- Renewal is done by Administration changing the date; there is no in-app renewal request yet (DES-3).
