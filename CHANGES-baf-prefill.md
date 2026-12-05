# Pre-filled Broker Accreditation Form (PDF)

The official form (BROKER ACCREDITATION 2026, ver. 11-2026) now ships with the app
as a PDF (`src/56-baf-pdf.js`, `BAF_PDF_B64`) and replaces the old on-screen form.

- **Apply as a broker.** A "Download my pre-filled form (PDF)" button fills in what the
  applicant has typed so far: realty / business name, last, first and middle name,
  suffix, email and mobile, in the Individual section, or in the Corporation /
  Partnership section when "Applying as" is Corporation / Partnership. The full name is
  also printed above "Broker/Representative" on page 2 so they sign over it. Nothing is
  sent to the office by this button. "or the blank form" downloads the empty PDF.
- **Application status page.** The applicant can download their pre-filled form again
  until they are approved.
- **Office (Brokers & Agents → Applications).** Each application has a "Pre-filled
  Accreditation Form (PDF)" link with that applicant's details.
- Everything else on the form (addresses, PRC, DHSUD, TIN, checkboxes, signature) is
  filled in by hand.
- Filling uses pdf-lib 1.17.1, loaded from jsDelivr only when someone downloads. If it
  can't load (no internet), the blank form is downloaded and a message says so.
- New applications also save `lastName`, `firstName`, `middleName` and `suffix`. Older
  applications are split from `name`.

Test: `e2e/baf_pdf.js` (offline build), `e2e/baf_hosted.js` (hosted build, desk + phone).

## Apply as a broker: email, realty name and full middle name required

- **Email** and **Realty / business name** are no longer optional on Apply as a broker.
  Submit shows "Enter your email address." / "Enter your realty or business name." under
  the empty boxes, and a mistyped email is still refused.
- **Middle name** is required too, in full: "S", "S." or "M. S." is refused with
  "Full middle name, not the initial." Names like "Dela Cruz" or "De los Santos" are fine.
  The full middle name goes on the Accreditation Form; lists still show "Maria L. Santos".
- Checked in the app only. `submit_broker_app` (database) is unchanged, so no SQL to run.

Test: `e2e/ba_required.js`.

## Apply as a broker: "Back to sign in" moved

- The "← Back to sign in" link now sits centred under **Submit application** instead of
  above the name boxes. Test: `e2e/back_link.js`.

## Apply as a broker: requirements box redesigned as two steps

- The beige box with chips is replaced by two numbered cards:
  **1 · Download your Accreditation Form** (green, outlined download button with an icon,
  plus "or the blank form") and **2 · Bring these personally to the HausTalk office**
  (gold, the requirements as a two-column checklist; one column on phones). SEC/DTI
  papers still appear only for Corporation / Partnership.
- On screens wider than 820px the Apply page is wider (760px) and the two steps sit
  side by side, the checklist in one column. Phones and narrow windows stack them.
- Styles: `.basteps`, `.bastep`, `.bareqlist`, `.gform.applyb` in `src/10-styles.css.html`.
  (`.bareqs` is the office/status checklist and is untouched.) Test: `e2e/layoutb.js`.

## "& Agreement" removed from the accreditation requirement

- The office has the Agreement signed at the office, so the requirement now reads
  **Accomplished Broker Accreditation Form** (`BA_REQS` and `RENEW_REQS` in
  `src/40-constants.js`). The key stays `baf`, so ticks already saved are kept.
- The requirements in step 2 use a small document icon instead of an empty checkbox, so
  they don't look like something to tick.
