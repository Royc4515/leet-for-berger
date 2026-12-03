# PrepIL review (2026-12-02)

A look at [prep-il.com](https://prep-il.com), an Israeli interview-prep site in Hebrew, against this site. Read from the
sitemap (516 URLs) and one page of every content kind, fetched as text. Their editor was not run: the
session's network blocks the host, so anything about running code comes from the pages' own text. The
action plan built on this review is [`../GAP_PLAN.md`](../GAP_PLAN.md).

## What they ship

Hebrew first, English at `/en`, free, no sign-up. Four tracks by role:

| Track | Content |
|---|---|
| Frontend | 20 theory answers, 10 JavaScript challenges, 10 UI challenges, 9 system design write-ups, 75 DSA problems (the Blind 75) with 18 topic guides |
| Backend | 20 theory answers, 10 SQL challenges (PostgreSQL), 8 API / object design write-ups, 8 system design write-ups |
| AI Engineer | 20 theory answers, 3 LLM coding challenges (Python) |
| DevOps | 20 theory answers |
| Site | 6 guides (a roadmap per role, how to prepare, HR questions), an accessibility statement |

About 215 items. Announced, not shipped: company pages and mock interviews. Analytics and session
recordings behind a cookie banner.

## What each kind looks like

- **DSA problem** (`/app/frontend/dsa/two-sum`): Monaco, JavaScript, TypeScript or Python, Run and Submit,
  `solution.js` and `tests.json` tabs, Tests and Console panes. Description tab: the statement in Hebrew,
  "understanding the problem", examples, constraints, hints opened one at a time. Solution tab: the idea in
  one sentence, the naive approach and why it is slow, the key insight, a step-by-step trace as a table,
  complexity, common mistakes, "going deeper", and the commented solution in all three languages. A link
  above the statement: "this exercise uses Arrays & Hashing, read the beginner guide".
- **Topic guide** (`/dsa/learn/arrays-hashing`, 18 of them): a one-minute Big O primer, the data structure
  explained with an analogy, the four patterns with code in JavaScript and Python, how to recognise the
  category, common mistakes, and the topic's problems easy to hard.
- **JavaScript challenge**: implement `debounce`, `throttle`, `memoize`, `curry`, `Promise.all`,
  `deepEqual`, `deepClone`, `EventEmitter`, `flatten`, Lodash `get`.
- **UI challenge** (accordion, modal, data table, infinite scroll, autocomplete, ...): plain HTML, CSS and
  JavaScript in a Sandpack (CodeSandbox) editor with a live preview. The accordion page says it has no
  automated tests yet: compare with the solution by hand.
- **SQL challenge**: PostgreSQL, `query.sql` and `data.sql`, schema, approach, a window-function variant,
  follow-ups.
- **LLM challenge**: Python against a deterministic fake `client.embed` / `client.chat`, editable scenarios
  in `tests.json`, hidden scenarios on Submit, and a Trace tab listing every call the code made.
- **Theory answer and system design**: "in short" first (what you say in the interview), then key points,
  diagrams, code, follow-up questions and "what interviewers look for".
- **Accessibility**: a statement under the Israeli standard 5568 (WCAG 2.1 AA), an accessibility menu (text
  size, high contrast, underlined links, readable font, spacing, stop motion), known limits named (Monaco,
  Sandpack, KaTeX), a named contact.

## Against this site

| | PrepIL | This site |
|---|---|---|
| Algorithm problems | 75 | 225 shipped (51 of the Blind 75 directly) |
| Languages that run | JavaScript, TypeScript, Python, PostgreSQL | 8 languages and SQLite |
| Judging | Run and Submit with tests | 15 cases (5 visible, 10 hidden), time limit, growth feedback |
| Explanation per problem | Long walkthrough (naive, insight, trace, mistakes, follow-ups) | `explanationHtml` on 223 of 225: Idea, Why it works, Complexity, Pitfall; hint ladder in the Mentor |
| Learning by topic | 18 guides that teach a topic from zero | Map, essential path, ladders; no prose that teaches a topic |
| Language of content | Hebrew, terms in English | Browse pages in both; problems stay English by the owner's decision (`docs/I18N.md`) |
| JavaScript / UI / system design | Yes | Quiz questions only |
| Companies | Logos, data "coming soon" | Company practice with Israel hiring order, careers links |
| Practice modes | None yet | Interview, battle, mock OA, daily, quiz, daily quiz |
| Accounts | None | Sign-in, sync, GitHub sync, push reminders |
| Discoverability | A URL per item, server-rendered titles and descriptions, a sitemap | Hash routes; static preview pages under `s/` for shared links; no sitemap or robots.txt |
| Accessibility statement | Yes, with a menu | Rules in `docs/DESIGN.md`, enforced by tests; no public statement |

## What is worth learning from

1. Teaching a topic, not only a problem: the guides, and the link from a problem to its guide.
2. The walkthrough shape: naive first, a trace table, mistakes, follow-ups, what interviewers look for.
3. Content found by search: one indexable page per item.
4. A public accessibility statement.
5. Interview-shaped JavaScript challenges, judged with a fake clock.
6. The LLM challenge harness: a deterministic fake client and a trace of calls (only if an AI track is ever in scope).

## What not to copy

- Session recordings: this site counts visits without cookies and says so in `privacy.html`.
- A third-party sandbox (Sandpack) as the runner for a core feature.
- UI challenges without automated checks presented as challenges.
