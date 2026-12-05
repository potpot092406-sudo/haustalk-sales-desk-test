# The site's demo: a clean sample book for the launch

"Try the demo" on the log-in page now opens a fresh sample book built for
presentations. It is kept under its own browser key (`haustalk.launchdemo`),
so earlier test records in a browser never appear. The offline preview file
keeps its old sample data, which the tests use.

**Sign-ins** (pick a name and type the PIN):
- Broker: **Rafael Mendoza** (Mendoza Realty Group), PIN **1111**
- Sales Documentation: **Patricia Lim**, PIN **2222**
- Owner: **Antonio Herrera**, PIN **3333**
- Administration: **Carmela Reyes**, PIN **4444**
- Billing & Collection: **Joanna Cruz**, PIN **5555**
- Agent (under Rafael): **Bea Santiago**, PIN **6666** (in the site's demo, an agent with a
  User ID may also sign in from the list)

(The storage key is now `haustalk.launchdemo3`, so every browser opens the
version with six sign-ins.)

**Sample data.** All names are invented, contact details use example.com, and
the proof of payment and ID images are drawn and marked "SAMPLE".

Rafael's bookings, one in each phase:
- Jasmine Flores: RESERVED (fee waiting for Billing & Collection)
- Marco Santiago: RESERVED AND PAID (documents in progress, 2 of 10
  accepted)
- Teresa Dizon: documents accepted, partly verified (in Patricia's
  Pending verification)
- Leo Pascual: RESERVED AND VERIFIED (Contract ready button)
- Nina Garcia: CONTRACT SIGNING (signing date set)
- Ben Villareal: SOLD

His team and the wider list:
- Rafael's agents: **Bea Santiago** (HTA-0001, booked Kevin Ramos) and
  **Carlo Ocampo** (HTA-0002, temporary password).
- Other brokers: Lorna Bautista (renewal due in 10 days, documents coming in),
  Victor Aquino (a booking the office reserved for him: Liza Manalo), and
  Elena Gonzales.
- Broker applications: Miguel Torres (2 items to accept), Sofia Navarro
  (corporation; items to accept and to verify), and Daniel Cruz (new).

**Dates.** The data was recorded on 2 Dec 2026, and every date moves forward
to the day the demo is opened. Deadlines and "days waiting" always look the
same, and nothing is auto-cancelled.

**Start over.** The sign-in box has a link, **Start over with fresh sample
data**, that clears what was done in the demo on that browser and reopens it
fresh. Use it between rehearsals.

Code: `src/42-launchdemo.js` (data plus `launchSeed()`). `startDemo()` uses
it for the site's demo. The demo sign-in list shows only people with a PIN.
