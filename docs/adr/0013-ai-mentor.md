# ADR 0013: AI mentor on free model tiers

Status: accepted (2026-12-07)

## Context

Stage F4 of `docs/PLAN.md`. The mentor panel in every practice problem has run a scripted hint
ladder since the start (`src/js/mentor/mentor.js`): it walks the problem's hints and reacts to the
first failing visible case, but it cannot read the user's code. A mentor that looks at the code
and asks the right question is the one feature most free practice sites do not have.

Constraints:
- **$0** (PLAN principle 1). F4 waited on a budget decision; the owner chose $0 on free tiers
  (2026-12-07).
- **No secrets in the client** (invariant 10): the model key lives on a server.
- **The exam room is English** (docs/I18N.md): the mentor lives in the problem screen.
- **Hidden tests never reach the page** (invariant 3), so they cannot reach a prompt either.

Free model APIs checked on 2026-12-07:

| Provider | Free allowance | Notes |
|---|---|---|
| Cloudflare Workers AI | 10,000 Neurons a day | On the Workers Free plan it stops at the allowance and cannot bill. Has gpt-oss-120b. |
| Groq | 1,000 requests and 200,000 tokens a day per model (gpt-oss-120b) | No card needed. |
| Google Gemini API | Flash models, limits shown only in AI Studio | Free-tier prompts may be used to improve Google's products: users' code would be training data. |
| OpenRouter free models | 50 requests a day | Too few. |
| GitHub Models | none | Retired on 2026-07-30. |

## Decision

1. **A Supabase Edge Function, `mentor`** (`deploy/supabase/functions/mentor`), like `feedback`
   and `daily-quiz`: the logic in `core.js` (unit-tested in Node), Deno wiring in `index.ts`.
2. **Two providers, tried in order: Workers AI, then Groq**, both running gpt-oss-120b with low
   reasoning effort. Either one alone works; a provider that fails or returns nothing passes the
   question to the next. Gemini's free tier is left out because of its training terms.
3. **Signed-in users only, 15 replies per user per UTC day** (owner's decision), and 250 a day for
   everyone together, below what the two free tiers serve (about 200,000 Groq tokens is some 60
   replies; Workers AI adds more). A reply counts only once it is answered, so an outage costs the
   user nothing.
4. **The server owns the prompt.** The page sends the problem's title and statement as text, the
   language, the code, the first failing visible case, the run's counts and up to 6 earlier turns,
   each cut to a fixed length. A `system` field from the page is ignored: otherwise the mentor
   would be a free general chatbot.
5. **A guard after the model**: a code block longer than one line is replaced by a note, and the
   reply is cut to 1,200 characters. The prompt asks for no code already; models do not always
   listen.
6. **Nothing the user wrote is stored.** `mentor_usage` keeps one row per answered reply (user,
   time, provider), service role only, which is all the caps need.
7. **The ladder stays.** `MentorRouter` in `mentor.js` sends a signed-in user's question to the AI
   mentor and falls back to the ladder when signed out, at the daily limit or on an outage, with a
   one-time note in the panel. A site without accounts shows only the ladder, as before.
8. **English**, like the rest of the exam room (amendment 3: replies now follow the user's language). Timed sessions keep the mentor off.

## Consequences

- The panel answers in a few seconds with a question about the user's actual code; the tag shows
  how many AI replies are left today.
- Owner steps: a Cloudflare API token with Workers AI permission and a Groq key as Supabase
  secrets, one migration, one function deploy (`docs/DEPLOY_AUTH.md` section 11). Until then the
  panel works as before.
- Free tiers change without notice (GitHub Models was retired in 2026). A provider is one entry in
  `createProviders`, so swapping or adding one is a small change; the ladder covers the gap.
- If the account behind Workers AI moves to Workers Paid, usage past the free allowance is billed
  ($0.011 per 1,000 Neurons). The global cap keeps that small, but the Free plan is the guarantee.
- The model can still lead a user to the answer in small steps, and open models miss subtle bugs
  more often than the largest ones. Acceptable for hints; the ladder and the reveal dialog are
  unchanged.
- The privacy policy names both providers: code and question are sent to them to answer, and are
  not stored by the site.

## Amendment (2026-12-08)

The first live replies, on Widest Palindrome, were questions that named the whole approach
("expand around each centre ... in O(n^2)") before the user had tried anything. A question is not a
hint when it carries the answer. The prompt now starts from the user's attempt, never names the
technique, data structure or target complexity before the user does, and keeps replies under 60
words. The guard after the model is unchanged: it catches code, not ideas, so the prompt carries
this rule.

The guard also drops Markdown marks (fences, inline backticks, bold) and keeps their text, since the
panel shows plain text and the first replies showed raw backticks.

## Amendment 2 (2026-12-08): abuse hardening

A red team on the mentor (local mocks only; no live service was touched) found that the caps held
for one request at a time but not under load, and that the page could still steer the model:

- **The quota was check-then-act.** The function counted today's rows, asked the model (seconds),
  then inserted a row. 400 parallel requests from one account got 400 replies, and one user could
  spend the global allowance and lock everyone else out.
- **Some model calls were free.** A reply the guard emptied (a question that asks for nothing but
  code) passed the question to the next provider and was never counted: 100 requests ran 200 model
  calls and spent no quota.
- **The cap counted replies, not size.** The longest request was about 13 times a normal one.
- **The page wrote part of the prompt.** The title and statement were free text, and earlier
  "mentor" turns came from the page as assistant messages, so a client could invent a conversation
  in which the mentor already hands out code.
- **The guard missed most ways to write code** (`~~~`, unclosed fences, indented or numbered
  lines, `<pre>`, lookalike backticks, base64): 21 of 27 leaking replies passed.
- Smaller: the Enter key sent while a reply was pending; a deeply nested test value overflowed the
  stack; lone surrogates and the model's control tokens (`<|start|>`) passed the cleaner; the
  `Bearer` prefix was optional; the privacy policy said unsent drafts never leave the browser.

Decision:

1. **Reserve, then ask, then settle.** `mentor_reserve` (SQL, service role only) takes one reply and
   the request's estimated tokens in one `INSERT ... ON CONFLICT DO UPDATE ... WHERE` per counter:
   the user's row first, then everyone's, giving the user's back if everyone's is full. Parallel
   calls queue on the row lock, so they cannot pass a cap (checked with 30 parallel calls in
   `scripts/db/check-schema.sh`). `mentor_settle` replaces the estimate with the tokens the
   provider reports and writes the usage row; it gives the reply back only when no provider can
   have run the model (no connection, 429, 5xx). An empty reply and a timeout count.
2. **Token budgets** beside the reply caps: 60,000 a user and 300,000 for everyone per UTC day,
   estimated as UTF-8 bytes / 3 plus the 1,200-token reply limit. One request may send at most
   6,000 estimated tokens and a 32 KB body; larger is 413 before anything is reserved.
3. **The server owns the problem.** `problems.js` in the function (generated from the repository
   by `scripts/content/build-mentor-problems.mjs`, checked fresh by the unit tests) gives the title
   and statement by id; an unknown id is refused. The page still sends them, for a function
   deployed before this change.
4. **Signed history.** Each reply carries an HMAC-SHA256 signature (`MENTOR_TURN_SECRET`) over the
   user, the problem and the text. A mentor turn without a valid signature is dropped, so the
   model sees only replies it really gave this user on this problem. No secret: no mentor turns.
5. **A wider guard**: fences of any kind and length (closed or not, lookalike backticks), runs of
   two or more code-like lines in any dress (indented, numbered, quoted, tabled, in HTML), one line
   holding a whole program, base64 runs and JSON-escaped programs. Unit-tested on the 27 red-team
   leaks and on ordinary Socratic replies, which pass unchanged.
6. **An off switch and bans.** `mentor_settings.enabled = false` stops every AI reply; a user
   banned in Supabase Auth is refused even with a session that is still valid.
7. **Owner settings**: Email and Anonymous sign-ins off (OAuth only), Groq Zero Data Retention on,
   the Cloudflare account on the Free plan. The privacy policy now says the open code is sent when
   the user asks the mentor, where the providers run, and that accounts are for ages 13 and over.

Left out as more than the risk needs: a moderation model (it would spend the same free quota), a
CAPTCHA on each question, per-IP limits (accounts are the unit here), and comparing replies with
the reference solution. Accepted limits: a patient user can still pull a solution one line at a
time, or get the approach named after naming it first; the ladder and the reveal dialog already
offer the answer to anyone who wants it.

## Amendment 3 (2026-12-08): the reply follows the user's language

Decision 8 kept the mentor in English like the rest of the exam room. The first live Hebrew
question got an English reply, and a Socratic hint is only worth anything if it is read without
translating it first. The mentor now answers in the language of the user's latest message, Hebrew
or English, English when unsure, with code names and technical terms as written. The panel's own
copy (labels, notes, the ladder's hints) stays English, and the problem, code and verdicts stay as
they are, so the exam room still reads like the real interview; only the conversation follows the
user. Messages and the input take their direction from their text (`dir="auto"`), and code names
inside a Hebrew message are isolated left to right (`data/bidi.js`, as in the guides and quizzes), so
`next()` does not show as `()next`.

The reply guard needed no change: it looks for code, and code is code whatever language its
comments or the prose around it are in (unit tests with Hebrew hints and Hebrew-commented code).
The token estimate already bounds Hebrew (2 bytes a letter). Accepted: a Hebrew reply costs more
tokens than the same reply in English, well inside the daily budget at under 60 words.
