# Setting up the TEST copy (separate GitHub, Vercel and Supabase)

This folder is a complete copy of the HAUSTALK Sales Desk: every source file, the built site, and all
the database setup. It has **no link to the live desk**. It contains no live data, no personal data
and no broker list. The test database starts empty, with only the four office logins.

Do the steps in this order: Supabase, then GitHub, then the config, then Vercel.

## 1. Supabase (new project)

1. Create a new project (any name, e.g. `haustalk-test`; region Singapore).
2. **SQL Editor → New query:**
   - Open `docs/ALL-IN-ONE-new-project-setup.sql`, copy everything, and paste it in.
   - Go to the **very last line** and replace `PUT-THE-DEFAULT-PASSWORD-HERE` with a password
     for the office logins (8–72 characters).
   - Press **Run**. The last result should say `OFFICE LOGINS READY …`.
   - It creates the table, every function, the private file bucket `broker-docs`, and the four
     logins: `owner@haustalk.inc`, `admin@haustalk.inc`, `docs@haustalk.inc` and
     `billing@haustalk.inc`. The office accounts' e-mails only need to be typed to log in; they
     don't need real mailboxes.
   - It is safe to run again.
3. **Authentication → Sign In / Providers:** turn **off** "Allow new users to sign up". The desk
   creates its own logins.
4. **Project Settings → API** (or the **Connect** button): copy the **Project URL** and the
   **publishable / anon public** key. You'll need them in step 3.
   - Never use the `service_role` / secret key.

The individual SQL files are also in `docs/`, in the same order. You only need them if you'd rather
run them one by one.

## 2. GitHub (new repository)

- Create a new repository, e.g. `haustalk-sales-desk-test`.
- Upload **everything in this folder**: `src/`, `docs/`, `web/`, `dist/`, `build.py`, `README.md`
  and the rest.
- Use the same GitHub account that will own the Vercel project. Vercel Hobby blocks deploys of
  commits made by other people's accounts.

## 3. Point the copy at the test database

In the new repository, open **`web/supabase-config.js`**, click the pencil (edit), and fill in the two
values from step 1.4:

```js
window.HT_SUPABASE={url:"https://xxxxxxxx.supabase.co",key:"sb_publishable_…"};
```

Commit. This is the only file you change. `web/index.html` reads it when the page opens, so nothing
needs rebuilding.

Until this is filled in, the site shows:
*"This copy of the desk is not connected to a database yet."*

## 4. Vercel (new project)

1. **Add New → Project →** import the new GitHub repository.
2. **Root Directory:** `web`. **Framework preset:** Other. No build command, no output directory.
3. Deploy. Every push to `main` deploys again.
4. **Settings → Deployment Protection:** set it to Standard Protection or Disabled, so testers can
   open the site without a Vercel login.

## 5. First use

1. Open the new site and sign in as `owner@haustalk.inc` with the default password. Change it when
   asked. The other three office logins work the same way.
2. **Setup → Properties:** add **Molavera** and **Granary**. Their units load from the site plans
   that ship with the desk, with the price list.
3. **Test brokers:**
   - On the log-in page, use **Apply as a broker** to create one.
   - As Sales Documentation, check the uploaded documents.
   - As Owner or Admin, **Approve** it. It gets a User ID; then **Set up broker login**.
4. **Agents:** a broker adds them under **My Agents**.

"Try the demo" on the log-in page still works too. It uses sample data in the browser only.

## Keeping the copy up to date

- When the live desk gets new files, upload the same `src/`, `dist/` and `docs/` files here.
- For `web/index.html`, use a **separate-config build**: `python3 build.py --web --sepconfig`.
  - The live site's `web/index.html` has the live database built in, so **don't** copy it here.
  - Ask Claude for a "test copy build" if you can't run `build.py` yourself.
- Never copy this repository's `web/supabase-config.js` to the live repository, or the other way
  round.
- New SQL files should be run in **both** Supabase projects.
