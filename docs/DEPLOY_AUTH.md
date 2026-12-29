# Accounts: owner setup

Sign-in with Google and GitHub, and progress synced across devices (ADR 0006). About 20 minutes,
$0. Until step 5 is done the site shows no sign-in button and works as before.

You paste OAuth **client secrets** only into the Supabase dashboard, never into the repository or
a chat. The Supabase **project URL** and **anon (publishable) key** are public by design.

## 1. Create the Supabase project

1. https://supabase.com/dashboard/new : sign in (GitHub works), **New project**, Free plan, region
   close to you (for Israel: Frankfurt, `eu-central-1`). Save the database password in a password
   manager; the site never needs it.
2. When it is ready, note the **project ref** (the `abcdefgh` in `https://abcdefgh.supabase.co`).

## 2. Create the tables

**SQL Editor** (left bar) > **New query**, paste the whole of `db/schema.sql` from the repository,
**Run**. It creates the content tables (filled later by the sync job) and `user_state` with its
policy.

## 3. Allowed addresses

**Authentication > URL Configuration**:

- **Site URL**: `https://royc4515.github.io/leet-for-berger/`
- **Redirect URLs**: add `https://royc4515.github.io/leet-for-berger/` and `http://localhost:5173/`

## 4. Sign-in providers

The callback address for both providers is `https://<project-ref>.supabase.co/auth/v1/callback`.

**Google**

1. https://console.cloud.google.com/projectcreate : create a project (any name).
2. https://console.cloud.google.com/auth/branding : fill the consent screen (app name, your email,
   **Privacy policy link** `https://royc4515.github.io/leet-for-berger/privacy.html`, which Google
   requires before publishing), audience **External**, then **Publish app** so anyone can sign in.
3. https://console.cloud.google.com/auth/clients : **Create client**, type **Web application**,
   **Authorized redirect URIs**: the callback address above. Copy the client ID and secret.
4. Supabase: **Authentication > Sign In / Providers > Google**: enable, paste both, save.

**GitHub**

1. https://github.com/settings/applications/new : name `Leet-For-Berger`, homepage
   `https://royc4515.github.io/leet-for-berger/`, **Authorization callback URL**: the callback
   address above. Register, then **Generate a new client secret**.
2. Supabase: **Authentication > Sign In / Providers > GitHub**: enable, paste the client ID and
   secret, save.

## 5. Point the site at the project

**Project Settings > API Keys**: copy the project URL and the **anon** (or **publishable**) key.
Put them in `src/js/config.js`:

```js
export const AUTH = {
  supabaseUrl: 'https://<project-ref>.supabase.co',
  supabaseAnonKey: '<anon or publishable key>',
};
```

(Or send both to Claude in the chat, they are public; never the database password, the
`service_role` key or a client secret.) Merge, and the site shows **Sign in**.

## 6. Verify

1. Open the site, **Sign in > Continue with Google**, consent, and you are back on the site with
   your name in the header.
2. Solve a problem; the header shows **Progress synced**.
3. **Table Editor > user_state** in Supabase has one row, yours.
4. Sign in on another browser: the solve is there.

## 7. Daily quiz leaderboard

The daily quiz board and the synced quiz streak need one table and one Edge Function. About five
minutes, after the steps above.

1. **SQL Editor > New query**: paste `deploy/supabase/migrations/20261124_quiz_daily_results.sql`
   and **Run**. It creates `quiz_daily_results` with row level security (players read only their
   own rows; only the function writes).
2. Deploy the function from `deploy/supabase`, with JWT verification off so signed-out visitors
   can read the board (the function checks the session itself before it records a play):

   ```
   npx supabase login
   npx supabase functions deploy daily-quiz --use-api --no-verify-jwt --project-ref <your project ref>
   ```

   It reads the `SITE_URL` secret (already set for GitHub sync; otherwise add it under
   **Edge Functions > Secrets** as `https://royc4515.github.io/leet-for-berger/`).
3. Verify: open the site signed in, play today's daily quiz, and the board under the result shows
   your name. **Table Editor > quiz_daily_results** has your row. Play it again: the board says
   only the first play counts, and the table still has one row.
4. **Nicknames**: run `deploy/supabase/migrations/20261124_profiles_display_name_len.sql` too. It
   bounds `profiles.display_name` to 2 to 24 characters, the nickname a player can set under the
   board (**Change name**). With no nickname the board shows the name from Google or GitHub.

After any change to the question bank, `node scripts/content/build-quiz.mjs` rebuilds
`deploy/supabase/functions/daily-quiz/bank.js`; deploy the function again so the server's
answers match the site. New questions join the daily quiz two days after that build
(`content/quiz/daily-pool.json`), so the function only has to be deployed before then; a change
to an existing question's answer must be deployed with the site. A change to how the daily quiz picks its questions (`dailyQuizIds`, with a start day such
as `DAILY_NO_REPEAT_SINCE`) must be deployed before that start day, or the server scores a
different set of questions than the site shows.

## 8. Web Push reminders

Pushes at the user's send hours (ADR 0011) need four tables, an hourly job and one Edge Function.
No secret is typed in by hand: the function makes its VAPID key pair on first use and keeps it in a
table only the service role reads, and the migration makes the job's secret inside Vault. About
five minutes, after the steps above.

1. **SQL Editor**: store the job's address in Vault (once per project; it is not a secret):

   ```
   select vault.create_secret('https://<your project ref>.supabase.co/functions/v1/push/run', 'push_run_url');
   ```

   Then paste `deploy/supabase/migrations/20261125_push.sql` and **Run**: the tables with row level
   security (`push_keys` has no policy at all), the job's secret in Vault with `push_cron_secret()`
   to read it (service role only), and the `push-run` job at minute 0 of every hour (pg_cron, pg_net).
2. Deploy the function, with JWT verification off (the hourly job sends its own secret; the other
   routes check the session). It reads `SITE_URL`, already set for the other functions:

   ```
   npx supabase functions deploy push --use-api --no-verify-jwt --project-ref <your project ref>
   ```

3. Verify: `https://<ref>.supabase.co/functions/v1/push/key` answers `{"publicKey":"B..."}` (the
   first call makes the key pair; **Table Editor > push_keys** then has one row, and the key stays
   the same on every later call). `POST .../push/run` without the secret answers `401`. After the
   next full hour, **Integrations > Cron > push-run** shows a successful run, and
   `select status_code, content from net._http_response order by created desc limit 1;` shows
   `200` and `{"checked":0,"sent":0,"dropped":0}` until someone turns reminders on.
4. **Reminder language (Hebrew stage 4)**: run `deploy/supabase/migrations/20261126_push_lang.sql`
   in the **SQL Editor** first (adds `push_settings.lang`, defaulting existing rows to `'en'`),
   then redeploy the function from `deploy/supabase`:

   ```
   npx supabase functions deploy push --use-api --no-verify-jwt --project-ref <your project ref>
   ```

   Verify: open `#/me` in Hebrew while signed in with notifications on; **Table Editor >
   push_settings** now shows `lang = 'he'` for your row, and **לשלוח בדיקה** delivers the Hebrew
   test notification ("בדיקת קשר: שומעים חזק וברור").

Never delete the `push_keys` row: a new key pair cuts off every device subscribed with the old one.

After a change to the reminder rules (`src/js/data/notifications.js`, `push-plan.js`, `daily.js`,
`state/progress.js`) or to a problem title, `node scripts/content/build-push.mjs` rebuilds
`deploy/supabase/functions/push/lib/`; deploy the function again so the phone and the bell agree
(`tests/push-server.test.js` fails until the copies match).

## 9. Feedback

The footer's **Send feedback** link (on every browse page) needs one table and one Edge Function.
About three minutes, after the steps above. Feedback needs a signed-in account: a visitor who
clicks it gets the sign-in dialog, and back from Google or GitHub the form opens by itself. Until
the function is deployed, sending fails with "Could not send" and nothing is lost but that message.

1. **SQL Editor**: paste `deploy/supabase/migrations/20261129_feedback.sql` and **Run**. It
   creates `feedback` with row level security and no policy at all: no user reads or writes it
   directly, only the service role (the function, and the weekly read below).
2. Deploy the function, with JWT verification off like the others (it checks the session itself
   and answers a signed-out caller with 401). It reads `SITE_URL`, already set:

   ```
   npx supabase functions deploy feedback --use-api --no-verify-jwt --project-ref <your project ref>
   ```

3. Verify: signed in, send a message from the footer. **Table Editor > feedback** has the row
   with your `user_id`. Send five more within the hour: the sixth is refused with "Too many
   messages".

Limits (`deploy/supabase/functions/feedback/core.js`): 5 messages per user per hour, 200 per hour
for everyone together, 3 to 2000 characters. The account is the spam guard, so Turnstile is not
needed here.

### The weekly read

A scheduled Claude session runs every Sunday morning: it reads what is new through the Supabase
connector, opens a GitHub issue with the summary (themes, bugs by severity, concrete
suggestions, labelled `feedback`), and marks the messages read. The same two queries by hand,
in the SQL Editor:

```
select id, created_at, kind, lang, route, message, contact
from feedback where read_at is null order by kind, created_at;
```

```
update feedback set read_at = now() where read_at is null and created_at <= '<the newest created_at you read>';
```

The second query names the last message read, so one that arrives between the two is kept for
next week. To delete a message on request (privacy.html, "Feedback"): `delete from feedback where id = <id>;`.

## 10. ops-stats (the owner's central dashboard)

The private ops-hub reads this site's numbers once a day and for the weekly email.

1. Apply `deploy/supabase/migrations/20261201_ops_stats.sql`, then `20261202_ops_stats_active.sql` and `20261203_ops_stats_retention.sql` (SQL editor or `supabase db push`). They create `public.ops_stats(date, date)`, executable by `service_role` only; each later one replaces it (the corrected active-user count; returning users and quiz streaks).
2. Make a token: `openssl rand -hex 32`. Set it as the function secret `OPS_STATS_TOKEN` (Dashboard > Edge Functions > Secrets), and the same value as `OPS_TOKEN_LEET` in the ops-hub Vercel project.
3. Deploy: `npx supabase functions deploy ops-stats --use-api --no-verify-jwt --project-ref jjfwrtsoyunlqtcfvpjn`.
4. Check: a request without the header answers 401; the hub's Leet for Berger page shows users and quiz numbers.


## 11. AI mentor

The mentor panel in each problem answers a signed-in user with an AI model (ADR 0013), at most 15
replies per user per day. It needs two migrations, one Edge Function, a signing secret and the keys
for two free model providers. About fifteen minutes. Until the function is deployed the panel works
as before: the prepared hint ladder, with no error.

1. **SQL Editor**: paste `deploy/supabase/migrations/20261207_mentor_usage.sql` and **Run**, then
   `deploy/supabase/migrations/20261208_mentor_quota.sql` and **Run**. They create `mentor_usage`
   (one row per answered reply: user, time, provider, tokens; no text), `mentor_quota` (replies and
   tokens per user per day, and for everyone), `mentor_settings` (the off switch) and the two
   functions the mentor calls, `mentor_reserve` and `mentor_settle`, which only the service role
   may run. All three tables have row level security and no policy: only the function reads them.
   Check it:

   ```
   select tablename, rowsecurity from pg_tables where tablename like 'mentor_%';      -- all true
   select count(*) from pg_policies where tablename like 'mentor_%';                   -- 0
   ```

2. **Authentication > Providers**: only Google and GitHub on. **Email** and **Anonymous sign-ins**
   off (the site never uses them, and each would let one person make many accounts, each with its
   own 15 replies).
3. **Cloudflare Workers AI** (first choice). In the Cloudflare dashboard:
   - Copy the **Account ID** (Workers & Pages, right column).
   - **My Profile > API Tokens > Create Token**, template **Workers AI**, scoped to this account.
     Copy the token.
   - Keep the account on the **Workers Free** plan: there Workers AI stops at its daily allowance
     instead of billing for more.
4. **Groq** (used when Workers AI fails or runs out). At console.groq.com, sign in, **API Keys >
   Create API Key**. No card is needed. In **Settings > Data Controls**, turn on **Zero Data
   Retention** if it is offered, so Groq keeps no copy of the code it is sent.
5. **Secrets** (Dashboard > Edge Functions > Secrets): `CF_ACCOUNT_ID`, `CF_AI_TOKEN`,
   `GROQ_API_KEY`, and `MENTOR_TURN_SECRET` (make one with `openssl rand -hex 32`). The last one
   signs each reply, so the page can send the mentor's earlier replies back as context and nobody
   can slip in a made-up "mentor" reply; without it the mentor still answers but forgets what it
   said before. Either provider alone also works. Optional: `MENTOR_CF_MODEL` (default
   `@cf/openai/gpt-oss-120b`) and `MENTOR_GROQ_MODEL` (default `openai/gpt-oss-120b`).
6. Deploy, with JWT verification off like the others (the function checks the session itself):

   ```
   npx supabase functions deploy mentor --use-api --no-verify-jwt --project-ref jjfwrtsoyunlqtcfvpjn
   ```

   Deploy the function before (or together with) the site change that needs it. The function
   takes each problem's text from its own copy, `deploy/supabase/functions/mentor/problems.js`
   (`node scripts/content/build-mentor-problems.mjs`): **redeploy it after adding problems**, or
   the mentor answers questions on a new problem with the prepared hints.
7. Verify: signed in, open a problem, open **Mentor** and ask "why does test 2 fail?". The tag
   reads "AI · 14 left today", **Table Editor > mentor_usage** has one row and `mentor_quota` has
   a row for you and one for `all`. Ask a second question: the reply should follow from the first.
   Signed out, the panel says to sign in and gives a prepared hint. **Edge Functions > mentor >
   Logs** shows a line when a provider fails and the next one answered.

Limits (`deploy/supabase/functions/mentor/core.js`): 15 replies and 60,000 tokens per user per UTC
day, 250 replies and 300,000 tokens for everyone together, a question of up to 1,000 characters,
code cut at 8,000, a request body of up to 32 KB. A reply is reserved before the model runs (so a
burst of parallel requests cannot pass the caps) and given back only when no model ran. Usage by
day:

```
select created_at::date as day, provider, count(*), sum(tokens) from mentor_usage group by 1, 2 order by 1 desc;
select * from mentor_quota where day = current_date order by tokens desc limit 10;   -- today's heaviest users
```

**Off switch.** To stop every AI reply at once (the panel falls back to the prepared hints):

```
update mentor_settings set enabled = false;   -- and true to turn it back on
```

**Blocking one account.** Dashboard > Authentication > Users > the user > **Ban user**. The mentor
refuses a banned account at once, even with a session that is still signed in.
