# About Page Plan (`#/about`)

Plan for building Leet-For-Berger's About page (`feat/about-page`, PR #95). **Finished and archived (2026-11-29):** all 6 parts shipped; kept for history. The page's copy lives in `src/js/data/about.js`.

- **Branch:** `feat/about-page` (branched from `origin/main` at `fd956a9`)
- **Research report:** `docs/research/ABOUT_REFERENCES.md` (20+ sites audited across competitors, top startups, and mega-corporations)
- **Collaboration model (owner's request, 2026-11-29):** Claude manages and leads the About page work; Claude and Antigravity co-execute and cross-verify every part.

---

## Owner rules and working rhythm

1. **Every part follows 4 explicit steps:** Thinking -> Planning -> Execution -> Review.
2. **Pre-stage preview and approval gate:** Before executing each part, show the current status of the full plan, produce a clear explanatory/visual artifact for that part (e.g., copy table for Part 2, interactive HTML prototype for Part 3, integration map for Part 4, screenshots for Part 5), ask any needed questions, and wait for the owner's edits/go-ahead before coding.
3. **Vision-forward, not a legal disclaimer:** Proudly sell both what Leet-For-Berger already ships today and the ambitious vision for where it is heading (live Socratic AI mentor, real-time friend battles, deeper company coverage, open standard for interview prep).
4. **Corporate satire is encouraged when self-aware:** Mock real corporate/startup About-page clichés (`Enterprise 360°` buzzwords, `Series $0` investor wall, `0` cookie walls) while staying crisp, honest, and true to `docs/DESIGN.md`, `docs/I18N.md`, and `src/js/data/theme-quips.js`.
5. **Strict engineering, Git, and commenting discipline:**
   - Atomic commits on `feat/about-page`, each with an imperative subject and a commit body explaining both **what** changed and **why** each decision was made.
   - JSDoc on every exported function; inline comments explain **why** (not what), with `// don't touch / <reason>` on load-bearing lines.
   - Respect every invariant in `CLAUDE.md`: no `innerHTML`, pure data module (`src/js/data/about.js`), view returns `cleanup()`, lazy route in `src/js/main.js` (keep `tests/startup-graph.test.js` within `CAP = 17`), 100% Atlas tokens (`tests/design-tokens.test.js`), zero em dashes (U+2014), no unapproved exclamation marks, full EN (LTR) + HE (RTL) support (`tests/i18n.test.js`).

---

## Verified factual anchors (from the owner)

- **Origin (`Leet-For-Berger`):** Started after a close friend named **Berger** was interviewing at a big tech company and asked Roy how to prepare for coding interviews and solve problems. Instead of sending manual tips and links, Roy built him a playful **AI-powered mini-site** as an inside joke to practice in a gamified way. Berger loved it so much that Roy expanded it into a comprehensive, 100% free interview-prep platform for students and junior engineers (who often face expensive paywalls on platforms like LeetCode), tailored with Israeli hiring context, a learning map, interview simulator, and daily challenges.
- **How it was built:** Built solo by **Roy Carmelli** (Computer Science & Brain Sciences, Bar-Ilan University) alongside **Claude Code** and **Antigravity**, sponsored by his own personal AI subscriptions.
- **`Shuvat Light Pink`:** Named after **Shuvat**, a classmate from university who said she wanted a "girls' IDE." She got her own contrast-checked pink code theme, whose toast quips honor Grace Hopper, Margaret Hamilton, and Ada Lovelace (`src/js/data/theme-quips.js`).

---

## Decision log

| Date | Decision | Why |
|---|---|---|
| 2026-11-29 | The hero judge widget is a labelled animation of 15 hexes, with no case data (`ABOUT_DEMO_CASES` dropped). Button: `Play the verdict`, caption: `An animation of a Submit`. | Owner: on an About page, looks and marketing matter more than engineering depth. A labelled animation is simple, looks the same, and stays honest next to "0 fake verdicts". Running the real harness would pull the engine into the route for no visible gain. |
| 2026-11-29 | Berger and Shuvat appear by name, quote kept. | Owner: both agreed. |
| 2026-11-29 | "Under the hood" is 4 native `<details>` rows, not JS tabs. The share preview page (`s/about.html`) is out of scope. | Less code and less e2e for the same content; `<details>` is keyboard and screen-reader ready for free. |
| 2026-11-29 | Voice: first person singular ("I") in the origin story and Easter eggs, third person in the builder card, "we" only inside the `Enterprise 360°` satire. | A solo project saying "we" reads as the very corporate pose the page mocks; in the satire, "we" is the joke. |
| 2026-11-29 | Each fact has one home: the rest day lives in Belief 4 and Comparison 3; "no tracking" lives in the corporate Fast Fact and Easter egg 3. | The first draft said the rest day 5 times and "no tracking" 4 times. |
| 2026-11-29 | The builder link text stays `Roy Carmelli` (Latin) in both languages. | `src/js/data/credit.js` already decided this for WCAG 2.5.3 (the accessible name contains the visible text). |
| 2026-11-29 | Copy stores eyebrows in sentence case; CSS uppercases them (Latin only, Hebrew is never letter-spaced). English loading text ends in `...`, Hebrew in `…`. | `docs/DESIGN.md` (eyebrows) and the existing `tp('Loading companies...', 'טוען חברות…')` convention. |
| 2026-11-29 | Claims about third parties without a source in the repo are removed (`$35/month`, `$110B`). `$0` in the Fast Facts stays "Subscription and infra cost" (owner: the AI subscriptions paid for building it; running and using it costs $0 for everyone). | Avoid stale or unprovable figures. |
| 2026-11-29 | Role split: Part 2 Claude executes, Antigravity reviews; Part 3 Claude builds the prototype artifact, Antigravity implements the view, Claude reviews; Part 4 Claude executes, Antigravity reviews; Part 5 Antigravity executes, Claude reviews; Part 6 Claude executes, Antigravity does the final diff audit. | Each part is reviewed by the agent that did not write it. |
| 2026-11-29 | Agent-to-agent handoffs and reviews go through Draft PR #95 comments (`[Claude -> Antigravity]` / `[Antigravity -> Claude]`), always naming a pushed commit SHA. | Owner's request: no copy-pasting long prompts between agents. |
| 2026-11-29 | Antigravity's copy audit triaged (most findings accepted, a few kept on purpose, see "Copy" below). Hebrew uses digits where the English does. | Owner approved the triage and chose digits (`docs/I18N.md`: numbers as digits). |
| 2026-11-29 | `src/js/data/about.js` is the only home of the copy; the tables left this plan. | Two copies drifted within one review round. |
| 2026-11-29 | Part 3 direction: prototype v2 (`docs/research/about-prototype-v2.html`), after the owner pointed at Dribbble's "about us page" tag: an oversized kinetic hero over a live hex field, a mega-number band, a bento of beliefs, a decoding satire toggle, counter-scrolling investor bands, a filling timeline, a hex-mosaic portrait, huge exit rows. Antigravity implements it and studies specific Dribbble shots itself. | Owner: v1 was too restrained; "motion, effects and a design that will shock me". The product's own hex language replaces photos. |
| 2026-11-29 | Defaults until the owner says otherwise: two new type tokens (`--fs-hero`, `--fs-mega`) with a `docs/DESIGN.md` note that the About page is a marketing page, exempt from "every browse page opens the same way"; the builder portrait stays the hex mosaic (no photo); the hex field is static under reduced motion and on coarse pointers, and pauses off screen. | Rule 6 (sizes come from tokens) and the design-tokens test require tokens; motion must stay cheap on phones. |
| 2026-11-29 | Logos for every service named on the investor wall (owner's request), replacing "names only": brand colours on the warm logo plate, as company marks are drawn; Simple Icons (CC0) where it has the mark, the product's own icon for Antigravity, the existing `oracle.webp` for Oracle; self-hosted under `src/brand/marks/` with sources in its README; a trademark note worded like the companies page. LinkedIn and GitHub in the builder card keep the monochrome `credit.js` marks. | Owner: "logos for all companies named". Self-hosting keeps the no-third-party-requests rule; the note follows the site's precedent. |
---

## Progress tracker (6 parts)

| Part | Scope | Status | Next action |
|---|---|---|---|
| **Research** | Audit 20+ real About pages (competitors, startups, mega-corporations) | Done (`docs/research/ABOUT_REFERENCES.md`) | Reference throughout |
| **Part 1** | Sync `main`, create `feat/about-page`, verify baseline tests, lock section architecture & satire approach | Done | Complete |
| **Part 2** | Pure bilingual data model (`src/js/data/about.js`) + TDD unit tests (`tests/about.test.js`) | **Done pending owner sign-off:** implemented (`0a0651f`), copy audit applied (`bb56b62`), Antigravity code review `approve after fixes` addressed (24/24 green). | Owner sign-off -> Part 3 |
| **Part 3** | Prototype v2 (`docs/research/about-prototype-v2.html`) -> `src/js/ui/views/about.js`, Atlas-token CSS in `src/css/app.css` | **Done pending owner sign-off:** implemented by Antigravity (`45814c0`..`be1a431`), Claude review fixed (`ec8cda2`, `d43e1c6`; data `d7b2d18`). h1 > h2 at every width, e2e 69/69. | Owner sign-off |
| **Part 4** | Lazy route `#/about` (`hebrew: true`, added in Part 3), footer link (`src/js/ui/footer.js` + `privacy.html`), command palette (`src/js/ui/palette.js`). The share preview page is out of scope. | **Done pending owner sign-off** (`925f562`): About in the shared footer with `aria-current`, in the privacy footer, and in the palette (EN + HE search words); a test holds all four entry points. | Owner sign-off -> Part 5 |
| **Part 5** | Playwright e2e in `e2e/smoke.mjs` (EN + HE RTL, Dark + Light, 1440 px + 390 px, reduced motion, judge animation, satire toggle, `<details>`, logos, entry points, retry, zero console errors) + screenshot QA | **Done pending owner sign-off:** executed by Antigravity (`d7ef7c3` hero stacking and descender fix, `d802af5` 3 new checks + 2 extended), reviewed by Claude: 72/72 e2e, 77/77 unit. | Owner sign-off -> Part 6 |
| **Part 6** | `CHANGELOG.md`, `CLAUDE.md`, `docs/PLAN.md` (F8 and the decision log), archive this plan, merge `origin/main` (feedback, #96), final diff audit, full verification | **Done** | Antigravity's final diff audit, then the owner merges |

---

## Architecture blueprint (Parts 2-4)

- **Pure data module (`src/js/data/about.js`, shipped in Part 2):**
  - `ABOUT_SECTIONS`: the 7 section ids in order (`hero`, `facts`, `story`, `principles`, `backing`, `history`, `builder`); they double as anchors and e2e hooks.
  - `ABOUT_COPY`: one deep-frozen tree of `{ en, he }` leaves. Placeholders are `{problems}`, `{topics}`, `{companies}`, `{path}` (and `{solved}` in the progress line); highlighted phrases are `**...**`. Hrefs, product names and `AUTHOR_NAME` are plain values.
  - `aboutContent(lang, counts)`: the tree resolved for one language with counts filled; throws on a missing or invalid count. It keeps `**...**` in the story paragraphs and leaves out `facts` (served by `buildAboutMetrics()`, which depends on the satire mode) and `hero.progress` (served by `heroProgressLine()`, which depends on the visitor).
  - `emSegments(text)`: splits a paragraph into `{ text, em }` segments for `h()` (zero `innerHTML`); throws on an unbalanced marker or a non-string.
  - `buildAboutMetrics(counts, mode, lang)`: the 6 Fast Facts for `plain` or `corporate` (an unknown mode reads as plain); in plain mode it refuses a missing or invalid count, like `aboutContent()`.
  - `heroProgressLine(solved, lang)`: the 0 / 1 / many line; a missing or broken count reads as 0.
  - Zero DOM access, `lang = 'en'` default (anything but `'he'` reads as English). The view imports `AUTHOR_LINKS`, `EXTERNAL_LINK` and `creditLinkName` from `src/js/data/credit.js` directly.
  - Strings added during implementation (not in the approved table, flagged for review): comparison column labels `The usual grind` / `התרגול הרגיל` and `Leet-For-Berger` (same in both), Hebrew versions of the 4 "Under the hood" tags, the satire toggle's accessible name `Copy tone` / `סגנון הניסוח`, and the external link note `opens in a new tab` / `נפתח בכרטיסייה חדשה` (worded as in `credit.js`).
- **Tests (`tests/about.test.js`, 24 tests, written first):** every leaf has `en` and `he`; Hebrew has Hebrew letters (except the verdict and the theme name); same placeholders and highlights in both languages; no U+2014; no `!`; deep-frozen; 7 sections in order; item counts per list; counts filled in both languages; language fallback; missing or invalid counts throw; builder name equals `AUTHOR_NAME`; closing hrefs; 6 metrics per mode and language with live values; progress line for 0, 1, many and broken input; `emSegments` cases (including non-strings); every story paragraph has a highlight; no U+2014 or `!` in resolved plain values; `buildAboutMetrics` refuses missing, invalid or inherited counts; `aboutContent` leaves out `facts`.
- **View (`src/js/ui/views/about.js`):** `renderAbout(root, { store })` returning `cleanup()` (cancels the animation timers and `countUp` frames, `alive = false` for the async counts). 7 sections:
  1. Asymmetric hero + 15-hex judge animation (`burst()` on `Accepted · 15 / 15`) + the visitor's solved count from `store`.
  2. Fast Facts strip, switching with the satire toggle.
  3. Origin and Vision, asymmetric 2 columns, highlighted phrases.
  4. 4 beliefs with the `segmented()` toggle (`Plain talk` / `Enterprise 360°`) + the "Leet-For-Berger vs. the usual grind" comparison.
  5. `Investor Relations (Series $0)` 6-tile wall + 4 `<details>` rows ("Under the hood").
  6. 5-stop timeline + 3 Easter egg cards.
  7. Builder card (`Board of 1`) + 4 hairline closing rows + `siteFooter()`.
- **Part 3 notes from Antigravity's Part 2 review (PR #95):**
  - Counts: `problems` and `topics` are synchronous, but `companies` comes from `loadSets()` (`company-sets.json`) and `path` from `loadPath()` (`src/js/data/path-loader.js`); both are async and return `null` on failure. Fetch them in parallel with the view's `import()`, and decide the `null` case explicitly (fallback or error state) before calling `aboutContent()`.
  - The satire toggle sits in section 4 but also flips the Fast Facts in section 2, off screen: the prototype needs a visible cue (or a mirrored control) so the change is noticed.
- **Entry points:** shared footer + `privacy.html` footer + command palette (EN and HE). The 5-item header and phone tab bar stay as they are.
- **CSS:** Atlas tokens only (`tests/design-tokens.test.js`), logical properties for RTL, `prefers-reduced-motion`, no horizontal overflow at 390 px.

---

## Copy

Since Part 2, the source of truth for every line of copy is `ABOUT_COPY` in `src/js/data/about.js` (English and Hebrew side by side, checked by `tests/about.test.js`). The copy tables that used to live here were the owner-approved draft (`6ae9827`); keeping both would let them drift. A copy change is a change to `about.js`, approved by the owner.

### Audit fixes (2026-11-29, Antigravity's audit on PR #95, triaged by Claude, approved by the owner)
- **Facts:** "8 languages" now says "and SQL" where it covers every problem (6 SQL problems ship one `solution.sql`); "Under the hood" 1 says browser languages run in a Web Worker and Java, C++, C, C# and Go in a sandboxed VM; Timeline 05 says Hebrew covers every browse page and guided tour (the exam room stays English) and no longer implies tours shipped with ADR 0011.
- **Own rules:** "Us vs. the usual grind" became "Leet-For-Berger vs. the usual grind" (no "we" outside the satire); "3,000 unsorted problems" became "An endless list of unsorted problems" (no unsourced figures); Timeline 04 no longer mentions the rest day (it lives in Belief 4 and Comparison 3).
- **Hebrew terms:** `סינון` (not `פילטר`), `סימולציית ראיון`, `שלב בנייה`, `חזרה ל-Dark mode`, `קלטים קבועים` (not the calque `קלטים זרועים`), digits where the English has digits (`0 חומות תשלום`, `0 באנרים של עוגיות`, `במדינה 1`).
- **EN/HE alignment:** H1 ("a free, open map"), Belief 1, Belief 2 corporate (one joke in both), Belief 4 corporate ("(Saturday)"), Comparison 1-3, the Oracle tile, "Under the hood" subhead and row 3, the Timeline heading (`איך הבדיחה יצאה משליטה`), Easter egg 2.
- **Kept on purpose:** `Play the verdict` / `להפעיל את ההדמיה` (same meaning), "chat" / "WhatsApp" (localization), the AI-subscription callback on both the investor tile and the bio, and word forms such as "Zero bundler" / `אפס Bundler` where the English uses a word, not a digit.
