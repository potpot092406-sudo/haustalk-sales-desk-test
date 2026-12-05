# Approved status page: "Set up broker login" button

- Check status, approved application: new main button **Set up broker login →** opens the
  Set up broker login page (find name → User ID → choose password). "Back to sign in" stays, as an outlined button.
  Pending applications are unchanged (only "Back to sign in").
- Approved step text: "Tap “Set up broker login” below to see your User ID and choose your password."
- Wording made the same everywhere: "Set up my broker login" → "Set up broker login"
  (forgot-password note, broker record login notes, reset-login confirm and toast).
- The User ID is still not shown on the status page (that page only needs a mobile number).

# Demo: agents and User ID brokers can sign in

- "Try the demo" now shows the same ways in as the real log-in page: Apply as a broker, Set up broker login,
  "Sign in with your User ID" and Check your status. Before, the demo showed only the name + PIN list, so an agent
  added in the demo (HTA-…) or a newly approved broker (HTB-…) had no way to sign in.
- Everything done there stays in the demo's sample data in this browser (no database calls), and a demo User ID is
  not remembered on the real log-in page.
- The demo hint box now says agents and User ID brokers use "Sign in with your User ID".
