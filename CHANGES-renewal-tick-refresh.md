# Fix: renewal checklist ticks did not show right away (hosted desk)

- Ticking Submitted / Accepted / Verified or "Still valid — not needed" in a broker's renewal checklist saved the
  record, but the dialog was redrawn before the saved record reached the page, so the box looked unticked.
  The change handler now waits (up to 2.5 s, `settle()` in 50-forms-actions-events.js) for the new value, then redraws.
