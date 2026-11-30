# Sitewide About look (stage F9)

Owner's request (2026-11-30): bring the visual language of the About page (`#/about`, PR #95, motion smoothed in #97) to the rest of the site, selectively. Plan approved by the owner on 2026-11-30 ("what you decide, and start"). Built in parts by Claude and Antigravity, each part executed by one and reviewed by the other on the Draft PR (`[Claude -> Antigravity]` / `[Antigravity -> Claude]` comments with the exact commit SHA). Every part ends with a status report and the owner's approval.

Explanatory page with the before shots: the owner's plan artifact (private, linked in the PR).

## Decisions

| # | Decision | Why |
|---|---|---|
| D1 | Port the display type (Bricolage 800, tight tracking) to every browse page head, through one shared `pageHead()` (`src/js/ui/page-head.js`) that keeps the `header.page-head` markup | One change point; tours, e2e and layout rules keep their selectors |
| D2 | The amber highlight (`**...**`, drawn as `<mark class="head-mark">`) appears at most once per head, only on your position or your next step ("Next up: Ticket Queue", "6 of 131"). Pages without such a fact (Modes, Profile) carry none. `pageHead()` throws on a second one | DESIGN.md: amber only ever means what to do now. As decoration on every head it would stop pointing at the next problem. The About page is exempt as a marketing page |
| D3 | The eyebrow hex is grey (`--border-control`), not amber; a static hex lattice (one CSS mask) sits behind each head, fading toward the text; none on the Map | Same lamp rule; the map is all hexes already; a mask costs no script and no repaint |
| D4 | Count-ups once per page per browser session, at most 700 ms; still under reduced motion. Problems already counts from the last seen value when it rises | A returning user opens Problems many times a day; a count every visit is noise |
| D5 | No motion in the workspace or in timed sessions; no live hex field (canvas) outside About; no reveal-on-scroll on lists | Editor focus; CPU and battery on phones; rows already never move (DESIGN.md) |
| D6 | Moments (owner asked for more effects, 2026-11-30): each tells something or rewards an action, runs once, `transform` and `opacity` only, at most one signature moment per page | An effect that only decorates is noise by the second week |
| D7 | Guest home: a display headline that rises word by word, two buttons (primary: Learning path), a static SVG hex cluster that lights once, and the 15-case judge preview | The first page a stranger sees; it explains "15 tests" in two seconds |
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
| 7 | Moments: Path's tier line fills with scroll up to your position (CSS `animation-timeline`, no JS); a green hex burst when a tier, a topic or a company reaches 100% | Claude | Antigravity |
| 6 | Docs and close: DESIGN.md (Page head component, highlight rule, motion rules), CHANGELOG, PLAN.md, after shots, final perf, this file to `docs/archive/` | Claude | Antigravity |

## Performance budget

Measured with `node scripts/design/perf-pages.mjs` (1440 px, 2x pixels, normal CPU and 4x throttling).

| What | Budget |
|---|---|
| Median frame while scrolling `#/`, `#/path`, `#/companies` | 17 ms or less at 1x and 4x |
| Animation frames the page requests while idle (after 2.5 s) | 0 |
| New long tasks while scrolling | 0 |
| A count-up | 700 ms or less, once per page per session |
| Guest home entrance | 1.2 s or less, `transform` and `opacity` only |
| Script for the head lattice | none (CSS mask) |
| Startup graph | 17 modules or fewer (unchanged cap) |
| Added CSS | about 6 KB unminified |
| Reduced motion | every number and hex still |

### Baseline (Part 0, before any page changed)

Every page, both CPU rates: idle frames 0, p50 16.7 ms, p95 16.7 to 16.8 ms, 0 slow frames, 0 long tasks (`problems-guest`, `problems`, `path`, `companies`, `company`, `daily`, `quiz`, `profile`).

## Log

- Part 0: foundation in place; no page uses `pageHead()` yet, so the site looks the same.
- Part 1: Problems, Path, Companies, a company and Daily use the display head. Context lines live in `src/js/data/head-copy.js` (pure, `tests/head-copy.test.js`). Highlights: Problems names your next path problem once the path loads; Path names the tier you are in; a company names its most asked unsolved problem as its row reads in the list (not our practice title, which would point at a row you cannot see); Daily only when a streak is at risk today; Companies none. The company page keeps its brand glow as its motif, so it takes the display type without the lattice. The highlight is an inline block, so it moves to the next line whole. Perf unchanged from the baseline (p50 16.7 ms, 0 idle frames, 0 long tasks; one slow frame of 302 on Problems at 4x).
