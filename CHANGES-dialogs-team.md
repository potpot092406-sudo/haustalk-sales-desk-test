# In-app confirmations; brokers see their agents' bookings

- Every browser pop-up ("haustalk-sales-desk.vercel.app says …") is replaced by the desk's own dialog (`ask()` in
  47-modal-core.js): Dismiss / Approve an application, Renew anyway, Delete user, Reset login, Give a new temporary
  password, Add a property from its site plan, Reset sample data. It sits above the open dialog and leaves it as it is;
  Esc or a tap outside = Cancel. Delete / Dismiss / Reset have a red button and Cancel is focused, so a stray Enter does nothing.
- A broker's My Bookings, Reports and the unit pop-up now include the bookings made by their agents (chip "Agent · name",
  "Booked by your agent …", "Agent's commission"). The broker can open the booking file and see the buyer.
  The agent who booked still does the uploads and submissions; reminders and commissions stay with the person who booked.
- Fixed: a background error after reserving a unit and signing out.
- Unit pop-up (Available Units / Inventory): shows Lot size, Total house & lot price (or Total price for a lot-only unit)
  and the Reservation fee — the same three tiles on an open unit and on a reserved one.
