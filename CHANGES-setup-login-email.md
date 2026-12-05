# Set up broker login: email is now required

On "Set up broker login" (first login), "Your email" is no longer optional.
A blank or badly typed email is refused with a message beside the field, and
the password isn't saved until a valid email is entered.

Only the app checks this. The database function `broker_activate` still
accepts an empty email (docs/supabase-broker-logins.sql), so a broker using an
older open copy of the page could skip it until that function is updated too.

Test: `e2e/flemail.js`.

# My Agents: no commission rate shown to brokers

With broker commissions hidden (`BROKER_COMMISSIONS=false`), the broker's
My Agents table no longer has a Rate column. The Add agent dialog also drops
the line "The agent's commission is set by HausTalk". The office's
Brokers & Agents → Agents tab still shows the rate.
