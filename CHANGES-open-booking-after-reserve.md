# Fix: empty panel after reserving a unit (hosted desk)

- After "Reserve unit", the desk opens the new booking file. On the hosted desk the new record reaches the page a
  moment after the save, so the file opened before it was there and an empty panel covered the right half of the screen.
  `openSale()` (46-booking-file.js) now waits up to 3 seconds for the booking to arrive, then opens it.
