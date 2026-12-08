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
8. **English**, like the rest of the exam room. Timed sessions keep the mentor off.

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
