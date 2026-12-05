# Commissions hidden from brokers and agents (for now)

- Broker and agent screens no longer show commission amounts. My Bookings shows "Commission — Not yet available";
  the "— commission earned" chip text, the Commission card in the booking file, the commission line in the Reserve a unit
  summary, and the commission tiles / column in the broker reports are hidden. The office still sees everything.
- One switch brings them back: `BROKER_COMMISSIONS` in 40-constants.js (set to true).
