# Applicants upload their accreditation documents online

Applicants no longer have to visit the office just to find out a document is wrong.
They upload each requirement from their status page. Sales Documentation checks each one
online, and the applicant brings the originals only once everything is OK.

## Two stages per requirement

1. **Online check:** the applicant uploads, and the office marks it **✓ OK** or **✗ Needs fixing**
   with a note. The applicant sees the note and uploads again.
2. **Originals at the office, as before:** **Submitted → Accepted → Verified**. Administration or
   Sales Documentation ticks Submitted and Accepted; Sales Documentation ticks Verified.

A requirement is cleared online when it is OK, or when it was already handed in (Submitted).
Once every requirement is cleared, the applicant sees **Ready to pass**.

## Applicant (status page)

- **Steps:** Submitted → **Upload & review** → **Ready to pass** → Approved.
- **Before Ready to pass:**
  - Each requirement has an Upload file button (photo or PDF; photos are shrunk to about
    2000 px JPEG, 10 MB max).
  - It shows *Waiting for review*, *✓ OK*, or *Needs fixing* with the office's note and an
    **Upload again** button.
- **Ready to pass:**
  - A green banner says to bring the originals and show the code.
  - The checklist switches back to the familiar view: Not submitted / Submitted / Accepted
    / Verified, with the three ticks per requirement.
  - Each file still shows "checked online ✓".
- **Application code (HT-7K3P):** shown right after Submit.
  - On the same browser, the mobile number alone opens everything (the token is remembered
    in `localStorage["haustalk.baAccess"]`).
  - On another phone or computer, the mobile number shows progress only (no files or
    notes); entering the code unlocks uploads and notes.
  - 8 wrong codes in an hour lock that number for the hour.
  - The office sees the code on the application.

## Office (Brokers & Agents → Applications)

- **Online part of each requirement:**
  - **View** opens the uploaded file in a new tab (a 10-minute signed link).
  - **✓ OK**
  - **✗ Needs fixing** opens a note box ("What should they fix? (the applicant sees this)")
    with **Send to applicant**.
  - Once OK: "✓ OK online · date · name" and **Undo**.
  - Items with no upload can be marked OK too.
- **Below each requirement:** the Submitted / Accepted / Verified ticks, available as
  before.
- **List chips:** "x of n OK online", "y to check", "z needs fixing"; then
  "Ready to pass" and "a of n verified".
- **To do — broker documents:** now has three columns:
  - **Uploaded — to check online**
  - **Submitted — to accept**
  - **Accepted — to verify**
- **Approve:** unchanged. It asks first when not every requirement is verified.
- Renewals are unchanged.

## Data

`broker_apps.reqs[key]`:

| Field | Meaning |
| --- | --- |
| `file` | `{path, name, type, size, at}` (preview: `data` instead of `path`) |
| `oAt`, `oBy` | OK online |
| `fAt`, `fBy`, `fNote` | needs fixing |
| `sAt`, `aAt`, `vAt` | Submitted / Accepted / Verified, unchanged |

New columns `code` and `token` are filled in for existing applications by the SQL.

## Database — run `docs/supabase-broker-uploads.sql` in Supabase BEFORE uploading the new files

- Private storage bucket **broker-docs**: 10 MB per file, JPG/PNG/WebP/PDF only.
  - Applicants can only add files inside their own application folder, and only with the
    token. Max 30 files per application.
  - Only signed-in office staff can open files.
- New functions: `broker_app_open`, `broker_app_view`, `broker_app_file`, `broker_app_fix`.
- Updated functions:
  - `submit_broker_app`: returns code + token.
  - `broker_app_status`: adds id and the online state, still no files or notes.
  - `broker_app_req`: adds step `ok`.
- Safe to run again. The old desk keeps working with the new SQL, so run the SQL first.

Tested on a local PostgreSQL 16 with Supabase-like roles:

- A wrong token or folder is refused by storage.
- The public can't read applications or files; staff can.
- OK online, Needs fixing, and Submitted → Accepted → Verified (Verified needs Accepted) all
  behave as described.
- No re-upload once a requirement is OK or Submitted.
- Codes lock after 8 wrong tries.

Tests: `e2e/uploads.js` (preview), `e2e/uploads_hosted.js` (hosted build with
`e2e/sbstub9.js`, desktop and phone).
