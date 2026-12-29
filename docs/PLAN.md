# Work plan (living)

Last updated: 2026-11-26. Owner: Roy.

A LeetCode-style practice platform for interviews and take-home tests, at $0. 145 problems are verified in all 8 languages, every language runs on the live site, accounts and GitHub sync are live, and the dashboard loads in under a second. The bottleneck now is content: most company lists show many more asked problems than we have. This file is open to change: every new decision goes into the decision log.

Live site: https://royc4515.github.io/leet-for-berger/

## Vision and principles

Goal: one place to prepare for a technical interview or take-home test, from easy to hard, in any common language, with trustworthy feedback. Audience: students and developers before interviews, including Israeli companies.

**What the user gets**
- **Essential path:** 131 problems, one per subtopic, easy to hard.
- **All 8 common languages:** Python, JavaScript, TypeScript, Java, C++, C, C#, Go, plus SQL.
- **Real judging:** 15 cases per problem (5 visible, 10 hidden), with a time limit.
- **Complexity feedback:** measured growth of the user's code against the target.
- **Company context:** which companies ask each problem, including Israeli ones.

**Non-negotiable principles**
1. **$0 infrastructure.** Every component must run on a free tier.
2. **Every solution is verified** in every language before it ships (CI).
3. **Honesty:** if something doesn't work or wasn't checked, the site says so. Never fake a verdict.
4. **Our own wording:** a problem's idea is reusable, LeetCode's text is not. Imported solutions only from openly licensed repos, with attribution.
5. **No secrets in the client:** keys and secrets stay on the server.

## Where we are

Platform, practice modes and accounts are done. What limits the site now is how many problems it has, and the complexity feedback, which covers only a pilot.

| Area | State | Left |
|---|---|---|
| Platform | Done: editor, 15 cases, 8 languages live, dashboard in 0.3 s (ADR 0008) | Small speed steps (F1) |
| Practice | Done: paths, company practice by Israel hiring, mock OA, daily, weak spots, walkthroughs, battle vs bot, multiple-choice quiz with a daily quiz | Quiz progress sync across devices |
| Content | 262 problems (131 essential + 131 more) | Company waves (F2), growth for all (F3) |
| Accounts | Done: Google and GitHub sign-in, synced progress, GitHub sync of solutions | Owner check of GitHub sync |
| AI mentor | AI mentor for signed-in users on free tiers (F4, ADR 0013; live once the owner deploys it), hint ladder otherwise | Live, then measured |
| Design | F6 Atlas redesign in progress (`docs/archive/F6_PLAN.md`, `docs/DESIGN.md`) | F5 done |

**Languages on the live site:** JavaScript, TypeScript, Python and SQL run in the browser; Java, C++, C, C# and Go run on the server. A real Java submission on the live site was Accepted 15/15 in 3.8 s.

**Quality:** about 2,600 checks on every change, in 10 parallel CI jobs (about 6 minutes).

## Architecture

Principle: judging always happens in the page. The server only runs code and returns output; it never sees expected answers.

| Layer | Contents | Runs on |
|---|---|---|
| Site | Static SPA, Monaco, router, views | GitHub Pages |
| Judge engine | 15 cases, comparison, hidden-case redaction, growth measurement | Browser |
| Local execution | JS, TS (Monaco's compiler), Python (Pyodide), SQL (sql.js) | Web Workers |
| Remote execution | Java, C++, C, C#, Go | Cloudflare Worker -> Tunnel -> gate -> Piston on an Oracle VM |
| Content | Problems, solutions in 8 languages, families, company tags | git (source of truth), synced to PostgreSQL |
| Verification | Every solution runs the 15 cases in every language, within the time limit | GitHub Actions, one job per language |

Until stage C there is no backend with users: progress lives in localStorage, and there are no secrets in the client.

## Next steps

Stages A to D2 below are the history. The order from here is stage F. Each item closes with a PR that passes CI and waits for the owner's approval to merge.

### Stage F: focus from 2026-11-19 (in this order)
- [x] **F1. Last speed steps (small, one PR):** load views only when opened, and load supabase-js only with a stored session, an auth callback, or a click on Sign in. Fresh `#/`: 50 to 19 local modules, 62 to 22 requests, supabase-js 7 to 0
- [ ] **F2. Company waves by hiring in Israel (main work, repeating):** each wave adds 15 to 20 of the most-asked problems we lack for the next companies in `content/israel-hiring.json` rank order (Nvidia, Intel, Amdocs, Microsoft, Mobileye, Check Point, Wix, Palo Alto Networks, Apple, Google, ...), counting a family once. Same bar as today: our own wording, 15 cases, 8 verified languages, explanation, family links. Graphs as objects and numbers above 2^53 are built when the first wave needs them, not before
  - [x] Wave 1: 20 problems for Nvidia, Intel, Microsoft, Wix, Palo Alto Networks, Apple and Google (Unfold Brackets, Balanced Pairs, Dotted Quads, Hill Rearrange, Paren Depth, Rot Spread, BST Check, List Mirror, Stone Smash, Streak Watch, Word Order Flip, Digit Flip, Mirror Bits, Next Arrangement, Ring Shift, Sudoku Check, Dominant Value, Unique Prefix, Gap in Range, Equal After Deletes); 145 -> 165 problems. Intel's whole list and Microsoft's top 30 are now covered
  - [x] Wave 2: 20 problems (Rank Boost, Flag Sort, Squeeze Runs, Same Letters, Crack Palindrome, Zero by Powers, Undo Running Xor, Fizz Buzz List, Base Four Check, Product Cap Subarrays, Checkpoint Array, Ring Queue, Message Throttle, Plain Arithmetic, Skyline Block, Dictionary Split, Balanced Cuts, Column Sweep, Typeahead Hints, King Path); 165 -> 185. Top 30 now: Nvidia 28/30, Microsoft 30/30, Wix 30/30, Palo Alto 25/30, Apple 29/30
  - [x] Wave 3: 20 problems for Meta, Qualcomm, Palo Alto Networks, Salesforce, Cisco, IBM, Dell and monday.com (Interleave Words, Abbrev Match, Matching Bit Blocks, Start Value Floor, Flip Budget Run, Drop From Tail, Tidy Path, Text To Int, Shoreline View, Digit Path Total, Weighted Draw Lookup, Bounded Sum Pairs, Grid Duel, Mini Feed, Daily Load Limit, Backup Station, Value Harvest, Range Groups, Best Job Selection, Coin Sweep); 185 -> 205, all but Grid Duel with growth feedback from the start. Top 30 now: Meta 27/30, Qualcomm 24/30, Palo Alto 27/30, Dell 14/14, monday.com 2/2
  - [x] Wave 4 (Nvidia, 20 problems, 4 groups of 5, Claude and Antigravity alternate as author and reviewer): Nvidia's most frequent problems not yet on the site, so its top 60 is fully covered. Left out as not fitting the harness: Read N Characters (read4 API), Find the Celebrity (interactive), Fizz Buzz Multithreaded (threads), Linked List Random Node (randomized)
    - [x] Group A (Claude): View Cone, Cover Area, Digit Sum Pair, Closest Gaps, Two Power Check; 205 -> 210. Nvidia top 60: 52 -> 57
    - [x] Group B (Antigravity): Number in Words, First Lone Character, Repeat Check, Best Triple Product, Balanced Subsequence Count; 215 -> 220
    - [x] Group C (Claude): Collinear Max, Most Events, Stone Halving, Sparse Dot, Bit Tally; 210 -> 215. Nvidia top 60: 57 -> 60 (all of it)
    - [x] Group D (Antigravity): Smallest Positive Gap, Sorted List Dedupe, List Midpoint, Bit Sum Subarrays, Largest Ones Square; 220 -> 225
  - [ ] Wave 5: candidates from the wave 3 reserve list: Number of Divisible Substrings (Amdocs), Advantage Shuffle, Food Buckets and Invert Binary Tree (Palo Alto to 30/30), Time Needed to Rearrange a Binary String (Salesforce), Implement Router (Cisco), Min Operations to Make All Equal (IBM), Diagonal Traverse
  - [x] Blind 75 wave (the 16 missing, GAP_PLAN part 5; three PRs of 5, 5 and 6)
    - [x] PR 1: Mirror Check, Grid Minimum Path, Lowest Shared Ancestor, Twin Trees, Tree Mirror; 225 -> 230. Blind 75: 54 here, 10 close, 11 missing
    - [x] PR 2: Subtree Match, Tree From Orders, Component Count, Edge Tree Check, Two Ocean Flow; 230 -> 235. Blind 75: 59 here, 10 close, 6 missing
    - [x] PR 3: Sum Combos (Combination Sum), Digit Decodings (Decode Ways), List Weave (Reorder List), Wildcard Dictionary (Add and Search Words), Repaint Window (Longest Repeating Character Replacement), Shared Subsequence (Longest Common Subsequence); 235 -> 241. Blind 75: 65 here, 10 close, 0 missing
  - [x] NeetCode 150 wave (the 21 missing after Blind 75; four PRs of 5, 5, 5 and 6)
    - [x] PR 1: Digit Increment (Plus One), Height Balance (Balanced Binary Tree), Digit Square Loop (Happy Number), Stair Fees (Min Cost Climbing Stairs), Path Leaders (Count Good Nodes); 241 -> 246. NeetCode 150: 110 here, 24 close, 16 missing
    - [x] PR 2: Fuel Loop (Gas Station), Label Blocks (Partition Labels), Straight Hands (Hand of Straights), Convoy Count (Car Fleet), Triplet Target (Merge Triplets); 246 -> 251. NeetCode 150: 115 here, 24 close, 11 missing
    - [x] PR 3: String Interleave (Interleaving String), Subsequence Copies (Distinct Subsequences), Even Split (Partition Equal Subset Sum), Sign Targets (Target Sum), Pattern Match (Regular Expression Matching); 251 -> 256. NeetCode 150: 120 here, 24 close, 6 missing
    - [x] PR 4: Queen Boards (N-Queens), Palindrome Cuts (Palindrome Partitioning), Enclosed Regions (Surrounded Regions), Rising Tide (Swim in Rising Water), Nearest Points (K Closest Points), Query Intervals (Minimum Interval to Include Each Query); 256 -> 262. NeetCode 150: 126 here, 24 close, 0 missing
- [x] **F3. Growth measurement for every problem:** complexity feedback is a core promise. Targets start from the statement and the best known complexity, inputs from shared generators; new wave problems ship with it
  - [x] Step 1, tooling and the first batch: input helpers for the common shapes (`src/js/engine/growth-inputs.js`), a coverage report that suggests targets (`node scripts/content/growth-coverage.mjs`), one exclusion policy with reasons (`scripts/content/growth-exclusions.mjs`, docs/PROBLEM_FORMAT.md "Coverage and exclusions"), a test that every problem is covered, excluded or pending and that the pending list only shrinks, and the growth verifier moved to one worker thread per problem (no more 1.5 GB heap behind the timings). 20 problems added: Product Except Self, Rain Trap, Window Maximums, Double Inversions, Stone Smash, Flag Sort, Bracket Check, First Match Index, Squeeze Runs, Rot Spread, Edit Steps (`n^2`), Tree Height, BST Check, Best Tree Path, Reverse List, Merge Many Lists, Merge Ranges, Meeting Room Minimizer, Course Order, Recent Cache
  - [x] Batches A to D (PRs #29, #30 and this one): every shape tried; 98 more problems covered. Two CI rules came out of it and are in the batch brief: the top 3 sizes take at least 3 ms on a dev machine (GitHub's runner is about 3x faster), and no single doubling in the judged window may grow more than about 2.6x (cache and allocation bends sit lower on CI). A spec that passes only on a retry does not ship
  - [x] The verifier found a real bug: the shipped JavaScript and TypeScript Unfold Brackets were quadratic (string flattening); fixed in #30
  - Progress: 128 of 149 measurable problems covered (185 in all: 36 excluded with a reason, 6 of them SQL; 21 pending)
  - [ ] The 21 pending, each tried and left out for a stated reason (allocation or cache bends, too fast to time on CI, recursion limits, retry-only passes): bucket-map, column-sweep, course-finish-time, dictionary-split, digit-list-sum, fizz-buzz-list, gap-in-range, hill-rearrange, jump-reach, justify-lines, list-loop, lone-number, prefix-tree, random-link-copy, ring-shift, rotate-grid, ticket-itinerary, trade-cooldown, two-color-check, unfold-brackets (solution fixed, spec still to write), word-order-flip. Fixing these needs measurement work, not more specs: e.g. timing several reps per size to average out bends, packed (non-holey) arrays in the generators, a larger browser budget for big linked lists. Worth doing only if users ask for feedback on these problems
- [x] **F4. Real AI mentor:** an LLM behind a Supabase Edge Function on $0 free tiers (ADR 0013): Cloudflare Workers AI, then Groq, both gpt-oss-120b; signed-in users, 15 replies a day each and 250 for everyone; the server owns the prompt and guards the reply; nothing the user wrote is stored; the hint ladder answers when signed out, at the limit or on an outage
  - [x] **Owner:** deploy it (`docs/DEPLOY_AUTH.md` section 11): secrets set, migration and function deployed 2026-12-08; the first live reply came from Workers AI. Groq is set but not yet seen answering (it runs only when Workers AI fails)
  - [x] Prompt tightened after the first live replies: they named the technique and the target complexity inside a question. Now the mentor asks what the user tried first and never names the approach before the user does
- [x] **F5. Design session:** after F1, F3 and the first three F2 waves. A dedicated session (Fable 5.2): a plan per screen, then execution per screen
  - Plan: `docs/archive/DESIGN_PLAN.md`, rules: `docs/DESIGN.md`. Ten steps, one PR each
  - [x] Step 1, tokens and fonts (#33)
  - [x] Step 2, shell: phone tab bar, account panel, dialogs, toasts, page states (#34)
  - [x] Step 3, core components: buttons, chips, segmented, tags, difficulty, inputs, cards, 44 px touch targets, shared helpers in `ui/dom.js` (#35)
  - [x] Step 4, dashboard: single-strip stats, new-visitor start block, Today Solve CTA, search-first filters + Topic disclosure + Clear filters empty state, full-row links and phone list rows
  - [x] Step 5, companies: option cards (monogram, name, IL mark, "x of y solved" with a bar, two per row on a phone), company page with a progress header, chip filters, Practice links named after the problem, a 3-step frequency meter and phone list rows
  - [x] Step 6, pickers: shared `ui/picker.js` (search, scope, roving arrow-key focus, pagination, `aria-live` selected summary, cleanup), interview setup (format cards, company option cards, 3-line rules, pinned Start bar), battle setup (opponent cards, difficulty + topic chips without `<select>`, pinned Start bar, no inner scroll box on phones)
  - [x] Step 7, workspace: statement first with a collapsed "About this problem", grouped toolbar that wraps instead of clipping Run / Submit, token-matched Monaco theme, mentor as a third column only above 1200 px (overlay below, sheet on phones), ARIA case tabs, phone Description / Code / Results tabs with a pinned Run / Submit bar
  - [x] Step 8, sessions: shared session banner with tabular timer and single 5-minute warning announcement, interview problem switcher with per-problem status, colour-banded interview report with difficulty and Review links, battle lockdown with Leave race exit and two distinct thicker race bars
  - [x] Step 9, learning path: thicker green overall bar with the count, a one-line description per tier, topic disclosure buttons with `aria-expanded` and a mini bar on every topic header, full-row links with the shared status and difficulty, a visible Next up tag, two-line rows on phones
  - [x] Step 10, polish: Modes hub redesigned to two cards (Interview, Battle) with user-facing copy, last session results, one primary button, and an AI Mentor note; privacy page on shared page-head and tokens; dead CSS removed and carried Step 4/5/9 nits swept
- [x] **F6. Full redesign, research-led:** an interactive Problem Map, a redesign of every screen and state in one consistent style, no style decided in advance. Brief: `docs/archive/REDESIGN_BRIEF.md`. Started 2026-11-23 on the owner's go
  - [x] Phase A: screen inventory (`docs/research/SCREEN_INVENTORY.md`) and research from 63 captured sites (`docs/research/DESIGN_REFERENCES.md`)
  - [x] Phase B: three directions prototyped and scored; **Atlas** chosen (`docs/research/DESIGN_DIRECTIONS.md`)
  - [x] Phase C: `docs/DESIGN.md` rewritten, ADR 0009 (display font), ADR 0010 (map rendering), plan and coverage matrix (`docs/archive/F6_PLAN.md`)
  - [x] Phase D: steps 1 to 9 in `docs/archive/F6_PLAN.md`: Map (`#/map`), Daily (`#/daily`), command palette, and every screen in the Atlas design; inventory fully ticked
  - [x] Guided tours (owner's request): a short guide on every page's first visit and the mentor's first open, with a one-step welcome; replayable
  - [x] Map drill-down (owner's request): all topics, then a topic's subtopics, then a subtopic's problems, then one problem; each level a link (ADR 0010 amendment)
  - [x] One continuous map (owner's request): the levels become camera stops on one zoomable world, names appearing by zoom (ADR 0010 amendment 2)
  - [x] Company logos (owner's decision): logo tiles on the companies pages, the picker and the palette, from a reviewed fetch-and-clean pipeline; monogram tile as the fallback
  - [x] Logos where companies are named (owner's request): a problem's company chips, and the map's problem card as logo buttons that light the company up on the map (spotlight); Arista Networks and Meesho logos from official files
  - [x] Company links (owner's request): company chips open the company's page; each company page links to its checked careers site
  - [x] Jobs in Israel (owner's request): 38 companies that hire engineers in Israel link to their own job search filtered to Israel
  - [x] Share buttons (owner's request): problem, solve, company, map place, learning path, daily, interview report, race result; spoiler-free texts
  - [x] CI runs only the unit tests a change reaches (traced proof), the smoke test only when the site changed, on the runner's Chrome
  - [x] Themes (owner's request): a light theme for the whole site (Dark, Light, Shuvat (pink) or System) and code themes for the editor, Dark Berger, Berger Light and Shuvat Light Pink, from Profile, the workspace toolbar and the command palette; every colour written once, in theme layers in `app.css` (`docs/DESIGN.md` "Themes")
  - [x] Softer light theme (owner: too bright) and four more code themes: Midnight Berger, Terminal Berger, High Contrast Berger, Berger Mint
  - [x] Sun/moon switch (owner's request): one click in the header; on a narrow phone in the account sheet, so the header keeps its title
- [x] **F7. Notifications (owner's request, after the light theme PR):** reminders that keep a streak and the daily quiz going, bring back someone who has been away, and point at work left unfinished. One rule set in `src/js/data/notifications.js` decides what is due; each channel only delivers it. Three PRs:
  - [x] Step 1, the pure layer (no UI, so it runs beside the light theme work without conflicts): the rules (coding streak alive from yesterday and not kept today, urgent in the last 4 hours; daily quiz streak the same; the most recent unsolved problem touched 2 to 14 days ago; away 7 days or more, carrying the problem to resume), their copy, settings per kind and dismissed reminders (`src/js/state/notifications.js`, cleared on sign-out), and draft edit times (`src/js/state/drafts.js`): a draft now counts only when its code changed, and code equal to the starter is not stored, so opening a problem never counts as leaving it unfinished. Also the streak rest day as pure logic, not applied anywhere yet: `computeStreak`, `bestStreak`, the daily quiz streak, the server's `streakOn` (a test checks the page and the server agree) and the reminder rules (no streak reminder on the rest day; the day after it, the streak is still alive)
  - [x] Step 2, on the page (after the light theme merges, on its tokens)
    - [x] The bell: in the header, loaded after the first page renders (the startup graph stays at its cap of 17); a count and a panel listing each reminder with its link and Dismiss (focus stays in the panel), problem titles from the catalog, quiz days read from the stored quiz progress without loading the quiz code; on/off per kind on `#/me` (Reminders). No toast after all: DESIGN.md keeps toasts for confirming what already happened. On a phone the bell shows only while something is due, and under 420 px it takes the streak chip's place, so the page title keeps its room
    - [x] The rest day applied: a picker on `#/me` (each weekday, Saturday by default, or none), kept in the progress record as `restDay: { day, at }` so it syncs with the account and the newest choice wins across devices; every streak shown (the header chip, Problems, the daily card, the Daily page and its calendar, which marks rest days with a dot, the profile, the quiz) and the reminders count with it; the daily-quiz function takes it as a parameter for the caller's own streak (their own number, so the client's word is enough). The function is redeployed (version 4, 2026-11-25, through the Supabase connector at the owner's request; the deployed files were checked byte for byte against the repository)
  - [x] Step 3, Web Push (`docs/adr/0011-web-push.md`): the only way to reach someone who is not on the site. Signed in, opted in per device from a tap; $0 on the free tiers
    - [x] A: the ADR with the owner's rules, and the pure plan (`src/js/data/push-plan.js`): send hours 16:00 and 20:00 in the user's zone (their choice, 1 to 6 a day, at most one push an hour), nothing on the rest day, streaks first (both at risk: one each; one: that one at every hour), then once each a return after 3 days away, a problem left unsolved 3 hours, a new streak after 2 days without one; the wall clock of the user's zone on a UTC server (`toWallClock`, `zonedFacts`). The bell takes the same thresholds and the new kind
    - [x] B: the server: `push_settings`, `push_subscriptions` and `push_log` tables (`deploy/supabase/migrations/20261125_push.sql`), the `push` Edge Function (`deploy/supabase/functions/push`: settings, subscribe, unsubscribe, and `/run`, called at minute 0 of every hour by pg_cron with a secret from Vault), sending with `jsr:@negrel/webpush@0.5.0`; the rules and problem titles copied in by `scripts/content/build-push.mjs`; owner steps in `docs/DEPLOY_AUTH.md` section 8
    - [x] C: the page: `manifest.webmanifest` and icons (`scripts/design/app-icons.mjs`), a push-only service worker (`sw.js` at the root, no fetch handler), and on `#/me` the "Notifications on this device" switch (`ui/push-panel.js`, `auth/push-client.js`), the send hours on a reminder clock (`ui/clock-dial.js`: 12 hours, a day face and a night face, each reminder a hex dragged round it; past the 6 the clock turns from day to night), the kinds shared with the bell, and on an iPhone in Safari a three-step Add to Home Screen guide; signing out forgets the device first (`account.beforeSignOut`); the privacy policy says what is stored
    - [x] A test push the whole way (owner's request): sent right after a device is turned on and from "Send a test" (`POST /test`, at most once in 30 seconds), "Radio check: loud and clear" with the user's own hours and rest day
- [x] **F8. About page (owner's request, PR #95):** `#/about` in English and Hebrew, the Berger origin story, the vision, an `Enterprise 360°` satire toggle, a "Series $0" investor wall with service logos, a judge animation and a live hex field; copy in one pure module (`src/js/data/about.js`), reachable from the footer and the palette. Built in 6 parts by Claude and Antigravity, each part executed by one and reviewed by the other (plan: `docs/archive/ABOUT_PLAN.md`)
- [x] **F9. Sitewide About look (owner's request, 2026-11-30):** the About page's display type, hex motif and count-ups on every browse page, selectively (no motion in the workspace or sessions, no live hex field outside About), plus a few moments that tell progress. Plan and parts: `docs/archive/SITEWIDE_LOOK_PLAN.md`; Claude and Antigravity alternate as executor and reviewer
  - [x] Part 0, foundation: shared `pageHead()` (`src/js/ui/page-head.js`), `emSegments` in `src/js/data/em-text.js`, the `--fs-head` token, `scripts/design/perf-pages.mjs` and its baseline
  - [x] Part 1, heads: Problems, Path, Companies, a company, Daily, with context lines in `src/js/data/head-copy.js`
  - [x] Part 2, heads: Modes, Quiz, Map, Profile, interview and battle setup, interview report; Modes card hover visuals
  - [x] Part 3, hex motif in empty, error and not-found states
  - [x] Part 4, count-ups: Problems, Path, a company, Profile once per session; the quiz results and interview report scores count up fresh, and a full score ends in a small burst
  - [x] Part 5, guest home: a first visit sees a display headline rising word by word, the learning path as the one primary step and the 15-case judge preview lighting once (`src/js/ui/guest-home.js`, `src/js/data/guest-home.js`)
  - [x] Part 6, moments: Path's route line green up to your tier, drawn by the scroll where supported; a burst once when a tier, a topic or a company reaches 100% (`src/js/data/celebrate.js`, `src/js/ui/celebrate.js`)
  - [x] Part 7, docs and close: DESIGN.md (Page head, Guest home, State block, Motion rules), after shots and final perf, the plan archived
- [ ] **F10. Gaps against PrepIL (proposal, 2026-12-03):** a review of prep-il.com (`docs/research/PREPIL_REVIEW.md`) found three gaps that matter: no prose that teaches a topic, short walkthroughs, and content a search engine cannot find. Plan in 8 parts; the owner decided D1 to D5 as recommended: `docs/GAP_PLAN.md`. Done: part 1 (accessibility statement, axe), part 2 (sitemap), part 3 (guide frame and all 26 topic guides, six waves), part 4 (deeper walkthroughs for all 131 essential problems, seven waves), part 5 (Collection filter: Blind 75, NeetCode 150, Top Interview 150, Codility Lessons; the 16 missing Blind 75 problems queued for one F2 wave)
  - [x] Part 1, accessibility statement and axe checks in e2e
  - [x] Part 2, sitemap on deploy (no robots.txt on a project site); the owner adds the site to Search Console
  - [x] Part 3, topic guides (26), linked from problems
  - [x] Part 4, deeper walkthroughs for the 131 essential problems
  - [x] Part 5, classic list collections; Blind 75 (75 of 75) and NeetCode 150 (150 of 150) complete
  - [ ] Part 6, JavaScript challenges with a virtual clock (ADR 0012)
  - [ ] Parts 7 and 8, system design write-ups and UI challenges: gated by D1
- [ ] **F11. Bring players back to the daily quiz (2026-12-13):** the quiz is losing people. Live numbers (Supabase, 2026-12-13): 16 accounts, 8 of them ever played the daily quiz, 3 played on a second day and 1 on 3 or more; 8 accounts never played it. Web Push reaches 1 device (1 user), and all 15 reminders sent went to that one user. The 9.12 spike (88 visitors) brought 3 sign-ups and 1 daily quiz. Walking it as a first-time visitor (390 px): the daily quiz is one tap from Problems, but opens on a "Sign in to play" wall; past it the quiz takes under a minute, and on a phone the sign-in card covered the last answers. The results show the streak and the board, but a guest is only offered sign-in, and nothing says when to come back
  - [x] The sign-in card no longer covers a quiz in play
  - [x] A guest plays today's quiz first; sign-in comes after, to put the stored score on the board (reverses the 2026-11 gate: owner's decision, see the decision log)
  - [x] On the results, "Remind me tomorrow" in one tap for a signed-in player (push from the tap, as ADR 0011 needs), and the countdown to the next quiz (owner's go, 2026-12-13)
  - [ ] A week after these ship: measure again (players on a second day, sign-ins from the results, devices with reminders) before building more
- [ ] **Owner:** check GitHub sync end to end (connect a repo, solve, see the commit); redeploy the Worker (stage B)

### Deferred until there is a reason (decided 2026-11-19)
- Hidden tests and solutions served only from the server, and the CI to Supabase content sync that would feed them. The judge runs in the page, so expected values reach the browser anyway; serving them from the server only hides them from casual reading. Worth it only with scored peer battles or leaderboards.
- Real-time battles against people. Needs server-side judging so clients cannot fake progress. Revisit if more users arrive.
- Faster problem open (build hidden tests on first Run) and faster heavy references (perf plan steps 4 and 6). Opening a problem costs 0.05 to 0.9 s today; revisit if it feels slow. Trap when it is done: `hydrate()` copies the problem with an object spread, which invokes getters, so a lazy `hiddenTests` getter must be copied by property descriptor (with a unit test), and the module-level `rnd` in prime-count and roman-numeral-value must move inside the same thunk.

### Stage A: practice experience (next)
- [x] Company tags on every problem: name, frequency, recency, Israeli companies marked (PR #10)
- [x] Complexity on every problem: our target, and separately "best known" from kamyu104 with attribution, behind a toggle until solved (PR #10)
- [x] Practice-by-company view, with search and an Israeli-companies filter (PR #11)
- [x] Problem families on each problem: all versions of the same idea are marked as related, and each version clearly shows which companies asked that form and what changed from the base version (the twist). Serves both company practice and re-practicing a problem in a different wording (PR #10)
- [x] Learning paths from the topic map (26 topics), replacing the 4 temporary milestones (PR #12)
- [x] Mock OA: timer, 2-3 problems by difficulty, report at the end (PR #13)
- [x] Daily problem and "weak spots" practice from history (PR #14)
- [x] Solution walkthrough unlocked after solving, and submission history per problem (PR #15)
- [x] More robust growth measurement, so one slow size doesn't skew it (PR #16)

### Stage B: small maintenance
- [x] Remove the legacy `milestone` field from problem files and the catalog (PR #17)
- [x] Automatic runner health check and an alert when it's down (PR #17; the deep check needs the Worker redeployed)
- [ ] Redeploy the Worker (owner, one command: `cd deploy/cloudflare-worker && npx wrangler deploy`) so disabling preview URLs and the deep health check take effect
- [x] Browser Python check on the new input types (PR #17: list-loop, random-link-copy, nested-flatten pass in Pyodide)
- [x] Script that fetches complexity and solution sources (PR #9)

### Stage C: users and server
- [x] Supabase setup (free plan, Frankfurt; owner steps in `docs/DEPLOY_AUTH.md`), project `jjfwrtsoyunlqtcfvpjn` (the first project, `jezwwmnczliubfmqgutc`, is paused and unused), Google and GitHub sign-in on
- [ ] Automatic content sync from CI into Supabase (deferred, see above)
- [x] User management (code, PR #18; live once the project exists): sign-in with Google (and GitHub) via Supabase Auth, profile, and progress, drafts and submissions stored on the server and synced across devices. Existing localStorage progress moves to the account on first sign-in
- [x] Personal GitHub sync (code, PR #20; live once the GitHub App exists, `docs/DEPLOY_GITHUB_SYNC.md`): every Accepted solution is committed to a repo the user picks, one folder per problem with the code and a README with the complexity. Through a GitHub App with access to that one repo only; the token stays on the server, never in the browser
- [ ] Hidden tests and solutions served only from the server (deferred, see above)
- [ ] Real AI mentor that also explains complexity (now F4)
- [ ] Real-time battle against a person, judged on the server (deferred, see above)

### Stage D: content expansion
- [x] Wix wave: 12 problems, Wix at 35 of its top 50 on the site (PR #20)
- [x] Load each problem only when it is opened (ADR 0008): a generated catalog (`src/js/problems/catalog.js`) feeds the listing views and `loadProblem(id)` imports one module on demand; the dashboard went from about 14 s to 0.3 s locally
- [x] Write `explanationHtml` (our own prose: the idea, why it works, the pitfall) for the 131 essential problems (PR #18; `tests/explanations.test.js` keeps the format and full coverage)
- [ ] Growth measurement for all problems (now F3)
- [ ] Graphs as objects (Clone Graph) and numbers above 2^53
- [ ] Data for the 4 missing Israeli companies: Payoneer, Playtika, AppsFlyer, Gong (folded into F2: added when a wave reaches them)
- [ ] The whole bank beyond the essential path: 465 more distinct problems and 92 families with versions by company and wording (now F2, ordered by hiring in Israel). Each version links to its base problem

### Stage D2: owner review fixes (2026-11-19)
- [x] Sign-out clears the user's data from the device; sign out, disconnect GitHub and loading old code ask first; a failed save offers "Sign out anyway"
- [x] AI Mentor panel no longer hides behind the editor
- [x] Companies: top companies first, a filter for top employers in Israel (any company with Israeli R&D, not only Israeli ones), companies that do not hire in Israel lower (`content/israel-hiring.json`)
- [x] Interview: a readable company picker sorted by relevance to hiring in Israel
- [x] Battle (1v1): a readable problem picker that shows topic and difficulty
- [x] Load views only when opened, and load supabase-js only with a session or on Sign in (done in F1)

### Stage E: new UI
- [x] Redesign (done in F5): 10-step design system rollout across every screen (`docs/DESIGN.md`, `docs/archive/DESIGN_PLAN.md`), including company option cards, shared pickers, phone navigation, workspace and session polish

## Content sources

Full list with licenses and refresh steps: `content/SOURCES.md`. Fetch script: `scripts/content/fetch-sources.sh`.

**Working rule:** an imported solution is raw material. It ships only after it's adapted to our signature and passes the verifier in every language. The sources had real bugs (32-bit overflow, recursion too deep, O(n^2) instead of O(n log n)), and the verifier caught them.

## Decision log

Every decision that changes direction goes here, newest first. Detailed technical decisions are also ADRs in `docs/adr`.

| Date | Decision | Why |
|---|---|---|
| 2026-12-13 | Proposed, waits on the owner: a guest plays the daily quiz first; signing in comes after, from the results, and sends the play kept on the device to the board. Reverses the sign-in gate on the first play | Live: 8 of 16 accounts never played the daily quiz, and the 9.12 spike (88 visitors) brought 1 daily quiz. The gate stood where the visitor wanted to play. The board stays server-scored (choices only, the first play of the day); a guest who looks at the answers first could cheat the same way today with Livia Ghost or a second browser, so nothing new opens |
| 2026-12-08 | Ask guests to sign in on arrival (a corner card, at most every 12 hours) and when a problem opens (a dialog, at most every 4 hours), and after a solve up to 6 times a day apart; every sign-in control uses the providers' own buttons (Google's G, GitHub's mark). Reverses "never on arrival" | Owner's request: get guests into an account as fast as possible. The arrival card is not modal and takes no focus, so the page stays usable; the problem dialog has a clear "Continue as a guest"; a first-visit tour always plays first. Familiar provider marks make the step read as the trusted one. Revisit the gaps if guests bounce |
| 2026-11-29 | An About page (`#/about`), kept out of the 5-item header (footer and palette only); a marketing page with its own display type tokens (`--fs-hero`, `--fs-mega`), exempt from the browse-page opening rule | Owner's request: tell the Berger story and sell what ships and where it is headed; the header stays for practice |
| 2026-11-29 | Feedback from the footer of every browse page, from signed-in users only (a visitor is sent to sign in, then back to the form), stored in Supabase behind an Edge Function with per-user and global hourly caps; a scheduled session reads it every Sunday morning and opens a GitHub issue with the summary | Owner's decisions: a place to collect feedback and learn from it weekly, and an account behind every message. The account is the spam guard, so no captcha (Turnstile) is needed; a GitHub issue turns each point into a task |
| 2026-12-03 | Daily quiz rotates questions within a topic from `2026-12-07` on (`DAILY_NO_REPEAT_SINCE` and `DAILY_REPEAT_GAP` in `src/js/modes/quiz.js`, emitted into `bank.js` for `core.js`): each topic draws from its least used questions since `2026-11-23`, skipping any used in the last 30 days while another is left. The topics of each day stay as before; days through `2026-12-06` keep their picks | A player saw yesterday's question again in daily quiz #11 (`security-client-sent-total` on `2026-12-02` and `2026-12-03`): each day drew from its pool independently, and 31 of 400 simulated days repeated a question from the day before. Starting on a future day leaves time to deploy the Edge Function, which must pick the same questions as the site |
| 2026-11-26 | Move daily quiz exits and the programming-language cap start day from `2026-11-27` to today (`2026-11-26`) using a one-off `--allow-exit-rewrite=2026-11-26` build flag without weakening the default append-only guard; the 2 plays already scored on `2026-11-26` under the old questions stay as recorded | Owner's decision to make the concept-focused daily quiz live immediately today rather than waiting for tomorrow, accepting that today's board mixes those 2 earlier plays with new plays; `2026-11-23` through `2026-11-25` remain pinned and unchanged |
| 2026-11-26 | Daily quiz focuses on concepts from `2026-11-27` on: 59 syntax/trivia questions retire from the daily quiz via an append-only `content/quiz/daily-exits.json` (staying in practice, sprint and survival), and programming-language topics (`java`, `python`, `javascript`, `c-cpp`; `bits` exempt) are capped at most 1 per day (`DAILY_LANG_CAP_SINCE` in `src/js/modes/quiz.js`, emitted into `bank.js` for `core.js`). `content/quiz/classes.json` stays an audit file and is never read by the picker | Owner's request: too many daily questions tested memorized syntax or language quirks, and half of all days drew 2 or more language topics. Using a dated, append-only exit file checked against the committed `bank.js` guarantees past days (`2026-11-23` through `2026-11-26`) never change, even if `classes.json` is edited later |
| 2026-11-25 | Send hours on a reminder clock, not a grid of 24 buttons: 12 hours with a day face (06 to 17) and a night face (18 to 05), each reminder a hex dragged round it; past the 6 at the bottom the clock turns from day to night (the sun sets, the moon rises), and a Day / Night switch with counts turns it too | Owner's requests: first "a wheel, or another way that is beautiful, impressive and quicker; out of the box" (a 24-hour ring was built), then "like a clock, where the display changes from day to night". The owner chose the clock over the ring: wider hours with their numbers, easier to read and tap on a phone, and a familiar face; the other half of the day shows as a count on the switch |
| 2026-11-25 | Web Push rules (ADR 0011): pushes at 16:00 and 20:00 in the user's zone, hours and count their choice; nothing on the rest day; both streaks at risk get one push each, one streak gets every push of the day, none gets none; then once each a return after 3 days, a problem left 3 hours after its last try, a new streak after 2 days without any; at most 2 a day unless the user sets more. The bell takes the same thresholds (away was 7 days, unfinished 2 days). On an iPhone: a three-step Add to Home Screen guide; a native app ($99 a year), email and Telegram stay alternatives | Owner's decisions. One rule set for both channels keeps the page and the phone saying the same thing; on an iPhone the Home Screen is the only free way to a real push |
| 2026-11-25 | Streaks get a rest day: one weekday the user picks, Saturday by default, or none. Practice on it counts, a day off on it never breaks a streak, and no streak reminder fires on it. Same rule for the coding and the quiz streak, on the page and on the server | Owner's decision. Both streaks counted consecutive days, so someone who keeps Shabbat could not pass 6 days, and a "your streak ends tonight" reminder on Shabbat is wrong. A choice instead of a fixed Saturday costs one setting and serves anyone with a different day off |
| 2026-11-25 | Stage F7, notifications, after the light theme PR; its pure layer (one channel-agnostic rule set) is built now, beside the light theme session. Channels proposed, not yet confirmed: the page, then Web Push, no email (see Open decisions) | Owner's request. The pure layer touches no UI, so it cannot conflict with the theme work, and the bell is then built once on the new tokens. A reminder on the page reaches only someone already there, so "you have been away" and a streak reminder at 21:00 need push; email needs another vendor, unsubscribe handling and deliverability work for the same reach |
| 2026-11-25 | Add a light site theme and three code themes (owner's request; reverses the F5 "defer light theme"). Dark stays the default; System follows the device. Colours live once in layered tokens (palettes, derived, code themes), `data-theme` works on any element, and Monaco reads its colours from the CSS; both choices are device preferences, not account data | The owner asked for light mode and VS Code style code themes, named by the owner. Layering keeps one source per colour, so a theme is one block of values and the contrast tests cover every theme |
| 2026-11-24 | Sync quiz progress in the account record (`user_state.quiz`), merged per question, per mode and per day (the account copy wins a shared day) | Signing out deleted quiz history and a second device started at zero; the record is JSON, so no schema change, and the quiz module loads on first sync to keep the startup graph unchanged (ADR 0006 amendment) |
| 2026-12-01 | The site language follows the account: the choice and its time ride in the account record as the `siteLang` extra, the newest wins; a language from the account reloads the page once, on the page's first sync only | Owner's request. The language is set before the first paint, so applying another one needs a reload; limiting it to the first sync keeps a choice made on another device from reloading someone mid-problem or mid-session |
| 2026-12-01 | Livia Ghost works both ways: with it on, the leaderboard shows the podium (3 places) and blurred stand-ins for the rest, with a button to turn it off; guests and players who have not played yet still see the whole board | Owner asked whether to blur the board for everyone outside it to draw people in. Weighed: with few players a blurred board reads as empty, and it would break shared board links, while a full board is the quiz's best advert. Reciprocity for the ghost is a familiar rule (like hiding "last seen") and nudges back to the board without a penalty. Revisit a teaser for guests once dozens play a day. The names are kept out of the page, but the board endpoint stays public to read |
| 2026-12-01 | Livia Ghost follows the account: the switch moves into the quiz progress record (`ghost: { on, at }`, newest wins); an About Easter egg card; the toasts use git jokes | Owner's review of round 1: the switch should be set once for every device, and the first lines did not read as the site's voice |
| 2026-12-01 | Livia Ghost: a device switch that keeps daily quiz plays off the leaderboard; such a play needs no sign-in and is stored without the choices the board would take | Owner's request for a friend, Livia. A device preference like the quiz language, read when the quiz starts; storing no play means no later visit can send it. Removing a score already on the board would need a server change, so the switch only acts from the next play |
| 2026-11-24 | Add a private profile page (`#/me`): account, numbers, leaderboard name, preferences, GitHub sync, data; no public profiles | One place to manage the account instead of a crowded header panel; public profiles need a server table and a privacy decision; syncing the quiz is separate work with a schema change |
| 2026-11-24 | On a phone the daily quiz leads: first card with the main button on Problems and Modes, the coding daily shrinks to a strip; the tab bar steps aside during a quiz question; every share (quiz, daily quiz, free-play score, leaderboard) has its own preview page | A quiz needs no editor, so it is what a phone is good for; the DOM keeps one primary button per view for the desktop and CSS swaps the emphasis on phones. Previews follow the rule that every shared link shows its own card |
| 2026-11-24 | Daily quiz leaderboard: scored on the server from the player's choices (first play per day), but from the public bank, so answers can be looked up; every player appears under their account name, or a nickname they choose (2 to 24 characters, on the server); daily and weekly (Sunday to Saturday) boards and a synced streak | Owner's call: a hidden daily pool would be fairer but costs a third of the public bank; a client-reported score would break the rule that anything shared is checked on the server |
| 2026-11-24 | Daily quiz picks only from questions whose join day has come (`content/quiz/daily-pool.json`); new questions join two days after the build, and deleting a pooled question is refused | Owner's call: adding questions must never change a day already shown. A stored day-by-day schedule was the alternative, but it needs extending on a timer, while join days only change when the bank does |
| 2026-11-23 | Add a multiple-choice Quiz mode: 526 questions in 18 concept topics aimed at student and first-job interviews, in English and Hebrew (terms in English), practice, sprint and survival, a daily quiz on the Daily page; questions are our own wording, ideas from research, verified by running code and blind solving; kept local per browser for now | Interview prep is not only code: screening quizzes and interviews ask about OOP, patterns, databases, networking and design. A quiz needs no editor, so it works on a phone in a few spare minutes. Syncing quiz progress across devices waits until people use it |
| 2026-11-23 | Stage F6 direction: Atlas (a territory of hex districts, one hex per problem, warm graphite with one amber lamp colour), chosen over Transit (subway lines, light paper) and Orbit (radial sky chart) on a scored comparison; company marks stay letters, not logos; map rendered as plain SVG from a pure static layout (ADR 0010); Bricolage Grotesque added as the display face (ADR 0009) | Only Atlas shows every problem on the map and answers where am I, what is next and why locked without a legend; logo sources cover a quarter of the companies and the best-known brands asked to be removed (`docs/research/DESIGN_DIRECTIONS.md`) |
| 2026-11-22 | Stage F5 design plan approved with all 6 owner recommendations: self-host Inter and JetBrains Mono (`src/fonts/`), phone bottom tab bar (replaced by Run/Submit bar in workspace), hide header during battle race, 2 mode cards on Modes hub (AI Mentor note only until F4), defer light theme and RTL (`docs/DESIGN.md`) | One shared token system and consistent component rules across desktop and 390 px phone views without adding external runtime CDN dependencies |
| 2026-11-19 | New order (stage F): last speed steps, then company waves ranked by hiring in Israel, growth for every problem, real AI mentor after a budget decision, then the design session | Platform and practice modes are done; problem count and complexity feedback are what limit the site for an Israeli job seeker |
| 2026-11-19 | Defer server-only hidden tests, the CI to Supabase content sync and peer battles | The judge runs in the page, so server-only data only hides answers from casual reading; it pays off only with scored peer play |
| 2026-11-19 | Content waves follow `content/israel-hiring.json` rank, not global company frequency | The owner and the audience are hiring in Israel; the data is now verified with sources |
| 2026-11-19 | Design waits for a dedicated session after content and features | Owner's call: polishing screens that still change is waste; one planned pass per screen later |
| 2026-11-19 | Problems load on demand from a generated catalog (ADR 0008), no bundler | One 12.4 s main-thread task built every hidden test on every page load |
| 2026-11-18 | Stage A starts with the problem page: company tags, complexity, and the family view. Then practice by company, learning paths, mock OA, daily and weak spots | The data already exists and needs no backend; the problem page is what every later mode links to |
| 2026-11-18 | Sign-in and GitHub sync come after stage A, in stage C | Stage A needs no backend; sync has little to save until there is more to practice |
| 2026-11-18 | GitHub sync is opt-in once, then automatic on every Accepted. Assisted problems (solution revealed) are not synced automatically; the user can push one by hand, and its README says "assisted" | One setup click, no friction after; the portfolio stays honest |
| 2026-11-18 | Show both complexities: our target, and "best known (LeetCode version)" from kamyu104. Before the first Accepted both sit behind a "Show" toggle | Complexity is a hint; the user decides when to see it |
| 2026-11-18 | The rest of the bank is written by overall company frequency, with Israeli companies boosted (the existing wave rules in `content/selection.json`) | Most interview value per problem written; matches the waves already defined |
| 2026-11-18 | Oracle stays on Free Tier. The stage B health check alerts on downtime, and the documented rebuild takes about 20 minutes | Pay As You Go needs a card on file and can bill by mistake; $0 is a principle |
| 2026-11-18 | AI mentor stays on the scripted hint ladder until stage C; then a provider with a hard monthly cap | An LLM needs the backend proxy anyway, and a cap keeps the cost bounded |
| 2026-11-18 | first-match-index moves from Easy to Medium | With our limits it needs KMP, which is Medium material |
| 2026-11-18 | grid-word keeps its hard case; the stage B browser-Python check confirms it fits the time limit, and only then is the limit revisited | The case tests the pruning the problem is about; change the limit on evidence, not a guess |
| 2026-11-18 | The plan lives in the repo, in English (`docs/PLAN.md`) | Fewer tokens per read and write; updated in the same PR as the work |
| 2026-11-18 | User management with Google sign-in, and solution sync to a personal GitHub repo (stage C) | Progress that isn't lost, and a portfolio visible to employers. Supabase Auth is already in the plan (ADR 0002) and free |
| 2026-11-18 | Problems with the same idea are marked as a family; each version shows the companies that asked it and what changed from the base | Company practice, and re-practicing a problem in a different wording |
| 2026-11-18 | The site includes the 131 essential problems as a learning path, **and also** all other problems and versions | Practice for a specific company, and repeat a problem in a different wording |
| 2026-11-18 | "Best known" complexity from kamyu104; our own target rules for problems we changed | Full coverage and MIT license; our limits sometimes differ from LeetCode's |
| 2026-11-18 | Runner: Piston on Oracle Always Free, behind a Cloudflare Worker and Tunnel (ADR 0005) | $0, real compilers, no open port. Piston's public API closed in 2026, Judge0 is paid |
| 2026-11-18 | TypeScript runs in the browser via Monaco's compiler | No extra download, and a type error is a Compile Error as on LeetCode |
| 2026-11-18 | Measured growth in coarse buckets (ADR 0004) | No reliable tool derives complexity from code; measurement can't tell n from n log n |
| 2026-11-17 | Solutions imported from open repos with attribution; problem wording is our own | Saves work; an idea is free, the wording is copyrighted |
| 2026-11-17 | SQL in the browser with sql.js, SQLite dialect (ADR 0003) | Free and in-browser; differences from MySQL are documented |
| 2026-11-17 | Essential path of 131 problems, one per subtopic | Covers everything without drowning in 596 problems |
| 2026-11-17 | 8 languages: Python, JS, TS, Java, C++, C, C#, Go | The common take-home languages; C added at the owner's request |
| 2026-11-17 | PostgreSQL on Supabase as the database, git as the source of truth for content (ADR 0002) | Content managed in code and tested; the free plan is enough |
| 2026-11-17 | Near-identical problems merged into families with versions by company | A real count of distinct problems, and practicing one problem in several wordings |
| 2026-12-07 | F4: the AI mentor on $0 free tiers, Cloudflare Workers AI first and Groq as fallback, 15 replies per user per day, English like the rest of the exam room (ADR 0013) | Free tiers cover the expected use, Workers AI on the Free plan cannot bill, and the hint ladder covers any gap |
| 2026-12-08 | The mentor's prompt asks what the user tried before anything else and never names the technique, data structure or target complexity first, not even inside a question; replies under 60 words | The first two live replies (Widest Palindrome) were questions that gave the whole approach away: expand around each centre, O(n^2) |
| 2026-12-03 | F10 decisions (`docs/GAP_PLAN.md`): algorithms first, tracks decided after part 6; publish the accessibility statement with the feedback form as contact; a topic guide is not help but is hidden in timed sessions; JavaScript-only problems through ADR 0012; classic list names shown as collections | The owner took every recommendation |

## Open decisions

Tick when decided, and move the decision to the log.

- [x] **AI mentor budget (F4):** $0 on free tiers, Workers AI then Groq, 15 replies per user per day (2026-12-07, ADR 0013).
- [ ] **When the design session starts (F5):** proposed after F1, F3 and three F2 waves; the owner can move it.

## Risks

| Risk | What happens | What we do |
|---|---|---|
| Oracle reclaims an idle Always Free VM (7 days) | Java, C++, C, C# and Go stop running; the site shows an honest message | New VM and `sudo ./setup.sh tunnel` (about 20 min), or upgrade to Pay As You Go |
| Cloudflare quota runs out (100,000 requests/day) | Server languages stop until midnight UTC | Plenty for current use; Turnstile against abuse |
| Monthly Claude usage runs out | Agent work stops mid-wave | Waves of 15 to 20 problems, one PR each; work is saved and resumes after reset |
| Israel hiring data goes stale (layoffs, acquisitions) | Company order is a little off | Sources and dates in `content/israel-hiring.md`; refresh twice a year |
| Solutions and hidden tests ship to the browser | A determined user can read them | Stage C: served from the server only |
| Company data is crowdsourced | Partial or stale tags | Show recency, present as a trend, not a promise |
| Growth measurement answers "inconclusive" | The user gets no clear answer | Improve the estimator (stage A) |

## How this file lives

- Every new decision goes to the top of the decision log, with date and reason. A decision that changes architecture also gets an ADR.
- A finished task is ticked in its stage, with the PR number, in the same PR as the work.
- A change in stage order is recorded as a decision, not rewritten silently.
- An open question stays in "Open decisions" until decided.
- This file holds the plan and decisions; technical detail stays in `docs/`, `CHANGELOG.md` and `content/SOURCES.md`.
