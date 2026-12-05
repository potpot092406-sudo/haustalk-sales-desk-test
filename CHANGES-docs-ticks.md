# Sales Documentation can tick Submitted, Accepted and Verified (brokers)

On broker applications and broker renewals, Sales Documentation can now tick
**Submitted** and **Accepted** as well as **Verified**. Administration and
the Owner can still tick Submitted and Accepted. Verified still needs Accepted
first, and it remains Sales Documentation's step. The helper texts say
"Administration or Sales Documentation", and the PRC check on a renewal follows
the same rule (`can.brokerRecv()`).

No database change is needed: `broker_app_req` already lets any office staff
tick any step.

Booking documents (buyers' requirements) are unchanged: Administration accepts,
Sales Documentation verifies.

Test: `e2e/docs_ticks.js`.

# Sales Documentation sees the agents on record

Sales Documentation's sidebar entry is now **Brokers & Agents**, with two
tabs:

- **Applications & renewals:** the page as before.
- **Agents:** a read-only list of every agent. It shows their User ID, the
  broker they work under (with the broker's User ID and realty), contact,
  account and log-in state, and active and verified bookings. It is
  searchable (agent, broker, User ID or mobile) and paged, with no rates or
  commissions.

Test: `e2e/docs_agents.js`.

# Sales Documentation: Accredited brokers tab

A third tab, **Accredited brokers**, is now on Sales Documentation's
Brokers & Agents page. It is a read-only list of brokers showing User ID,
realty, contact, account status, login state, the renewal chip (which opens
the checklist so they can tick), valid-until or ended date, the number of
agents, and active and verified bookings. It is searchable and paged, with no
rates or commissions.

# Sales Documentation: "To do — broker documents" on the dashboard

When Sales Documentation logs in, the dashboard shows what is still waiting
on broker applications and renewals:

- **Submitted, to accept:** items ticked Submitted but not yet Accepted.
- **Accepted, to verify:** items ticked Accepted but not yet Verified.

Each row shows one applicant or renewing broker, the number of items, the
date since, and how many days it has waited. Rows are sorted oldest first.
The waiting chip is red after the "verify days" rule. Clicking a row opens the
checklist. An item stays on the list until it is done. The sidebar count on
Brokers & Agents is the number of rows in both lists. This works inside the
desk only and does not send email or SMS.

Test: `e2e/todo_test.js`.

# Booking file: contract step buttons

In the booking file, the two Sales Documentation steps ("Contract prepared"
and "Signed contract received") now put the **status on top** and a larger,
clearer **step button** under it. The button has a check icon, the action in
bold ("Contract ready" / "Signed contract received"), a line saying where the
booking goes next ("Moves the booking to CONTRACT SIGNING →" / "… SOLD →"),
a raised look, and hover and press feedback. On a phone the button is full
width. What the buttons do is unchanged.
