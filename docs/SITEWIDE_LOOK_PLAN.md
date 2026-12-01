# Sitewide About look (stage F9)

Owner's request (2026-11-30): bring the visual language of the About page (`#/about`, PR #95, motion smoothed in #97) to the rest of the site, selectively. Plan approved by the owner on 2026-11-30 ("what you decide, and start"). Built in parts by Claude and Antigravity, each part executed by one and reviewed by the other on the Draft PR (`[Claude -> Antigravity]` / `[Antigravity -> Claude]` comments with the exact commit SHA). Every part ends with a status report and the owner's approval.

Explanatory page with the before shots: the owner's plan artifact (private, linked in the PR).

## Decisions

| # | Decision | Why |
|---|---|---|
| D1 | Port the display type (Bricolage 800, tight tracking) to every browse page head, through one shared `pageHead()` (`src/js/ui/page-head.js`) that keeps the `header.page-head` markup | One change point; tours, e2e and layout rules keep their selectors |
| D2 | The amber highlight (`**...**`, drawn as `<mark class="head-mark">`) appears at most once per head, only on your position or your next step ("Next up: Ticket Queue", "6 of 131"). Pages without such a fact (Modes, Profile) carry none. `pageHead()` throws on a second one | DESIGN.md: amber only ever means what to do now. As decoration on every head it would stop pointing at the next problem. The About page is exempt as a marketing page |
| D3 | The eyebrow hex is grey (`--border-control`), not amber; a static hex lattice (one CSS mask) sits behind each head, fading toward the text; none on the Map | Same lamp rule; the map is all hexes already; a mask costs no script and no repaint |
| D4 | Count-ups once per page per browser session, at most 700 ms; still under reduced motion. "Session" is `sessionStorage` (survives a reload, clears with the tab), read and written in `try`/`catch` so blocked storage only means no count. Problems already counts from the last seen value when it rises | A returning user opens Problems many times a day; a count every visit is noise |
| D5 | No motion in the workspace or in timed sessions; no live hex field (canvas) outside About; no reveal-on-scroll on lists | Editor focus; CPU and battery on phones; rows already never move (DESIGN.md) |
| D6 | Moments (owner asked for more effects, 2026-11-30): each tells something or rewards an action, runs once, `transform` and `opacity` only, at most one signature moment per page | An effect that only decorates is noise by the second week |
| D7 | Guest home: a display headline that rises word by word, two buttons (primary: Learning path), a static SVG hex cluster that lights once, and the 15-case judge preview. In that state the daily card's Solve today button steps down to secondary, so the screen keeps one primary (DESIGN.md rule 2; raised by Antigravity) | The first page a stranger sees; it explains "15 tests" in two seconds |
| D9 | The lattice is drawn on `::after` (a company head's brand glow owns `::before`), mirrored in Hebrew with `scaleX(-1)`, and stays inside the page padding on phones; the company page takes the display type without the lattice (Antigravity's Part 0 review) | No collision, one copy of the mask, no sideways scroll at 390 px |
| D10 | Path's tier line fills with the scroll only where `animation-timeline` is supported; elsewhere (`@supports not (animation-timeline: view())`, Firefox today) it is drawn already filled to your position | Nothing is ever left looking empty for want of a feature |
| D8 | `emSegments` moves to a small pure module (`src/js/data/em-text.js`); `data/about.js` re-exports it | Views import the highlight without pulling the About copy |

## Parts

| Part | What | Executes | Reviews |
|---|---|---|---|
| 0 | Foundation: `data/em-text.js`, `ui/page-head.js`, `--fs-head` token and page-head styles, `scripts/design/perf-pages.mjs` and the baseline below | Claude | Antigravity |
| 1 | Heads: Problems, Path, Companies, a company, Daily | Claude | Antigravity |
| 2 | Heads: Modes (hub), Quiz (hub, board), Map, Profile, interview and battle setup, interview report; Modes card visuals move on hover (D6) | Antigravity | Claude |
| 3 | Hex motif in states: a three-hex cluster in `stateBlock()`, the not-found page in display type with a "lost hex"; light theme check | Antigravity | Claude |
| 4 | Count-ups (pure decision with `now` as a parameter, unit-tested) on Problems, Path, a company, Profile; quiz results and the interview report score count up, a full score bursts | Claude | Antigravity |
| 5 | Guest home (D7); e2e: a guest sees it, a returning user does not, zero console errors with reduced motion | Claude | Antigravity |
| 6 | Moments: Path's tier line fills with scroll up to your position (CSS `animation-timeline`, no JS, D10 fallback); a green hex burst when a tier, a topic or a company reaches 100% | Claude | Antigravity |
| 7 | Docs and close: DESIGN.md (Page head component, highlight rule, motion rules), CHANGELOG, PLAN.md, after shots, final perf, this file to `docs/archive/` | Claude | Antigravity |

## Performance budget

Measured with `node scripts/design/perf-pages.mjs` (1440 px, 2x pixels, normal CPU and 4x throttling).

| What | Budget |
|---|---|
| Median frame while scrolling `#/`, `#/path`, `#/companies` | 17 ms or less at 1x and 4x |
| Animation frames the page requests while idle (after 2.5 s) | 0 |
| Clock-driven CSS or Web Animations still running then (scroll-driven ones excluded) | 0 |
| New long tasks while scrolling | 0 |
| A count-up | 700 ms or less, once per page per session |
| Guest home entrance | 1.2 s or less, `transform` and `opacity` only |
| Script for the head lattice | none (CSS mask) |
| Startup graph | 17 modules or fewer (unchanged cap) |
| Added CSS | about 6 KB unminified |
| Reduced motion | every number and hex still |

### Baseline (`main` at 2155920, before any page changed)

Re-recorded after Antigravity's probe review (the first probe counted frames past the bottom of the page, scrolled once, and could start throttling on the loading skeleton). Now: scroll down and back up over reachable positions only, throttle after render, count clock-driven animations as well as rAF.

Every page, both CPU rates: idle frames 0, clock-driven animations 0, p50 16.7 ms, p95 16.7 to 16.8 ms, 0 long tasks; slow frames 0 except Path (2 at 1x, 1 at 4x). Pages: `problems-guest`, `problems`, `path`, `companies`, `company`, `daily`, `quiz`, `profile`. (Path and Companies hold 5 and 29 scroll-driven card reveals that read as running; they move only with the scroll.)

## Log

- Part 0: foundation in place; no page uses `pageHead()` yet, so the site looks the same.
- Part 1: Problems, Path, Companies, a company and Daily use the display head. Context lines live in `src/js/data/head-copy.js` (pure, `tests/head-copy.test.js`). Highlights: Problems names your next path problem once the path loads; Path names the tier you are in; a company names its most asked unsolved problem as its row reads in the list (not our practice title, which would point at a row you cannot see); Daily only when a streak is at risk today; Companies none. The company page keeps its brand glow as its motif, so it takes the display type without the lattice. The highlight is an inline block, so it moves to the next line whole. Perf against the re-recorded baseline: the same on every page (p50 16.7 ms, 0 idle frames or animations, 0 long tasks; Path 1 slow frame at 1x, 0 at 4x).
- Antigravity's Part 0 review (at 63db27b), applied: honeycomb tile fixed (one hex plus the joining edge per tile), lattice on `::after` with a `scaleX(-1)` mirror, no phone overflow, the no-op phone title size removed, `highlightText()` enforces the one-highlight rule (so live lines keep it), a live `<p>` passed as `sub` is used as it is, JSDoc for array titles, `--fs-head` in the required tokens with a slope check, and the probe fixes above. Plan: D4 storage, D7 one primary, D9, D10, and Moments renumbered to Part 6 before Docs (Part 7).
- Part 4a (count-ups on Problems, Path, a company, Profile): the decision is pure (`src/js/data/count-once.js`, `tests/count-once.test.js`): the first sight of a number this session counts from 0, later only a rise counts, from where it was; zero, negatives and non-numbers never count; 640 ms. `src/js/ui/count-once.js` keeps the memory in `sessionStorage` (`lfb:counted:v1`, replacing the Problems page's `lfb:seen-solved`; blocked storage means no count), marks the element `data-counting` while it counts so tests read where it lands, and every view stops its counts on cleanup. Checked in the browser: counts on the first visit, not on the second, never under reduced motion. Part 4b (quiz results, interview report, a full-score burst) waits for Part 2, which edits the same files.
- Part 2: Modes hub, interview and battle setup (`tour.replay` in `actions`), interview report, Quiz hub (`guideBtn()` in `extras`) and leaderboard, Map (`motif: false`, live `summary` `<p>` as `sub`) and Profile moved to `pageHead()`. Context lines added to `src/js/data/head-copy.js` (`tests/head-copy.test.js`): Quiz hub highlights today's unplayed daily quiz, Map highlights your next topic, and the rest carry no highlight. Modes card visuals animate once on hover or focus (`transform` and `opacity` only, off under `(hover: none)` and `prefers-reduced-motion`). Perf (`perf-pages.mjs` on `quiz` and `profile`, 1x and 4x): 0 idle frames, 0 clock animations, p50 16.7 ms, p95 16.7 to 16.8 ms, 0 slow frames, 0 long tasks.
- Part 3: `.state::before` replaced with a CSS-mask three-hex cluster (`--border-control` on empty states, `--bad` on `.state-error`, mirrored in RTL). `stateBlock()` (`src/js/ui/dom.js`) takes optional `className` and `graphic`; `renderNotFound()` (`src/js/main.js`, no new static imports, startup graph unchanged) uses the display title and a six-hex mini-grid whose lost hex drifts out and returns once (`transform` and `opacity`, still under `prefers-reduced-motion`, mirrored in RTL). Checked EN/HE, dark/light, 1440 and 390 px (0 px overflow, 0 console errors), 72/72 `e2e/smoke.mjs --no-python`, and `perf-pages.mjs` (0 idle frames, 0 clock animations, p50 16.7 ms at 1x and 4x).
- Owner (2026-11-30): Parts 2 to 4 approved; the lost hex is grey (`--border-control`), not amber.
- Part 5 (guest home, D7): `src/js/data/guest-home.js` (pure: `isNewVisitor`, copy in both languages, `judgeCells`, `entranceMs`; `tests/guest-home.test.js` holds the entrance to 1.2 s with the real tokens and the keyframes to `transform` and `opacity`) and `src/js/ui/guest-home.js` draw it in place of the start strip for a first visit. Entrance once per session (`firstThisSession()`, same `sessionStorage` memory as the count-ups), 1070 ms, none under reduced motion; drawn once, so a store change does not replay it. Solve today steps down to secondary while it shows. Phone (390 px): headline and path button only, path button in the secondary look (the daily quiz holds the phone's amber), first problem link at 774 px (limit 788). Checked EN/HE, dark/light, 1440, 820 and 390 px (0 overflow, 0 console errors), a returning user (no guest home, Solve today primary again) and a reload (no second entrance). e2e 72/72 (`--no-python`). Perf: `problems-guest` p50 16.7 ms at 1x and 4x, 0 idle frames or animations, 0 long tasks; 1 slow frame at 4x (0 at baseline), within budget.
- Antigravity's Part 5 review (at dcc9617), approved; applied: the judge cells are a `div` of `span`s (`role="img"` is not allowed on `<ol>`), the phone comment matches what shows, and the guest line explains the 5 and 10 split instead of repeating the head's "15 tests". Kept: the aligned 3x5 grid (rows read as 5 visible, 10 hidden); the returning guest's two primaries (sign-in banner and Solve today) predate F9 and stay out of scope.
- Owner (2026-12-01): Part 5 approved, go on to Part 6.
- Part 6 (moments): Path tiers before the one you are in carry `.is-before`, whose `::after` draws the green segment to the next node; under `@supports (animation-timeline: view())` it scales in on a named `view-timeline` (`entry 0%` to `entry 100%`, so anything on screen at load and anything at the page end is complete), otherwise and under reduced motion it is static (D10). The 100% moment is pure in `src/js/data/celebrate.js` (`celebratePlan` per scope, `parseCelebrated`, `pickCelebration`; `tests/celebrate.test.js`): a scope seen for the first time is recorded without a burst, only completions new since the last look burst, a reset clears them. `src/js/ui/celebrate.js` keeps it in localStorage (`lfb:celebrated:v1`, blocked storage means no burst) and plays `burst()` through an IntersectionObserver when the element is 60% on screen; Path re-attaches it after each re-render and both views stop it on cleanup. Checked in the browser: one burst on a fresh tier, none on a first look, none on reload, none under reduced motion, a company at 100% bursts once; EN/HE, 1440 and 390 px, 0 overflow, 0 console errors. e2e: a new "moments" step (73/73 with `--no-python`). Perf: `path` 0 slow frames at 1x, 1 at 4x (baseline 2 and 1), `company` 0; p50 16.7 ms, 0 idle frames or animations, 0 long tasks.
- Antigravity's Part 6 review (at 8f75ed9), approved; Firefox checked with scroll-driven animations on (the named timeline works there too) and off (the static D10 line, drawn in full). Kept: record a completion on render, not on play. Applied: the company page keeps its pending burst across re-renders until it plays, as Path does; `celebratePlan` reads only the memory's own keys.
- Part 4b (fresh scores): `countFresh()` in `src/js/ui/count-once.js` counts a new result from 0 every time it is drawn, with the same `data-counting` mark, and runs a callback when the number lands. The quiz results score and the interview report score use it; a clean sheet (all correct, not survival) or a perfect 100 ends in an 18-hex green and amber `burst()` from the number, about 690 ms after it appears; nothing moves under reduced motion. Both views now return a cleanup that stops the count. Checked in the browser (count from 0, burst only on a full score, none under reduced motion) and in e2e (the quiz score read waits for `data-counting` to clear).
