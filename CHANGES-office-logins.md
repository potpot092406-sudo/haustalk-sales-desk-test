# Office logins by e-mail — 27 Nov 2026

Requested: the four office accounts on the live desk log in with a fixed e-mail and one default password for now; each person
can change them later.

## How it works
- **Log in**: owner@haustalk.inc, admin@haustalk.inc, docs@haustalk.inc, billing@haustalk.inc with the default password (set when
  the database script is run; not in this repository). The desk opens straight into that account — no PIN, no name list.
  No forced password change on the first log-in (decided 27 Nov).
- **My details** (tap your name at the lower left): name, mobile, **log-in e-mail** and **password**. While the password is still
  the default, the password section is open with a reminder.
- **Setup → Users**: the four show their log-in e-mail and "default password" until changed. The Owner can change any of their
  log-in e-mails and **Reset password** (a temporary password, shown once; the person must then choose their own before the desk
  opens). Administration can rename them but not change their e-mail or password. Office logins cannot be deleted.
- Typing HT-OWNER on the log-in page now says to use the e-mail. The shared office e-mail + name + PIN log-in still works.

## Database
`docs/supabase-office-accounts.sql`: `office_accounts_setup(default_password)` creates the four logins, or moves the version 4
User-ID logins (ht-owner@brokers.haustalk.internal) to their e-mails with the default password; a login already on an e-mail is
left unchanged. `office_password_reset(email)`, `office_set_login_email(person, email)` (the person or the Owner),
`ht_office_person()`, `ht_temp_password()`, and `ht_is_staff()` accepting an office account's own login.
Do not run the old version 4 setup file again after this: it would add a second User-ID login for each office account.

## Files
src/40-constants.js, 42-supabase.js, 42-data.js, 43-shell.js, 44-views.js, 48-modals.js, 50-forms-actions-events.js,
10-styles.css.html; docs/supabase-office-accounts.sql, docs/supabase-broker-apps.sql, docs/supabase-broker-logins.sql;
README.md, CLAUDE.md.

# Add an agent (broker) — 27 Nov 2026
- The commission field is gone: a broker can't set an agent's commission. A new agent starts at the broker's own rate; HausTalk
  (Owner / Administration) changes it under Setup → Users. Editing an agent never changes the rate.
- Every field is required: full name, 4-digit PIN, mobile (11 digits, 09…) and email. Save flags each empty or wrong box.
