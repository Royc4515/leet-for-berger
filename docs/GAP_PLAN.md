# Gap plan: what PrepIL does that we don't (stage F10, proposal)

Proposed 2026-12-03. Owner: Roy. Status: waiting for the owner's decisions below; nothing is built yet.
The review behind it: [`research/PREPIL_REVIEW.md`](research/PREPIL_REVIEW.md).

## Where the gap is

PrepIL is smaller (75 algorithm problems, 3 languages, no accounts or practice modes) but it wins in
three places that matter for our audience:

1. **It teaches a topic.** A beginner guide per topic, linked from each problem. We have a map, a path
   and ladders that say *what* to practise, and nothing that teaches *how*.
2. **Its walkthroughs are written for someone stuck.** Naive approach first, a trace table, mistakes,
   follow-ups. Ours are correct and short (Idea, Why it works, Complexity, Pitfall).
3. **It can be found.** Every item is its own URL with a real title and description, listed in a
   sitemap. Our routes are hash routes; a search engine sees one page.

Two more are real but smaller: a public accessibility statement, and interview-style JavaScript
challenges (`debounce`, `Promise.all`, ...). Role tracks, UI challenges and system design write-ups are
bigger bets that depend on who the site is for.

## Principles for this stage

- Close the gaps in our own way: every rule in `CLAUDE.md` holds (15 cases, verified solutions, pure
  modules, both languages on browse pages, the exam room in English).
- Highest value per PR first. Content-heavy parts go in waves, Claude and Antigravity alternating as
  executor and reviewer, as in F8 and F9.
- Each part is one PR (or one PR per wave) that passes `npm run check` and waits for the owner.

## Owner decisions

All five decided by the owner on 2026-12-03, as recommended.

| # | Decision | Decided | Blocks |
|---|---|---|---|
| D1 | Who the site is for: interviews in general (algorithms first), or tracks by role | General, algorithms first. Add JavaScript challenges (part 6) because they cost little and fit the runner; decide on tracks after part 6 | Parts 7 and 8 |
| D2 | The accessibility statement: whether the regulations apply to this site, and which contact to publish | Publish the statement either way, with the feedback form as the contact. Whether the regulations apply is a legal question for the owner, not something this plan decides | Part 1 |
| D3 | Does opening a topic guide from a problem count as help ("solved with help")? | No: a guide teaches the topic, not the problem. Hide the link inside interview, battle and mock OA, like the other hints | Part 3 |
| D4 | JavaScript-only problems: an exception to invariant 11 (8 languages), like SQL's single solution | Yes, through ADR 0012 | Part 6 |
| D5 | Show the classic list names ("Blind 75", "Top Interview 150") as collections, with our own problem titles | Yes: the names are public, the index already has the `lists` field, and the problems stay in our wording | Part 5 |

## Parts, in order

| Part | What | Size | Depends on |
|---|---|---|---|
| 1 | Accessibility statement and automated checks | S, 1 PR | D2 |
| 2 | Sitemap and indexing check | S, 1 PR | none |
| 3 | Topic guides (26), linked from problems | L, 1 PR for the frame + waves | D3 |
| 4 | Deeper walkthroughs for the 131 essential problems | L, waves of 20 | none |
| 5 | Classic list collections and the Blind 75 gap | M, 1 PR + F2 waves | D5 |
| 6 | JavaScript challenges with a virtual clock | M, ADR + 2 PRs | D4 |
| 7 | System design write-ups | L, gated | D1 |
| 8 | UI challenges | L, gated | D1, part 6 |

### Part 1: accessibility statement and checks

- A static `accessibility.html` beside `privacy.html` (same shell and tokens), in English and Hebrew.
  It states what is already true and tested: contrast checked by `tests/design-tokens.test.js` in every
  theme (including High Contrast Berger at 7:1), keyboard reach, a focus ring, `prefers-reduced-motion`
  (the e2e suite has a reduced-motion pass), state never shown by colour alone, right-to-left Hebrew.
  Known limits, named: Monaco with a screen reader (Ctrl+M releases Tab), the map canvas (its panel lists
  the same items as links), the exam room in English only. Contact: the feedback form (D2), and the
  site's public address for visitors who are not signed in (the form needs an account).
- `axe-core` as a pinned devDependency, run by `e2e/smoke.mjs` on Problems, Path, Companies, a company,
  Map, Quiz, Profile, About and the workspace, in both languages and both site themes; fail on
  `serious` and `critical`. Fix what it finds in the same PR, or list it under known limits if it is a
  third-party widget.
- Links from the footer and the palette. No accessibility menu: themes, the browser's zoom and the OS
  settings already cover text size, contrast and motion; a menu would duplicate them.
- Done when: the page is live in both languages and axe passes on every listed route.

### Part 2: sitemap and indexing

- `sitemap.xml` written on deploy by `scripts/share/build-share-pages.mjs` (`scripts/share/sitemap.mjs`,
  `SITEMAP_PATHS`): the app, `privacy.html`, `accessibility.html`, and the guides when part 3 adds them.
- The `s/` pages are not in it. Checked: each one forwards at once (`meta refresh` 0 and `location.replace`)
  to a hash route, and a hash route is the home page to a crawler, so they stay previews for chats. The
  guides (part 3) are the first pages built to be indexed: full static HTML, not a forward.
- No `robots.txt`: on a project site (`royc4515.github.io/leet-for-berger/`) crawlers read it only at the
  host root, which this repository does not publish. Search Console takes the sitemap directly.
- Owner step: in Google Search Console, add a URL-prefix property for
  `https://royc4515.github.io/leet-for-berger/` (verify with the HTML tag or file method), then submit
  `sitemap.xml` under Sitemaps.
- Done when: the sitemap is valid, Search Console reads it, and the plan records which pages got indexed
  after two weeks.

### Part 3: topic guides

The biggest gap. One guide per taxonomy topic (26), each teaching the topic from zero to the first
problem.

- **Content:** `src/js/data/guides/<topic>.json`, one file with both languages and the code written
  once, so the two languages cannot show different code and nothing needs a build step (the first
  draft said `content/guides/`; changed in the first wave). English and Hebrew (terms in English, as in the quiz:
  `content/quiz/STYLE-HE.md`). Sections: why the topic exists (the problem it solves, with a one-line
  Big O reminder where it matters), the core idea, the patterns (one per taxonomy concept of the topic,
  each with a short snippet in JavaScript and Python), how to recognise the topic in a statement,
  common mistakes, and the topic's problems in ladder order (generated from the essential path, never typed).
  SQL snippets are SQL instead, with a small schema they run on.
- **Pure module:** `src/js/data/guides.js` (validation, section order, the problem list for a topic);
  `src/js/data/guide-loader.js` fetches one guide on demand, as the quiz does.
- **Page:** `#/learn/<topic>`, a browse page (Hebrew on the Hebrew site), opened from the map's topic
  panel, the path's topic headers and the palette. Static copies under `learn/<topic>.html` and
  `learn/<topic>.he.html` are built on deploy for search engines (part 2,
  `scripts/share/guide-pages.mjs`), linked by `hreflang`, listed in the sitemap, each linking into the app.
- **Link from a problem:** "Read the guide" in the workspace's map crumb (topic / subtopic), in English
  (the exam room stays English), opening the guide in its own page. The crumb is drawn in practice
  only, so the link is hidden in interview, battle and mock OA (D3).
- **Tests:** every taxonomy topic has a guide in both languages; every concept of the topic has a pattern;
  every JavaScript snippet parses and every Python snippet compiles; no em dashes; the problem list matches
  the ladder. A test that the set of topics without a guide only shrinks, so waves can land one at a time.
- **Waves:** the frame plus the tier 0 topics in the first PR (3: Arrays & Hashing, Math Basics, SQL;
  the first draft said 6), then about 5 topics a PR by tier. Wave 2: all of tier 1 (Two Pointers, Matrix,
  Stack, Prefix Sum, Sorting & Intervals, Bit Manipulation, Recursion). Wave 3: tier 2 (Sliding Window,
  Binary Search, Linked List, Greedy). Wave 4: tier 3 (Trees, Backtracking, 1D Dynamic Programming,
  Data Structure Design, Advanced Strings). Wave 5: tier 4 (Heap / Priority Queue, Tries, Graphs, 2D
  Dynamic Programming). Wave 6: tier 5 (Union Find, Advanced Graphs, Range Queries). Part 3 is done:
  26 of 26 guides, 2026-12-06.
- Done when: 26 guides in both languages, linked from every problem and from the map and path.

### Part 4: deeper walkthroughs

- Extend `explanationHtml` with four optional sections after the current four: **Brute force first** (the
  obvious approach and why it is too slow at our limits), **Trace** (a table over one visible example),
  **Follow-ups** (what an interviewer asks next), **What interviewers look for**.
- `tests/explanations.test.js` checks the order and, for problems on a ratchet list
  (`content/explanations-deep.json`, which only grows), that all eight sections are present. The trace
  must use one of the problem's visible tests, so it cannot drift from the data.
- English only: problems stay English (`docs/I18N.md`).
- Order: the 131 essential problems by tier, 20 a PR; company problems after, only if the owner wants.
- Done when: all 131 essential problems are on the ratchet list.
- Progress: the frame (sections, checks, `content/explanations-deep.json`, the trace table style) and
  wave 1, the first 20 essential problems in path order. Wave 2: the next 20 (40 of 131), with the
  five SQL problems, whose traces list every input row. Wave 3: 60 of 131. Wave 4: 80 of 131. Wave 5: 100 of 131. Wave 6: 120 of 131. Wave 7: 131 of 131, part 4 is done, 2026-12-06.

### Part 5: classic list collections

- A collection filter on Problems built from the index's `lists` field: "Blind 75: 51 of 75 on the site",
  and the other lists the index knows, each row showing our problem (our title) and the classic name in
  small type, as "best known (LeetCode version)" already does.
- The 24 missing Blind 75 problems join the F2 queue: first check whether a family version is already
  shipped (`equivalent`, `family`), then add the rest in a wave. Clone Graph waits for the graph-as-objects
  signature (stage D).
- Done when: the collection is live and the Blind 75 is complete or each missing problem has a stated
  reason.
- Progress: the collection filter is live (Blind 75, NeetCode 150, Top Interview 150, Codility Lessons;
  `neetcode-all` left out: 420 problems, too few here to be useful). Blind 75 today: 51 here, 8 as a close
  version, 16 missing (fewer than the 24 first counted: families and `equivalent` cover the rest).
- The 16, assessed 2026-12-06. Every one fits a signature we already have (arrays, strings, `TreeNode`,
  `ListNode`, a class, edges as `int[][]`), so none waits on new engine work; Clone Graph counts as a close
  version through Copy List with Random Pointer, and its graph-as-objects version stays in stage D.
  Queue for one F2 wave, in this order:
  1. Ship 3 of the 5 planned problems, which cover 3 of the 16: Mirror Check (Valid Palindrome, 125),
     Grid Minimum Path (a close version of Unique Paths, 62), Lowest Shared Ancestor (a close version of
     235).
  2. Trees, easy and short: Same Tree (100), Invert Binary Tree (226), Subtree of Another Tree (572),
     then Construct Binary Tree from Preorder and Inorder (105).
  3. Graphs on edges: Number of Connected Components (323), Graph Valid Tree (261), Pacific Atlantic
     Water Flow (417).
  4. The rest: Combination Sum (39), Decode Ways (91), Reorder List (143), Add and Search Words (211),
     Longest Repeating Character Replacement (424), Longest Common Subsequence (1143).
  Part 5 is done with this queue on record (its done-when: each missing problem has a slot or a reason);
  the wave itself runs as F2 content work.
- The wave, in three PRs (5, 5, 6), as the owner chose. PR 1: Mirror Check, Grid Minimum Path, Lowest
  Shared Ancestor, Twin Trees (Same Tree) and Tree Mirror (Invert Binary Tree). Blind 75: 54 here, 10 as
  a close version, 11 missing. PR 2: Subtree Match, Tree From Orders, Component Count, Edge Tree Check (Graph Valid Tree) and
  Two Ocean Flow. Blind 75: 59 here, 10 close, 6 missing. PR 3: Sum Combos, Digit Decodings, List Weave,
  Wildcard Dictionary, Repaint Window and Shared Subsequence. Blind 75: 65 here, 10 close, 0 missing;
  the wave is done.

### Part 6: JavaScript challenges

The challenges interviewers give frontend candidates: `debounce`, `throttle`, `memoize`, `curry`,
`Promise.all`, `Promise.allSettled`, `deepEqual`, `deepClone`, `EventEmitter`, `flatten`.

- **ADR 0012 first** (D4): JavaScript and TypeScript only, an exception to invariant 11 as ADR 0003 is for
  SQL; not in interview or battle until they can take them.
- **Engine:** a new signature kind, `scenario`. A test case is a list of steps (call the user's export,
  advance a virtual clock, flush promises, record a value). The JavaScript worker runs them with a fake
  `setTimeout`, `setInterval`, `Date.now` and `queueMicrotask` it owns, and returns the observations (calls,
  their arguments and times, resolved values). The judge compares in the page, so expected values never
  reach the worker (invariant 2), and the virtual clock keeps every case deterministic (invariant 5).
  Still 15 cases, 5 visible and 10 hidden.
- **Content:** 10 problems in our wording, each with a JavaScript and a TypeScript solution, verified in CI,
  walkthroughs in the part 4 shape. They join a new taxonomy topic or the existing JavaScript quiz topic's
  area (decide in the ADR).
- Done when: the 10 run in the browser and in CI, with unit tests for the scenario judge.

### Part 7: system design write-ups (gated by D1)

- Articles, not problems: requirements, architecture, data model, API, deep dives, follow-ups, what
  interviewers look for. Eight to start: URL shortener, rate limiter, news feed, chat, notifications,
  web crawler, file storage, autocomplete.
- Browse pages, so English and Hebrew. Linked from the system design quiz topic.
- Start only if D1 says the site serves more than algorithm interviews.

### Part 8: UI challenges (gated by D1 and part 6)

- Building a component in plain HTML, CSS and JavaScript with a live preview in a sandboxed `iframe`
  (`sandbox="allow-scripts"`, no same-origin, no third-party sandbox).
- The honest limit, to settle in an ADR before any code: checks on the DOM must run inside the frame, so
  user code can read them. That breaks invariant 2 for this kind. Options: visible checks only and say so
  on the page, or no checks (as PrepIL ships). Do not start before part 6 shows people use the JavaScript
  challenges.

## Not doing

- Backend, AI Engineer and DevOps tracks: a different product. Revisit after D1 and part 6.
- PostgreSQL in the browser (PGlite) instead of SQLite: ADR 0003 stands; revisit if users of the SQL
  problems ask.
- An LLM challenge harness: only with an AI track.
- Session recordings or analytics cookies.

## Measures

| Measure | Now | Target |
|---|---|---|
| Topics with a guide | 0 of 26 | 26 of 26 |
| Essential problems with the deep walkthrough | 0 of 131 | 131 of 131 |
| Blind 75 on the site | 75 of 75 (65 here, 10 as a close version) | 75, or a stated reason per missing problem |
| NeetCode 150 on the site | 150 of 150 (126 here, 24 as a close version) | 150 |
| axe serious or critical findings on the listed routes | not measured | 0 |
| Pages in Google's index | not measured | measured two weeks after part 2, then after each guide wave |

## Log

| Date | Note |
|---|---|
| 2026-12-03 | Plan proposed from the PrepIL review; waiting for D1 to D5 |
| 2026-12-03 | D1 to D5 decided as recommended; parts 1 and 2 started |
| 2026-12-03 | Part 1: `accessibility.html` (English and Hebrew, follows the site language), linked from every footer and the palette; axe-core 4.14.0 in `e2e/smoke.mjs` on 12 pages x 2 languages x 2 themes. Every finding fixed: Light `--bad` on a secondary button (4.37:1, now `#992d20`), and nine controls whose accessible name did not hold their visible words (WCAG 2.5.3: the language button, Hebrew share buttons, Jobs in Israel, the random problem, Practice similar, the About portfolio button) |
| 2026-12-03 | Part 2: `sitemap.xml` on deploy; no `robots.txt` (ignored on a project site); `s/` pages stay out (redirects). Waiting on the owner's Search Console step |
| 2026-12-05 | Part 3, wave 1: the frame (`guides.js`, `guide-loader.js`, `#/learn/<topic>`, static `learn/*.html` in the sitemap) and the 3 tier 0 guides in English and Hebrew. Every snippet is parsed and run in the tests (JavaScript results checked, Python compiled, SQL run on its schema). Hebrew prose goes through `bidiSegments`, which now leaves a bracket a run does not close to the Hebrew sentence. axe found a 4.39:1 difficulty word on the path's highlighted row in Light (latent on `#/path`) and a 24px target; both fixed |
| 2026-12-06 | Part 3, wave 2: the 7 tier 1 guides (Two Pointers, Matrix, Stack, Prefix Sum, Sorting & Intervals, Bit Manipulation, Recursion). Inline code with no letters (`>>>`) was drawn mirrored in Hebrew; `proseRuns` now isolates every code span. Every Python snippet is now run and checked, not only compiled. The Hebrew Stack guide showed a sentence-ending full stop drawn after the English word that follows it; `bidiSegments` now keeps it with the Hebrew |
| 2026-12-06 | Part 3, wave 3: the 4 tier 2 guides (Sliding Window, Binary Search, Linked List, Greedy), 22 patterns, each snippet run and checked in both languages, edge cases included (empty input, a cycle, an unreachable end) |
| 2026-12-06 | Part 3, wave 4: the 5 tier 3 guides (Trees, Backtracking, 1D Dynamic Programming, Data Structure Design, Advanced Strings), 26 patterns, each snippet run and checked in both languages; two Hebrew bidi fixes (a full stop after a bracket, an unpaired quote mark) |
| 2026-12-06 | Part 3, wave 5: the 4 tier 4 guides (Heap / Priority Queue, Tries, Graphs, 2D Dynamic Programming), 19 patterns, each snippet run and checked in both languages, edge cases included (an empty input, an unreachable node, a self-loop, a start that is a dead end) |
| 2026-12-06 | Part 3, wave 6: the 3 tier 5 guides (Union Find, Advanced Graphs, Range Queries), 11 patterns, each snippet run and checked in both languages. Part 3 done: 26 guides, 131 patterns |
| 2026-12-06 | Part 5: the Collection filter on Problems (4 lists) from `lists` and the families; Blind 75 is 51 here, 8 close, 16 missing. A planned problem does not count as here |
| 2026-12-06 | Part 5 done: the 16 missing Blind 75 problems assessed and queued for one F2 wave (none needs engine work). Part 4, wave 1: the deeper walkthrough frame and the first 20 essential problems |
| 2026-12-06 | Part 4, wave 2: the next 20 essential problems (40 of 131), SQL traces by input row |
| 2026-12-06 | Part 4, wave 3: 60 of 131. Writing them found two wrong claims in older text (a count in Vowel Window, a test comment in Longest Distinct Window), fixed |
| 2026-12-06 | Part 4, wave 4: 80 of 131. Two more older claims fixed (Merged Median's space, Matrix Search's description of its search) |
| 2026-12-06 | Part 4, wave 5: 100 of 131. Two older counts corrected (Rising Chain's and First Match Index's brute force step counts) |
| 2026-12-06 | Part 4, wave 6: 120 of 131. Two older claims fixed (Coin Combos' 32-bit overflow claim, Edit Steps' row count) |
| 2026-12-06 | Part 4 done: wave 7, the last 11 essential problems (131 of 131) |
| 2026-12-06 | Blind 75 wave, PR 1 of 3: 5 problems, Blind 75 now 54 here, 10 close, 11 missing |
| 2026-12-06 | Blind 75 wave, PR 2 of 3: 5 problems, Blind 75 now 59 here, 10 close, 6 missing |
| 2026-12-06 | Blind 75 wave, PR 3 of 3: 6 problems, Blind 75 now 65 here, 10 close, 0 missing. NeetCode 150: 105 here, 24 close, 21 missing |
| 2026-12-07 | NeetCode 150 wave, PR 1 of 4: 5 problems, NeetCode 150 now 110 here, 24 close, 16 missing |
| 2026-12-07 | NeetCode 150 wave, PR 2 of 4: 5 problems, NeetCode 150 now 115 here, 24 close, 11 missing |
| 2026-12-07 | NeetCode 150 wave, PR 3 of 4: 5 problems, NeetCode 150 now 120 here, 24 close, 6 missing |
| 2026-12-07 | NeetCode 150 wave, PR 4 of 4: 6 problems, NeetCode 150 now 126 here, 24 close, 0 missing; the wave is done |
