# HAUSTALK Sales Desk — lot reservations tracking

Single-file web app (vanilla HTML/CSS/JS, no framework, no build dependencies) for HausTalk, Inc.
Tracks lot inventory, broker reservations, the Sales Operations Booking Flow (25 Sep 2026), payment confirmation,
document confirmation, reminders, commissions and dashboards.

## Run it
Open `dist/haustalk-sales-desk.html` in Chrome/Edge/Safari. No server needed.
Sample sign-ins (preview build): Owner — Winston Cruz 1234 · Administration — Marites Bautista 2222 ·
Sales Documentation — Joel Ramirez 3333 · Billing & Collection — Liza Fernandez 4444 · Brokers — Angelica Robles 1111, then 1112–1115.

## Edit it
Edit files in `src/`, then `python3 build.py` → `dist/haustalk-sales-desk.html`.
(`node` is used only for a syntax check if present.)

    src/10-styles.css.html        design tokens, light/dark themes, phase colours (--ph-*), components
    src/20-body.html              page skeleton
    src/30-geometry.js.html       window.HT_GEO — surveyed lot polygons for Molavera (240), The Granary (1,520) and Whistlewood (673). ~540 KB. Avoid loading into an AI context; it is data.
    src/40-constants.js           PHASES, REQ_TEMPLATE (requirements per phase), ROLES, FORMS, helpers
    src/41-workflow.js            state, rules, deadlines/expiry, auto-advance, cancellation + queue hand-over, commissions, lotState
    src/42-data.js                boot, preview store (localStorage, key haustalk.preview, SEED_VERSION), migrations, sample data
    src/43-shell.js               sign-in gate, navigation per user group, page titles
    src/44-views.js               Dashboard, Inventory, Bookings, Payments, Documents, Brokers, My Bookings, My Commissions, Setup
    src/45-siteplan.js            schematic plan + real CAD plan renderer (pan/zoom, tooltips, LOD labels)
    src/46-booking-file.js        the booking drawer (requirements, deadline, queue, payments, commission, buyer)
    src/47-modal-core.js          modal(), field helpers, validators (PH mobile, email, commission rate)
    src/48-modals.js              reserve, payments + proof attachments, buyer, users, unit card, queue, rules, cancel, override, open/close units
    src/49-setup-modals.js        property + bulk lot creation
    src/50-forms-actions-events.js pre-filled forms (PAF, Reservation Agreement, Quotation Sheet), statement, actions, event delegation

## Data model (preview store)
Collections: projects, lots, sales (bookings), people, settings.
- lot: {projectId, block, lot, areaSqm, pricePerSqm, price, model, status: "open"|"unavailable", rfo: bool, queue: [...]}
- sale: {code, lotId, projectId, brokerId, price, terms, reservationFee, buyer{name, phone, email, address, borrowerType, civil, spouse, coBorrower, aif,…},
         phase: "reservation"|"reserved"|"compliance"|"verified", status: "active"|"cancelled", heldAt, holdUntil, reserveDate,
         phaseLog{phase:{at,by}}, reqs{key:{status: pending|submitted|complete|na, at, by, note}}, payments[{type, amount, method, ref, paidOn, status, attachment?}],
         override{phase: date}, reminders[], commission{rate, released[]}}
- Lot state is derived: active booking's phase, else the lot's own open / RFO / not-yet-for-sale flag.

## Rules (Setup → Booking rules) — Design Confirmation Sheet DES-2 (docs/DES-2_design_confirmation.pdf)
Phases: NOT YET FOR SALE (gray) · OPEN FOR SALE (white; RFO units orange) · RESERVED (yellow) · RESERVED AND PAID (light green) ·
RESERVED AND DOCUMENTED (medium green) · RESERVED AND VERIFIED (dark green) · CONTRACT SIGNING (light blue) · SOLD (dark blue).
- RESERVED: the broker reserves with the reservation fee proof and the buyer's IDs uploaded (no hold window). Billing & Collection confirms the fee with the bank → RESERVED AND PAID.
- RESERVED AND PAID: the checklist (reservation, initial and compliance documents) is due within complianceDays 21 of the Reserve Date (the date the fee was paid). Broker ticks Submitted, Administration ticks Accepted. Reminder alert to Administration/Owner on remindDays 18. At day 21 the booking is cancelled automatically and the lot goes to NOT YET FOR SALE, unless Administration set `noAutoCancel` (or moved the date, `override.paid`).
- All Accepted → RESERVED AND DOCUMENTED (auto). Sales Documentation verifies (expected verificationDays 5, flagged, never cancelled). All Verified → RESERVED AND VERIFIED (auto); commission earned from here.
- Sales Documentation marks the contract ready → CONTRACT SIGNING; the broker sets `signing.date`; Sales Documentation records the signed contract → SOLD.
- Bookings saved before DES-2 (no `phaseV`) are converted on load by `normSale()` and written back once; an overdue converted deadline is reset to 7 days.

## Going live
The preview keeps data in each browser's localStorage. For a shared deployment, replace `mockStore` in src/42-data.js with a real
backend that offers the same tiny interface (collection(c).onSnapshot / doc(path).update|set) — the rest of the app does not care where data lives.
Attachments are stored as resized data URLs (≤ ~200 KB each) and should move to object storage in a hosted version.

## Hosted desk (Supabase + Vercel)
Live at https://haustalk-sales-desk.vercel.app — Vercel project `haustalk-sales-desk` (team guadhealth), Supabase project `haustalk-sales-desk` (ref zoguggxkfooxjkewehxy, Singapore).
- Database: one table `public.docs (collection, id, data jsonb)`, row-level security = signed-in users only, realtime on. Setup: `docs/supabase-setup.sql`.
- Logins: Supabase → Authentication → Users (email + password). Sign-ups are meant to be off. After logging in, staff pick their name + PIN as before.
- Build and deploy: `python3 build.py --web` → `web/index.html`, commit, and push to `main` on GitHub (maepcruz/haustalk-sales-desk). Vercel deploys every push to `main` automatically (project root directory: `web`, no build step). `cd web && vercel deploy --prod` still works for a manual deploy.
- `web/supabase-config.js` holds the project URL and the publishable key (public by design). Never put the secret / service_role key in this project.
- The Claude artifact (`python3 build.py` → dist/) keeps its own separate database; the two do not sync.
- Broker applications: "Apply as a broker" on the login page is public (no account). Run `docs/supabase-broker-apps.sql` once in the Supabase SQL Editor: it creates `public.broker_apps` and two functions the public form uses (`submit_broker_app`, `broker_app_status`). The public can only add an application or look up the status of one mobile number; signed-in staff read them under Setup → Users → Broker applications. Until the script is run the form says online applications aren't switched on.
- Price list: `src/42-pricelist.js` holds the Molavera and Granary price list. New units get it when they are loaded; units already in the database get it from **Setup → Properties → Apply price list** (shows what will change first; units with an active booking keep their status; units missing from the list are held as NOT YET FOR SALE). Run it once per property after deploying a new price list.

## Broker logins (User ID + password)
Brokers on the accredited list log in with a User ID (`HTB-0001`) and their own password; the first time they find their name on
the log-in page and set the password themselves. One-time database setup: run `docs/supabase-broker-logins.sql`, then the broker
list script (kept outside the repository — it contains names). Details and limits: `CHANGES-2026-11-27-broker-logins.md`.
In the preview, try it with the sample brokers: *First time logging in?* → search "Villareal".

## Whistlewood
Third property with a real site plan (673 lots, 19 blocks), added from its AutoCAD file. On the hosted desk: Setup → Properties →
**Add Whistlewood**, then Inventory → Whistlewood → **Load units from the CAD plan**. See `CHANGES-whistlewood.md`.

## Broker applicants' requirements
Each application has a requirements checklist (Submitted → Accepted → Verified), ticked by the office and visible to the applicant
under *Check your status*. See `CHANGES-application-checklist.md`.

## data/
What was loaded into the shared database of the published desk (https://claude.ai/artifact/8cfLwBf27yYwwGCy8XUH9S), by collection and document id:
- `cad-lots.json` — Molavera and The Granary, their 1,760 lots from the CAD files, and the booking rules (`settings/main`).
- `sample-data.json` — the preview build's sample users, sample properties (Verdana Hills, Casa Ilaya, Northfield Ridge), their 48 lots and 12 sample bookings. Remove these from the database before going live.

### Office logins by e-mail (hosted desk)
Four office accounts log in with their own e-mail and password instead of the shared office e-mail + name + PIN:
`owner@haustalk.inc`, `admin@haustalk.inc`, `docs@haustalk.inc`, `billing@haustalk.inc` (one per user group). They start with one
default password, set in the last line of `docs/supabase-office-accounts.sql` when it is run (the repository copy has a placeholder —
the password is never committed). Run it after `docs/supabase-broker-logins.sql`. Each person changes their password and log-in e-mail
under My details (tap your name at the lower left); the Owner and Administration see who is still on the default password in
Setup → Users. The Owner can change any of the four log-in e-mails there and give a new temporary password (Reset password) — after a
reset the person must choose their own before the desk opens. Internally the records keep `loginId` HT-OWNER … as a marker.
The shared office e-mail log-in keeps working.

## docs/
Source documents the design follows: the Sales Booking Flow Chart (25 Sep 2026), PMBSI's DES-1 design confirmation sheet and proposal,
and the lot lists extracted from the CAD files.
