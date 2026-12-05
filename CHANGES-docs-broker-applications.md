# Sales Documentation: a "Broker applications" page of their own

Before this change, Sales Documentation could reach broker applications only
through a small button at the top of the Documents page. The button appeared
only when something was pending, so it was easy to miss.

- **Sidebar:** Sales Documentation now has **Broker applications**. Its count
  is the number of applicants and renewing brokers with an item that
  Administration accepted and that is still waiting for the Verified tick.
- **The page:** two tiles (applications to verify, renewals to verify), the
  applications list (Pending / Approved / Dismissed, each row marked
  "N to verify"), and a Broker renewals list. Clicking a row opens the same
  checklist as before. The page has no broker list, rates or commissions.
- **Dashboard:** a "Broker applications & renewals" tile that leads to the
  page.
- **Signing out** now closes any dialog that is open, so the next person
  never sees the last person's dialog.
- My Agents (broker) subtitle no longer mentions commission.

Test: `e2e/docsapps.js`.
