# Design system: Atlas

Direction (stage F6, `docs/research/DESIGN_DIRECTIONS.md`): **a territory you light up.** The curriculum is a map of 26 topics in six tiers; every problem is a hex; solving one lights it. The hex is the unit everywhere: on the map, as the status mark in lists, as a day in the daily calendar, as a test case in the verdict, as the company mark and the logo. The ground is warm graphite (warm paper in the light theme, see Themes). Status is told by plain colours (the owner asked for success and failure at a glance): **green** solved, a **green ring** solved with help, **coral** tried and not solved yet, **grey** not started. There is one lamp colour, **amber**, and it only ever means **what to do now**: your next problem, the primary action, where you are.

Everything lives in [`src/css/app.css`](../src/css/app.css): tokens at the top (theme-independent tokens in `:root`, then the colour theme layers, see Themes), component rules below, view rules last. Component rules never use a literal colour, font size, radius, shadow or duration; `tests/design-tokens.test.js` enforces contrast, the type floor and token use.

Replaces the F5 "quiet instrument" system (`docs/archive/DESIGN_PLAN.md`, kept for history). What F5 got right stays: one primary per screen, 44 px touch targets, a 12 px floor, state never shown by colour alone, filters as chips, scopes as segmented controls.

## Tokens

### Surfaces and lines

| Token | Value | Use |
|---|---|---|
| `--bg` | `#100f0d` | Page ground, code |
| `--panel` | `#171512` | Cards, panels, header, dialogs |
| `--panel-2` | `#1e1c18` | Inset blocks, hover, map districts |
| `--panel-3` | `#27241f` | Selected, pressed, tags, company tiles |
| `--panel-hover` | `#312d27` | Hover on secondary buttons |
| `--scrim` | warm black, 72% | Behind dialogs and the palette |
| `--border` | `#2c2823` | Decorative hairlines |
| `--border-strong` | `#3d3831` | Card and dialog edges |
| `--border-control` | `#6f675b` | Inputs, chips, segmented (at least 3:1 on every surface) |

### Ink

| Token | Value | Contrast |
|---|---|---|
| `--text` | `#f2ece2` | at least 12:1 on every surface |
| `--text-2` | `#cbc2b5` | at least 8:1 |
| `--muted` | `#a1988a` | at least 4.9:1 on `--panel-3` (AA everywhere) |

### Lamp and semantics

| Token | Value | Meaning |
|---|---|---|
| `--accent` | `#f3a93c` | The next problem (its ring), the primary action, the current position, the streak. Never a status. |
| `--accent-hover`, `--accent-ink`, `--accent-soft`, `--accent-line`, `--accent-glow`, `--accent-dim` | | Hover, ink on amber, tints, the assisted (solved with help) hex |
| `--accent-text` | `--accent` | Amber as text (4.5:1). The lamp itself on graphite; a darker amber on paper, where the lamp as a fill and ring stays bright with dark ink. |
| `--focus` | `#ffc874` | Keyboard focus ring, everywhere |
| `--ok`, `--bad`, `--warn`, `--info` (+ `-soft`) | green, red, yellow, blue | Test results, errors, warnings, informational marks (the IL mark). Never decoration. |
| `--bad-solid` / `--bad-ink` | `#c63a2c` / white | Danger buttons (5.1:1) |
| `--easy`, `--medium`, `--hard` | green, gold, red | Difficulty, always with pips and the word |

Selection is shown by an outline and a check mark, not by amber fill alone.

### Status

| Token | Value | Means |
|---|---|---|
| `--hex-solved` | `--ok` (green) | Solved: hexes, progress fills, a day you solved something, a company's fill |
| `--hex-assisted` | green, drawn as a ring | Solved with help (after Reveal) |
| `--hex-tried` | `#d9634f` (coral) | Tried and not solved yet |
| `--hex-new` | `#2d2a24` | Not started |

Difficulty moved off the status colours so the two never read alike: `--easy` teal `#3ec5b4`, `--medium` gold, `--hard` rose `#ff6b94`, always with pips and the word.

**Rest day** (owner's decision): the weekday the user picks on the profile, Saturday by default, or none. A day off on it never breaks a streak. In the calendars (the Daily page, the daily card's week) its hex carries a `--muted` dot, so it reads apart from a missed day and from the days to come; the legend and each cell's name say "rest day". The streak chip says "today is your rest day" instead of asking for a solve.

### Type

| Token | Font | Role |
|---|---|---|
| `--display` | Bricolage Grotesque (ADR 0009) | Page titles, verdicts, district names, big numbers. 13 px and up. |
| `--font` | Inter | Interface and reading text |
| `--mono` | JetBrains Mono | Code, counts, eyebrow labels, key hints |

Scale (px): `--fs-xs` 12 (floor), `--fs-sm` 13, `--fs-md` 14 (15 on touch), `--fs-lg` 16, `--fs-xl` 20, `--fs-2xl` 26, `--fs-3xl` 34, `--fs-display` 48. Marketing display tokens (fluid): `--fs-mega` `clamp(34px, 4.2vw, 64px)` (section headings), `--fs-hero` `clamp(42px, 5.6vw, 86px)` (editorial hero headline, mega metrics, and display motifs), and `--fs-head` `clamp(34px, 3.6vw, 52px)`, the browse-page title (never larger than `--fs-mega`; `tests/design-tokens.test.js`). Line heights: `--lh-tight` 1.1 (display), `--lh-snug` 1.3, `--lh-body` 1.6. Display tracking -1.5% to -3%, only at 20 px and up. Eyebrows: mono, 12 px, uppercase, `--track-label`.

### Space, radius, elevation, size

- Spacing on a 4 px base: `--s-1` 4 to `--s-8` 64. Inside a component 8 or 12; between components 16 or 24; between sections 32 or 48.
- Radii: `--r-tag` 4 (tags, kbd), `--r-sm` 8 (controls), `--r-md` 12 (cards, rows), `--r-lg` 18 (panels, dialogs, the map), `--r-pill`.
- Elevation: `--shadow-1` (popovers, tooltips), `--shadow-2` (dialogs, palette, toasts), `--shadow-lamp` (the one lit element on a screen, sparingly).
- Controls: `--ctl-sm` 30, `--ctl-md` 38, `--ctl-lg` 46; under `pointer: coarse` sm and md become 44.
- Layout: `--page` 1180, `--page-wide` 1560 (map), `--page-narrow` 720 (reading, states), `--header-h` 56, `--tab-bar-h` 60. `--hex` is the shared hexagon clip path.

### Motion

| Token | ms | For |
|---|---|---|
| `--t-instant` | 90 | Row hover, tab highlight |
| `--t-fast` | 140 | Buttons, chips, borders |
| `--t-base` | 220 | Panels, dialogs, toasts, page entrance |
| `--t-slow` | 360 | District entrance, progress fills |
| `--t-stage` | 600 | One signature moment (unlock, first solve) |

Easing: `--ease` (out, default), `--ease-in-out` (things that move across the screen), `--ease-spring` (dialogs, toggles; a small overshoot). The same values are exported from `src/js/ui/motion.js` for script-driven animation.

## Language and direction

Owner's request (2026-11-26): the site in Hebrew, right to left, with the problems always in English (`docs/I18N.md`). A language button sits in the header before the search, beside the sun/moon: a short mark of the other language in that language ("עב" / "EN"), and on a phone at 420 px and below it moves into the account sheet with its full word, like the theme switch. Layout rules use logical properties (`margin-inline-start`, `inset-inline-end`, `text-align: start`), so every screen mirrors on its own; physical `left` / `right` remain only for positions computed in pixels and `left: 50%` centring. Inside a Hebrew page, code, the map canvas and the reminder clock stay left to right. The exam room (the problem screen and timed sessions) is English and left to right on any site language.

## Themes

Owner's request (2026-11-25): a light theme for the whole site, and code themes for the editor, as in VS Code. Only colours change between themes; every meaning stays (green solved, coral tried, amber what to do now), and both site themes pass the same contrast checks.

**Site theme**: Dark (the default), Light, **Shuvat** (owner's request: the pink editor grown into the whole site), or System (follows the device, live; never Shuvat). Profile (Appearance), the command palette ("Theme: ..."), or the **sun/moon switch** (owner's request): one click switches light and dark and saves that choice (Shuvat counts as paper: it offers dark). It is the first control in the header, a ghost icon button whose icon is the theme a click gives and whose name says so ("Switch to light theme"; no `aria-pressed`, which would draw it filled in one theme only). At 420 px and below the header keeps its room for the page title (an e2e rule), so the same switch, with its words, sits in the account sheet above "Profile and settings". One factory makes both (`lfbTheme.button()` in `theme-boot.js`). A device preference (`lfb:theme`), not account data. `src/js/theme-boot.js`, a classic script in the `<head>` of every page before the stylesheet, sets `data-theme` on `<html>` before the first paint and keeps the browser bar (`theme-color`) on `--bg`.

**Code theme** (the editor only): Match site (the default), **Dark Berger**, **Berger Light**, **Shuvat Light Pink** (the owner's easter eggs), **Midnight Berger**, **Terminal Berger**, **High Contrast Berger** and **Berger Mint** (named in the same pattern: a dark theme is "X Berger", a light one "Berger X"). Ids are saved per device and never change; only labels do. Profile, the workspace toolbar (next to the language; not on a phone, where the editor needs the height) or the palette ("Code theme: ..."). A device preference (`lfb:code-theme`). Match site shows Dark Berger on the dark site, Berger Light on the light one and Shuvat Light Pink on Shuvat; a chosen theme stays whatever the site does, so a pink editor can sit on a dark page.

**Theme quips** (owner's request, every line approved by the owner): a switch the user makes answers with a toast. Dark to light teases ("Light mode? Who hurt you.") with a ghost "Back to dark" button that switches back without a second line; light to dark approves; System and each code theme have their own (the pink theme's lines honour Grace Hopper, Margaret Hamilton and Ada Lovelace). Lines rotate at random and never repeat back to back; a new switch replaces the last one's toast. Never for a switch the device makes on System, never inside a session. Lines and rules in `src/js/data/theme-quips.js` (pure, `tests/theme-quips.test.js`); `ui/theme-quips.js` listens for `theme:chosen` and loads after the first page.

**Each colour is written once.** The colour tokens come in three layers in `app.css`:

1. **Palettes**: the raw colours. Dark in `:root, [data-theme='dark']`; `[data-theme='light']` and `[data-theme='shuvat']` each replace every one of them. A component rule for paper themes names both: `:is([data-theme='light'], [data-theme='shuvat'])`. Each palette also holds its code theme's syntax colours (`--code-comment`, `--code-keyword`, ...).
2. **Derived** (`:root, [data-theme], [data-code-theme]`): tints (`color-mix` of the palette colour: `--accent-soft` 13%, `--accent-line` 42%, `--accent-glow` 32%, `--ok-soft`, `--bad-soft`, `--warn-soft` 13%, `--info-soft` 12%, `--solved-soft` 16%), status aliases (`--hex-solved`, `--hex-assisted`, `--shadow-lamp`) and the editor's surfaces (`--code-bg` is `--panel`, `--code-line` is `--panel-2`, `--code-cursor` is `--accent`, ...). Re-declared on any themed element, so they follow the palette active there.
3. **Code themes**: a code theme that is not a site palette (`[data-code-theme='shuvat-light-pink']`) replaces the `--code-*` tokens only.

`data-theme` works on any element, not just `<html>`. The editor host carries its own `data-theme` and `data-code-theme` (`ui/editor.js`), and Monaco gets its theme by reading the `--code-*` tokens back from the host (`monacoTheme` in `data/themes.js`): no colour is written in JavaScript. Adding a code theme is a block of `--code-*` tokens in layer 3 and an entry in `CODE_THEMES`.

`tests/design-tokens.test.js` holds this in place: the light and Shuvat palettes name exactly the dark palette's tokens (a forgotten one would show dark on paper), derived tokens only derive, every code theme sets every code token as a `#rrggbb` colour (Monaco takes no other), and every theme passes the contrast checks: text 4.5:1 on every surface, controls, focus and the lamp as a mark 3:1, syntax, active line number and bracket pairs 4.5:1 on the code background, line numbers and cursor 3:1.

### Light palette

| Token | Value | Note |
|---|---|---|
| `--bg` / `--panel` / `--panel-2` / `--panel-3` / `--panel-hover` | `#e8e2d6` / `#f1ece2` / `#e5ded1` / `#dbd2c3` / `#d1c7b6` | Warm, soft paper; cards are lighter than the ground but nothing is white (owner: the first light theme was too bright). The brightest surface, the cards and the editor, sits at relative luminance 0.84, not 0.97 |
| `--border` / `--border-strong` / `--border-control` | `#d6cdbe` / `#c3b7a3` / `#7f7462` | Control edges 3:1 or more |
| `--text` / `--text-2` / `--muted` | `#201b14` / `#433b30` / `#5c5244` | Muted at least 4.5:1 on `--panel-3` |
| `--accent` / `--accent-hover` / `--accent-ink` / `--accent-text` / `--focus` | `#b56d00` / `#c97e10` / `#1d1203` / `#7f4b00` / `#9a5a00` | Bright lamp with dark ink; darker amber as text and focus |
| `--ok` / `--bad` / `--warn` / `--info` | `#17683c` / `#992d20` / `#7a5800` / `#28569e` | Darker, so they read as text on paper; `--bad` also on a secondary button and its hover (a destructive action) |
| `--easy` / `--medium` / `--hard` | `#0a6a5f` / `#715800` / `#ad1f4d` | Same hues as dark |
| `--hex-new` / `--hex-locked` / `--hex-tried` | `#d8cfbf` / `#e2dbcf` / `#d9634f` | |
| Shadows | warm brown at 6% to 38% | Black shadows read as dirt on paper |

### Shuvat palette

| Token | Value | Note |
|---|---|---|
| `--bg` / `--panel` / `--panel-2` / `--panel-3` / `--panel-hover` | `#f6cfe1` / `#fce1ed` / `#f8d5e5` / `#f3c6db` / `#ecb4ce` | Real pink, not a grey tint (owner: the first cut read too grey); cards at relative luminance 0.81, softer than the light palette |
| `--text` / `--text-2` / `--muted` | `#2e0a1f` / `#4f1f3d` / `#6a3054` | Plum ink |
| `--accent` / `--accent-ink` / `--accent-text` / `--focus` | `#d93c7c` / `#170209` / `#9a0f4d` / `#a5105a` | A raspberry lamp with dark ink; it sits in the narrow band where dark ink reads on it at 4.5:1 and it reads on the ground at 3:1 |
| `--ok` / `--bad` / `--warn` / `--info` | `#8e1a7e` / `#9c0c2a` / `#8d3517` / `#5236a8` | No greens (owner's request): solved and Accepted are orchid, wrong answers crimson, info violet |
| `--easy` / `--medium` / `--hard` | `#6233a3` / `#94365c` / `#6c0c30` | Purple, dusty rose, wine: apart in hue and lightness, and from the lamp |
| `--hex-tried` | `#f08a8a` | A light coral pink, lighter than the raspberry lamp's ring |
| Logo | `--accent` and `--text` | The header mark's fills are attributes; one CSS rule for Shuvat outranks them. The favicon stays amber |

### Code themes

| Theme | Surface | Keyword / string / type / comment |
|---|---|---|
| Dark Berger | the dark palette | `#e59a7f` / `#aac98e` / `#93c1d4` / `#8a8174` |
| Berger Light | the light palette | `#9a361c` / `#376a1c` / `#1a5c79` / `#6b5f4e` |
| Shuvat Light Pink | `#fff3f8`, ink `#4a2238`, cursor `#e0457f` | `#c2185b` raspberry / `#23735f` mint / `#7440ad` lavender / `#8b5a72` |
| Midnight Berger | navy `#161b29`, ink `#d6deeb`, cursor `#ffcb6b` | `#c792ea` / `#c3e88d` / `#82aaff` / `#8490ad` |
| Terminal Berger | black-green `#0b120c`, phosphor ink `#b8f2b8` | `#7dff7d` / `#e6ff9e` / `#8ce8ff` / `#76a679` |
| High Contrast Berger | black `#000000`, white ink, yellow cursor | `#ffd400` / `#9ef0a0` / `#6fdcff` / `#c8c8c8` (text and line numbers at 7:1 or more, WCAG AAA, held by the test through `contrast: 7` on the theme; in practice 9.9:1 and up) |
| Berger Mint | sage `#e9f1eb`, ink `#1c2b23` | `#9c2c55` / `#2d6528` / `#1b5783` / `#5a7163` |

## Components

| Component | Job | Rules |
|---|---|---|
| Button | Does something | Primary (amber), secondary, ghost, danger; sm, md, lg, icon. One primary per screen. `<button>`, or `<a>` when it navigates. Press: 1 px down, 98.5% scale. |
| Chip | Toggles a filter | Pill, control border, `aria-pressed`; selected = amber outline + soft fill + check mark. A disclosure chip (`aria-expanded`) shows a chevron. |
| Segmented | One of several views | Rectangular track; Map / List, Status / Difficulty / Company, Hiring / Top / All. |
| Tag | Static label | 4 px radius, no border; `tag-muted` outlined, `tag-live` green, `tag-lamp` amber. Never clickable. |
| Difficulty | Easy / Medium / Hard | Three pips (1, 2 or 3 filled) + the word in the semantic colour. Reads without colour. |
| Status hex | A problem's state | Hex mark: grey (not started), coral (tried), green (solved), green ring (solved with help); an amber ring marks your next problem. Always paired with a word or an accessible name. |
| Company mark | Identifies a company | The company's logo on a warm light tile (`--logo-plate`), so brand colours read on the dark ground; an app-icon logo fills the tile; a company with no good logo gets its two-letter monogram on the same tile. A blue corner dot for major Israeli presence, an outer ring for tier-1 companies. Large with a faint glow in the brand's colour on a company page, small in the interview picker, the map's problem card and its company header; at text size (`miniLogo()`, 20 or 16 px) in the command palette and in front of a name in a problem's company chips, where a chip is a link to the company's page when it has one. The company list's views: Hiring in Israel (the default), Jobs in Israel (companies whose page links to their job search in Israel, with a line saying the search shows what is open now), Top in Israel, All; two rows on a phone. A company page's header carries its Israel badge and, beside it, a secondary button to the company's jobs: "Jobs in Israel" (its own job search filtered to Israel) for a company that hires engineers in Israel and has one, else "Careers site" (new tab, "opens in a new tab" in its name); stacked on the right on a laptop, side by side under the name on a phone. Where logos are not loaded, the hex monogram (its fill is progress). Logos come from `scripts/content/fetch-logos.mjs` (owner's decision, DESIGN_DIRECTIONS.md). |
| Hints | Opens help one step at a time on the problem screen | A collapsed `details.problem-hints` under the title, styled like About this problem; its summary counts what is open ("Hints · 2 of 5 open"). Opened steps stay as a list ("Topic:", "Hint 1:"), and one secondary small button opens the next. In sessions, on today's unsolved daily and in practice from a company's list (`#/problem/<id>/company`) until solved, the topic tags and the map crumb are hidden and "Show the topic" is the first step; an interview says what a hint costs under the button. Never in a battle. Logic in `src/js/data/hints.js` (pure). |
| Card | Groups content or is one link | Whole card is one `<a>` or `<button>` when clickable. No card in a card. |
| Table / list row | Lists of problems | Status first column, title link stretched over the row (`.row-link`), 48 px rows; stacked two-line rows under 640 px. |
| Progress | How much is done | 6 px bar with an amber fill that grows once; the text beside it carries the number. |
| Dialog | Confirms a destructive or irreversible step | Native `<dialog>`, title is the question, the confirm button repeats the verb. |
| Offer | Asks a guest to sign in, a member to turn on reminders | Owner's request (get guests into an account as early as possible), the one exception to dialogs being for decisions: a native modal `<dialog>` in the middle of the screen (a sheet from the bottom on a phone), so it is seen. A guest meets three: the **arrival card** (a small, non-modal card in the inline-end corner, above the tab bar on a phone, 1.2 s after a page settles; takes no focus, its X or Escape closes it; once per visit and at most every 12 hours; never on a problem, the profile or a session), the **problem dialog** (when a problem opens, after the editor appears; at most every 4 hours; "Continue as a guest" closes it) and the **after-practice dialog** (1.4 s after an Accepted practice solve, after the burst, or when a quiz finishes; at most 6 times, a day apart). The sign-in dialogs open with the lamp hex and a mono eyebrow ("Free account") under a soft amber glow, a display title, one line, what an account gives (four lines on a `--panel-2` inset, each led by a small green hex), the providers' buttons stacked at full width (Google first, focused), a padlock line on why it is safe with the Privacy Policy, then the ghost way out. A page's first-visit tour always plays before an offer. Reminders: right after a sign-in an offer started, and after practice for a member without them at most 4 times, a week apart; never once the browser refused notifications (that refusal is final, ADR 0011). "Turn on reminders" asks for permission from that tap and turns on the defaults (16:00 and 20:00, every kind), then sends a test. On an iPhone in Safari it opens the profile's Home Screen guide. The **daily quiz results** offer it in place instead of the dialog: under the score, "Next quiz in ..." and a secondary "Remind me tomorrow" with one hint line (the same tap rules), which becomes a green "Reminders are on" status line; not rationed, since it asks for nothing until tapped. The **banner** at the top of the Problems page offers the same until it is done (reminders for a member, sign-in for a guest with progress): a soft amber card with the lamp hex and a secondary button (the page's one primary stays the step to take now: Solve today, or the guest home's path); its X hides it for a week. Rules and copy in `src/js/data/nudges.js` (pure), the UI in `src/js/ui/nudges.js`. |
| Sign-in buttons | Every place a guest can sign in | `providerButtons()` in `src/js/ui/auth-buttons.js`: the providers' own buttons, so the step reads as the familiar one. Google's light button per its branding guidelines (white, `#747775` edge, the four-colour G, "Continue with Google"), GitHub's dark button with its mark; the same in every theme (`--brand-*` tokens, the one place brand colours fill a control). Google first. Stacked at full width in dialogs (46 px), side by side with the short names in the arrival card, the profile and the quiz board. Marks are inline SVG (no third-party request), `aria-hidden`; the words name the button. Used by the offers, the account panel, the profile, the daily quiz board (after a guest plays) and the feedback dialog. |
| Toast | Confirms something that already happened | Top centre, hex marker in the semantic colour, `role="status"`. Never the only place a result appears. At most one small ghost action after the text ("Back to dark"); it closes the toast. |
| Reminders bell | What needs you now (stage F7) | A ghost icon button in the header, left of the account; its count is a small amber pill and its name says it ("Reminders, 2 due"). Opens a panel like the account panel (a sheet on a phone): each reminder is a card with a hex mark (amber for a streak or a new one, coral for a problem left, grey for a return), its title, one line, a secondary button that goes there and Dismiss. An urgent streak (the last 4 hours) gets an amber edge; the time left is in the text. Never a toast. Settings on `#/me`. On a phone the bell shows only while something is due, and under 420 px it takes the streak chip's place. |
| Notifications on this device | Turns push on per device (ADR 0011) | In the Reminders section of `#/me`: a card with a bell tile, the title, one status line that always says what is true (off, on and where else, blocked, signed out, no Web Push here) and a large switch; on, its edge and tile light amber, and a ghost "Send a test" button under the status pushes a test the whole way (one also comes right after turning on). On a phone the tile goes and the status runs under the title. On an iPhone in Safari a "Show me how" button replaces the switch and opens three steps in place (Share, Add to Home Screen, open from the icon), each with the button's own icon. |
| Reminder clock | The hours reminders come at | A clock of 12 hours with two faces: day (06 to 17: 12 at the top, 13 to 17 down the right, 06 to 11 up the left), its hours tinted amber by how high the sun is and a sun inside; night (18 to 05), a dark sky with the moon and stars (on paper too: a deep ink sky with light text). Each send hour is a hex (40 x 44) on its hour, carrying the hour; dragged, it steps an hour at a time and glides along the arc (rotation, not a straight line); past the 6 at the bottom it goes on round the day and the clock turns: the sun sets and the moon rises, the numbers cross-fade. A Day / Night segmented switch under it turns it too and counts each half's reminders. A tap on an hour adds a hex; a tapped hex gets a halo and the centre offers Remove; otherwise the centre gives the count a day and the next time. A mark shows the time now on its face. Hexes are sliders for the keyboard; the face is decoration. 320 px at most, full width on a phone. Its container class is `hour-clock` (`clock` is the session timer). |
| Command palette | Jump anywhere | Ctrl or Cmd+K, or the header button. Combobox + listbox, arrow keys, Enter, Esc. Pages, topics, problems, companies. Disabled in sessions. |
| Guided tour | Explains a screen the first time | Spotlight on the element a step explains, a card beside it (a sheet under 640 px). See Tour rules. |
| Page head | Opens every browse page | `pageHead()` in `src/js/ui/page-head.js` (stage F9): `header.page-head` with a mono eyebrow led by a grey hex, the title in the display voice (Bricolage 800, `--fs-head`, tight tracking), one context line (`.page-sub`, 16 px) and at most one row of actions. The context line may carry **one** highlight, written `**...**` and drawn as `<mark class="head-mark">` (an amber-soft underline that wraps as one piece), and only on your position or your next step ("Next on your path: Pair Sum Target.", "You are in tier 2, First patterns."); a page with no such fact carries none, and `highlightText()` throws on a second. Context lines live in `src/js/data/head-copy.js` (pure, English and Hebrew). Behind the head a static hex lattice (one CSS mask on `::after`, mirrored in Hebrew, inside the page padding on a phone) fades toward the text; the Map has none (it is all hexes already) and a company page keeps its brand glow instead. |
| Guest home | A first visit's welcome on the Problems page | In place of the stats strip while nothing is submitted, solved or opened on this device (`src/js/ui/guest-home.js`, copy and timing in `src/js/data/guest-home.js`): a display headline, "Start the learning path" as the screen's one primary with "Open the map" beside it, and the 15-case judge preview (5 bright hexes for the visible cases over 10 softer ones for the hidden, a legend, `role="img"` with the full sentence). While it shows, the daily card's Solve today is secondary. On a phone only the headline and the path button remain, in the secondary look, because the daily quiz holds the phone's amber. |
| State block | Empty, error, loading | One block with a three-hex cluster (grey; red on an error; one CSS mask, mirrored in Hebrew), a title, one line, one action. Loading uses skeleton rows the height of real rows. The not-found page uses the display title and a small hex grid whose one grey hex drifts out and back once. |
| Spinner | Work in progress | A rotating hex. |
| Footer | Closes every browse page | `siteFooter()`: the brand, Map, Daily, Path, About (the link to the page you are on carries `aria-current="page"`), "Guide for this page" (where the page has a tour), "Send feedback" (where accounts are configured), Privacy Policy, all in `--muted` at 13 px. Ends with the **author credit** (owner's request, so a recruiter can tell who built the site): "Built by Roy Carmelli", the name a step brighter (`--text-2`, 600) and linked to the portfolio, then LinkedIn and GitHub as footer links, each with its mark before the word: monochrome, `currentColor`, 1.1em, `aria-hidden` (never the brand colours, never the mark alone). Right-aligned on the footer's row on a laptop, its own left-aligned row under 640 px. Each opens a new tab (`rel="noopener noreferrer"`) and says so in its name. Never in the workspace or a session (rule 5). Links live in `src/js/data/credit.js`; `privacy.html` repeats the markup by hand, held by `tests/credit.test.js`. The palette finds the same three ("author", "built by", "portfolio"). |
| Share button | Sends a page to someone | Secondary, small, three connected nodes (owner's pick: it reads as share, a tray arrow also reads as download): "Share" beside other actions, the icon alone at the end of a title (problem page, map panel). The phone's share sheet where there is one, else the text and link are copied and a toast says so. Each button has its own text, in the reader's language (Hebrew or English: their quiz language, else the browser's), spoiler-free (`src/js/data/share.js`): names, levels and counts, never code or tests. The link is the item's preview page (its own title and image in a chat). On: a problem, an Accepted verdict, a company page, a map place, the learning path, the daily challenge, an interview or mock OA report, a race result; the daily quiz has its own. Not inside an interview or a battle in progress. Its accessible name says what it shares. |

Helpers in `src/js/ui/dom.js` build these with `h()` and text nodes only (never `innerHTML` for user strings): `difficulty()`, `chip()`, `chipGroup()`, `segmented()`, `ilMark()`, `stateBlock()`, `loadingState()`, `hexMark()`, `companyMark()`, `miniLogo()`, `progressBar()`. The footer is `siteFooter()` in `src/js/ui/footer.js`, its own module so it stays out of the startup graph (`tests/startup-graph.test.js`); the not-found page loads it with `import()`.

## Map rules

- **One continuous map** (owner's request): a single world you zoom into, never screens that replace each other. Tiers read left to right; each topic is a district; inside it each subtopic is a named row of hexes, flowing in learning order like a paragraph; each problem is a hex. A camera moves over it: scroll or pinch to zoom at the pointer, drag to move, the + / - / Show all buttons (bottom right, like any map), or + - 0 on the keyboard.
- **Names appear as you get closer**, at a constant 12 px: topic names and tiers on the whole map, subtopic names from about 1.75x, problem names inside their hexes from 5x, where a hex becomes a tile (a tinted face, its status as the rim). A name that would not fit or would overlap another is left out, as on a street map. Line widths stay the same on screen at every zoom.
- **Clicking flies one step closer**: a topic, then a subtopic, then a problem, along a smooth zoom-and-pan path (it rises a little for long hops). Each step is a hash (`#/map`, `#/map/<topic>`, `#/map/<topic>/<subtopic>`, `.../<problem>`); the breadcrumb names it; Esc and Back fly out one. Flown into a topic, the rest of the map stays visible, quieter.
- The map opens with all of it in view where it reads (a laptop); on a phone it opens at reading zoom on your next topic, and you drag across the tiers. The canvas owns the gestures on it (`touch-action: none`); the page scrolls around it.
- Path problems carry a thin outline. A picked problem has an amber rim and its card in the panel with Open.
- **Asked at, as logos** (owner's request): a problem card shows the first five companies that ask it (Israeli companies first, as on the problem page) as a row of logo tiles, side by side (stacked tiles cut wordmarks), then their names. Hovering or focusing a logo turns the names into what it does; pressing it is a **spotlight**: the Company lens lights that company's problems and the map flies out to frame the districts holding them (the whole map when it asks almost everywhere; on a phone the map scrolls into view first). Back returns to the problem. While a company is lit, the panel opens with its logo, how many problems in how many topics, and a link to its practice set.
- **Locked** = dashed fog, the word "locked", and a one-sentence reason in the panel ("Opens after Two Pointers (1 of 2 solved). You can still practice it now."). Locked is advice; everything still opens.
- **You are here**: the district and the subtopic holding your next problem carry a single pulsing ring on that hex (static under reduced motion); the panel defaults to your next topic.
- Pointing at or focusing a district lights its whole prerequisite chain in amber and its dependants in a dashed line, and the panel follows. On a phone only the selected district's roads show.
- One kind of thing is focusable at a time, so buttons never nest: the topics on the whole map, a topic's subtopics, then that topic's problems. Each has a full accessible name; arrows move by geometry; Enter flies closer; the panel lists what the hexes show, as links.
- Map / List show the same model; List is the screen-reader route.

## Tour rules

- Every page explains itself the first time it opens (Problems, Map, Path, Daily, Companies, a company, Modes, a problem, Interview, Battle), and the mentor's panel on its first open. The first tour a device sees opens with a one-step welcome. Each is shown once per device and replayable: "Guide for this page" in the footer and the palette, "How it works" on a setup page, the mentor's "?" button. Content lives in `src/js/data/tours.js`; `tourForRoute` maps a route to its tour.
- Short and simple: at most 4 steps, a title of 24 characters and one line of 80; the same voice as the rest of the site (`validateTour` enforces it).
- A step points at one real element: the spotlight rings it in amber and the scrim dims the rest. The card goes below, above or beside it and never covers it; on a phone it is a sheet on the edge away from the target, and a tall target (the map) scrolls clear of it when both fit. Steps without a target are centred.
- A native modal `<dialog>`: focus stays in the card and starts on Next; Esc and Skip close it; arrow keys move between steps; every close marks the tour seen. Clicking the scrim does nothing, so a stray tap cannot end an explanation.
- Never during a session (lockdown), never over another dialog, never in place of content: the site works the same with every tour skipped.

## Motion rules

- The owner asked for motion that impresses and stays perfectly smooth. Every effect animates `transform` and `opacity` (the compositor runs them), costs nothing while idle, and no animation loop runs while the user types. Measured with `scripts/design` style traces: interactions hold a median 17 ms frame at 1x and 4x CPU throttling.
- **Pages**: a View Transition cross-fades page to page (old page fades back 140 ms, new one rises 220 ms); the header and the phone tab bar are their own groups and stay still. A slow-loading view shows its skeleton only after 160 ms.
- **Gliders**: one highlight slides to the active item (segmented controls, the header nav, the phone tab bar) with a small spring, instead of jumping (`glide` in `ui/motion.js`).
- **Spotlight**: a soft light follows the mouse over cards (`installSpotlight`, one passive listener, one style write per frame, mouse and pen only); cards lift 2 to 3 px with a spring.
- **Scroll**: cards and sections rise into place as they scroll in, driven by the scroll itself (`animation-timeline: view()`, no JS); never table rows.
- **Map**: the camera flies (van Wijk and Nuij's smooth zoom and pan, 320 to 1100 ms by distance, ease in and out); names fade in as they fit; hexes swell under the pointer; tiers rise in order on first load. The world is one SVG whose camera group carries the transform (strokes non-scaling); nothing is rebuilt between levels, and a frame restyles almost nothing.
- **The verdict**: 15 case hexes resolve left to right (35 ms stagger, 260 ms each); the verdict word rises. Accepted sends a burst of green hexes from the verdict (a bigger green and amber burst on a first solve); a failed submit gives the word a short shake.
- **Daily**: the 16-week calendar fills in as a wave from the top left; the streak chip ignites once when today's first solve lights it.
- **Numbers count up** once per page per browser session (`countOnce()` in `ui/count-once.js`, memory in `sessionStorage`), and later only when the number rose, in 640 ms: Problems' stats, Path's solved count, a company's solved count, the Profile. A fresh result (a quiz score, an interview score) counts from 0 every time (`countFresh()`); a full score ends in a small green and amber burst, only if the count ran to the end. While a number moves, screen readers read the final value from a hidden copy, and the element carries `data-counting` for tests.
- **At most one signature moment per page**, and only one that tells something or rewards an action: the guest home's entrance (the headline rises word by word, the 15 case hexes light in run order; once per session, ends within 1.2 s), Path's route line (green from the first tier to yours; each segment draws itself as its tier scrolls in where `animation-timeline` exists, and is simply drawn elsewhere), and the 100% burst (a tier, a topic or a company reaching 100% bursts once, the first time this device sees it there and only once it is on screen; never on a page's first look; `src/js/data/celebrate.js`). The Modes cards move once on hover or focus, never under `hover: none`.
- No motion in the workspace or in timed sessions beyond the verdict, no live hex field outside the About page, and no reveal-on-scroll on lists.
- No marquees, rotators, looping shimmers, parallax or scroll-jacking; the only loop is the next problem's pulse ring.
- `prefers-reduced-motion: reduce` makes every animation and transition effectively instant; nothing is skipped, only not moved. The e2e suite runs a reduced-motion pass.

## Accessibility rules

1. Text at least 12 px and at least 4.5:1; control borders at least 3:1; the focus ring at least 3:1 on every surface.
2. Every interactive element is a real `<button>` or `<a>` (or an SVG element with a role, tab stop and name), keyboard reachable, with a visible focus ring.
3. State is never colour alone: hexes carry words or accessible names, selected chips carry a check, difficulty carries pips and a word.
4. Touch targets at least 44 px under `pointer: coarse`.
5. Live regions: the results console (`role="status"`), toasts, the map panel (`aria-live="polite"`), the session timer's five-minute warning (once).
6. No nested scroll areas on a phone; the page scrolls.

## Voice

Short, direct, from the user's side ("Opens after Two Pointers", not "prerequisite unmet"). No em dashes. No exclamation marks except a genuine success. Numbers as digits. Say limits plainly (editor-only languages, a bot opponent, a runner that is down). Never invent activity or leaderboards.

## Screen consistency rules

1. Every browse page opens the same way, through `pageHead()`: an eyebrow with a fact, the title, one line of context (with at most one highlight, on your position or next step), at most one row of controls on the right. The About page (`#/about`) is a marketing page exempt from this opening rule (decision in `docs/archive/ABOUT_PLAN.md`).
2. One primary button per screen.
3. Status is green (solved), coral (tried), grey (not started), with a word. Amber means the next thing to do, the primary action or the current position, never a status.
4. Filters are chips, exclusive scopes are segmented, long option lists use the shared picker; a native `<select>` only in dense toolbars (language, company lens).
5. Every page ends with the shared footer, except the workspace and sessions.
6. New colours, sizes, radii, shadows and durations come from tokens.
