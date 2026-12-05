# Agent logins — 28 Nov 2026

A broker adds an agent in My Agents. The agent gets a User ID automatically (HTA-0001, HTA-0002 …, not editable) and a TEMPORARY
password that the broker types (no 4-digit PIN). At the agent's first log-in the desk makes them choose their own password before
anything opens. Forgotten password: the agent's broker gives a new temporary password (My Agents → the agent → Reset password).

- Add an agent: full name, mobile, email, temporary password (twice) — all required. After saving, "Agent added" shows the User ID
  to hand over. Up to 5 agents per broker; a broker whose account has ended cannot add agents.
- An agent added earlier with a PIN shows "No User ID yet": Edit gives them a User ID (the PIN is removed).
- Log-in page: "Brokers and agents: log in with your User ID". A wrong agent password says to ask their broker.
- Office: Setup → Users shows the agent's User ID and whether the password is still temporary. Deleting an agent also removes
  their login. The agent's commission stays the broker's rate until the office changes it.
- Database: docs/supabase-agent-logins.sql — agent_create, agent_reset_password (the broker), agent_remove (office),
  ht_caller_broker. Included in the setup file version 6.

# Names as Last · First · Middle · Suffix — 28 Nov 2026
- Add an agent, Add person / Edit (Setup → Users, Brokers), My details, Apply as a broker, Reserve a unit (principal borrower) and
  Buyer details ask for Last name, First name (required), Middle name and Suffix (optional) instead of one "Full name".
- Lists still show "First M. Last Suffix" (e.g. "Jose M. Dela Cruz Jr."). The parts are stored as lastName, firstName, middleName,
  suffix — the Purchase Application Form uses them directly.
- Older records with only a full name are split to fill the boxes; saving without changing the boxes keeps the name exactly as it was.
- The separate Suffix box in the accreditation details is gone (it comes from the name boxes).

# Agents have no renewal of their own — 28 Nov 2026
- An agent's account runs with their broker's: the "valid until" date, the Expired chip and the lock all follow the broker.
- No renewal checklist, renewal chip, renewal notice or "Account valid until" box for agents (the agent dialog says so).
