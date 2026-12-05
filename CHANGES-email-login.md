# Sign in with email (User IDs no longer used to sign in)

The log-in page now asks for **Email** and password for everyone: brokers,
agents and office staff.

- **Brokers and agents.** The desk asks the database which account the email
  belongs to, using `ht_login_email` from `docs/supabase-email-login.sql`. It
  matches either the email on the account or the email on record
  (`recordEmail`, from HausTalk's broker list), ignoring letter case. Their
  Supabase login is unchanged, so passwords stay the same.
- **Office staff.** They sign in with their email as before. If the lookup is
  unavailable, an office email still signs in directly.
- **Typing a User ID** (HTB-… / HTA-…) shows: "User IDs are no longer used to
  sign in. Sign in with your email address."
- **An email shared by two accounts** is refused with "contact the HausTalk
  office". Adding an agent, or an office edit of someone's email, now blocks an
  email that another account already uses.
- **Remembered value.** Only an email is remembered for next time, never a
  User ID.
- **Wording updated** everywhere the desk said "log in with your User ID":
  first-time setup, agent added, broker approved, My Agents, the person
  dialog, and the demo hints. The User ID is still shown for the records.

**Order to go live:**
1. Run `save-broker-record-emails.sql` (from HausTalk's list; never committed
   to Git).
2. Run `docs/supabase-email-login.sql`. Its last query lists brokers and
   agents who already have a password but no email on their account. The
   office adds an email for each, under Brokers & Agents → the person → Email.
3. Then deploy this update.

Not yet changed: "Set up broker login" still finds the broker by name. The
office setup code and email codes come next.

Tests: `e2e/email_login_hosted.js`, plus the updated agent and sign-in tests.

## Release note (December 5, 2026)

Re-deployed from the repository owner's account. Vercel did not deploy the
earlier commit because it came from a collaborator account. This commit only
updates this note; the email sign-in code is the same as in the previous
commit.

Before this deploy, confirm that both SQL scripts have been run in Supabase:
`save-broker-record-emails.sql` and `docs/supabase-email-login.sql`.
