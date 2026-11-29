# About Page Plan (`#/about`)

Living plan for building Leet-For-Berger's About page (`feat/about-page`). When all 6 parts are shipped and merged, move this file to `docs/archive/ABOUT_PLAN.md` and update `docs/archive/README.md` (`CLAUDE.md` Workflow rule 6).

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

---

## Progress tracker (6 parts)

| Part | Scope | Status | Next action |
|---|---|---|---|
| **Research** | Audit 20+ real About pages (competitors, startups, mega-corporations) | Done (`docs/research/ABOUT_REFERENCES.md`) | Reference throughout |
| **Part 1** | Sync `main`, create `feat/about-page`, verify baseline tests, lock section architecture & satire approach | Done | Complete |
| **Part 2** | Pure bilingual data model (`src/js/data/about.js`) + TDD unit tests (`tests/about.test.js`) | **Execution done, in review:** tests written first (red), module implemented, 19/19 green. Waiting for Antigravity's review. | Antigravity review -> fixes -> owner sign-off -> Part 3 |
| **Part 3** | Interactive HTML prototype artifact -> `src/js/ui/views/about.js`, Atlas-token CSS in `src/css/app.css` -> Commit 2 | Pending | Starts after Part 2 Review |
| **Part 4** | Lazy route `#/about` (`hebrew: true`) in `src/js/main.js`, footer links (`src/js/ui/footer.js`, `privacy.html`), command palette (`src/js/ui/palette.js`) -> Commit 3 | Pending | Starts after Part 3 Review |
| **Part 5** | Playwright e2e in `e2e/smoke.mjs` (EN + HE RTL, Dark + Light, 1440 px + 390 px, reduced motion, judge animation + satire toggle + `<details>`, zero console errors) + screenshot QA -> Commit 4 | Pending | Starts after Part 4 Review |
| **Part 6** | `CHANGELOG.md`, `CLAUDE.md`, `docs/PLAN.md`, archive this plan, final diff audit, sync `origin/main`, full verification, push & PR -> Commit 5 | Pending | Starts after Part 5 Review |

---

## Architecture blueprint (Parts 2-4)

- **Pure data module (`src/js/data/about.js`, shipped in Part 2):**
  - `ABOUT_SECTIONS`: the 7 section ids in order (`hero`, `facts`, `story`, `principles`, `backing`, `history`, `builder`); they double as anchors and e2e hooks.
  - `ABOUT_COPY`: one deep-frozen tree of `{ en, he }` leaves. Placeholders are `{problems}`, `{topics}`, `{companies}`, `{path}` (and `{solved}` in the progress line); highlighted phrases are `**...**`. Hrefs, product names and `AUTHOR_NAME` are plain values.
  - `aboutContent(lang, counts)`: the tree resolved for one language with counts filled; throws on a missing or invalid count. It keeps `**...**` in the story paragraphs and leaves out `hero.progress`, which depends on the visitor.
  - `emSegments(text)`: splits a paragraph into `{ text, em }` segments for `h()` (zero `innerHTML`); throws on an unbalanced marker.
  - `buildAboutMetrics(counts, mode, lang)`: the 6 Fast Facts for `plain` or `corporate` (an unknown mode reads as plain).
  - `heroProgressLine(solved, lang)`: the 0 / 1 / many line; a missing or broken count reads as 0.
  - Zero DOM access, `lang = 'en'` default (anything but `'he'` reads as English). The view imports `AUTHOR_LINKS`, `EXTERNAL_LINK` and `creditLinkName` from `src/js/data/credit.js` directly.
  - Strings added during implementation (not in the approved table, flagged for review): comparison column labels `The usual grind` / `התרגול הרגיל` and `Leet-For-Berger` / `ב-Leet-For-Berger`, and Hebrew versions of the 4 "Under the hood" tags.
- **Tests (`tests/about.test.js`, 19 tests, written first):** every leaf has `en` and `he`; Hebrew has Hebrew letters (except the verdict and the theme name); same placeholders and highlights in both languages; no U+2014; no `!`; deep-frozen; 7 sections in order; item counts per list; counts filled in both languages; language fallback; missing or invalid counts throw; builder name equals `AUTHOR_NAME`; closing hrefs; 6 metrics per mode and language with live values; progress line for 0, 1, many and broken input; `emSegments` cases; every story paragraph has a highlight.
- **View (`src/js/ui/views/about.js`):** `renderAbout(root, { store })` returning `cleanup()` (cancels the animation timers and `countUp` frames, `alive = false` for the async company count). 7 sections:
  1. Asymmetric hero + 15-hex judge animation (`burst()` on `Accepted · 15 / 15`) + the visitor's solved count from `store`.
  2. Fast Facts strip, switching with the satire toggle.
  3. Origin and Vision, asymmetric 2 columns, highlighted phrases.
  4. 4 beliefs with the `segmented()` toggle (`Plain talk` / `Enterprise 360°`) + the "Us vs. the usual grind" comparison.
  5. `Investor Relations (Series $0)` 6-tile wall + 4 `<details>` rows ("Under the hood").
  6. 5-stop timeline + 3 Easter egg cards.
  7. Builder card (`Board of 1`) + 4 hairline closing rows + `siteFooter()`.
- **Entry points:** shared footer + `privacy.html` footer + command palette (EN and HE). The 5-item header and phone tab bar stay as they are.
- **CSS:** Atlas tokens only (`tests/design-tokens.test.js`), logical properties for RTL, `prefers-reduced-motion`, no horizontal overflow at 390 px.

---

## Finalized bilingual copy (revised 2026-11-29 after Claude's review)

Checked: 0 em dashes, 0 exclamation marks, digits for numbers, gender-neutral Hebrew (`docs/I18N.md`). `**...**` marks a highlighted phrase.

### Section 1: Hero & judge animation

| Element | English (`en`) | Hebrew (`he`) |
|---|---|---|
| Eyebrow | `About Leet-For-Berger` | `אודות Leet-For-Berger` |
| H1 | `Started as an inside joke for a friend. Now an open map for coding interviews.` | `התחיל כבדיחה פנימית לחבר. היום זו מפה פתוחה וחינמית לראיונות קוד.` |
| Lead | `Interview prep the way it should be: 1 continuous map, a 15-case judge you can trust, 8 languages, Israeli and global hiring data, and 0 paywalls.` | `הכנה לראיונות קוד כמו שהיא צריכה להיות: מפה רציפה אחת, שופט של 15 בדיקות שאפשר לסמוך עליו, 8 שפות, נתוני גיוס מישראל ומהעולם, ואפס חומות תשלום.` |
| Primary CTA (`#/map`) | `Explore the map` | `לפתוח את המפה` |
| Secondary CTA (`#/`) | `Browse problems` | `לעבור לבעיות` |
| Widget header | `Judge preview · 15 cases` | `תצוגת השופט · 15 בדיקות` |
| Widget split | `5 visible · 10 hidden` | `5 גלויות · 10 מוסתרות` |
| Widget caption | `An animation of a Submit. On a problem, the real judge runs your code.` | `הדמיה של הגשה. בבעיה עצמה, השופט האמיתי מריץ את הקוד שלך.` |
| Button (idle / running / replay) | `Play the verdict` / `Running 15 cases...` / `Play again` | `להפעיל את ההדמיה` / `מריץ 15 בדיקות…` / `להפעיל שוב` |
| Verdict | `Accepted · 15 / 15` | `Accepted · 15 / 15` |
| Progress (0 / 1 / many) | `Solve a problem to light your first hex.` / `You have already lit 1 hex on the map.` / `You have already lit {solved} hexes on the map.` | `פתרון ראשון ידליק את המשושה הראשון על המפה.` / `משושה 1 כבר דולק על המפה שלך.` / `{solved} משושים כבר דולקים על המפה שלך.` |

### Section 2: Fast Facts

**Plain talk (`plain`):**

| Value | English | Hebrew |
|---|---|---|
| `{problems}` | `CI-verified problems` | `בעיות מאומתות ב-CI` |
| `8` | `Languages + SQL` | `שפות תכנות + SQL` |
| `15` | `Tests per run (5 visible, 10 hidden)` | `בדיקות בכל הרצה (5 גלויות, 10 מוסתרות)` |
| `{topics}` | `Topics on 1 continuous map` | `נושאים על מפה רציפה אחת` |
| `{companies}` | `Companies (Israel hiring filter included)` | `חברות (כולל מגייסות בישראל)` |
| `$0` | `Subscription and infra cost` | `עלות מנוי ותשתית` |

**Enterprise 360° (`corporate`):**

| Value | English | Hebrew |
|---|---|---|
| `1` | `Full-time headcount across 1 country (plus your browser tab)` | `איש צוות 1 במשרה מלאה, במדינה אחת (ועוד הלשונית שפתוחה עכשיו)` |
| `$0` | `Total M&A spend since founding` | `תקציב מיזוגים ורכישות (M&A) מאז היום הראשון` |
| `0` | `Alignment syncs scheduled per quarter` | `ישיבות סטטוס ו"בואו ניישר קו" ברבעון` |
| `360°` | `Synergistic value for algorithmic stakeholders` | `ערך סינרגטי מונחה-דאטה לכל בעלי העניין האלגוריתמיים` |
| `100%` | `Strategic leverage of the internet's Free Tier` | `מינוף אסטרטגי של ה-Free Tier הגלובלי` |
| `0` | `Consent modals blocking your screen` | `פופאפים של עוגיות שדורשים "העדפות פרטיות"` |

### Section 3: Origin & Vision

#### 3a. Origin
- **Eyebrow:** `The origin` / `איך הכל התחיל`
- **Heading:** `It started with Berger` / `הכל התחיל מברגר`
- **English:**
  1. A close friend named **Berger** was preparing for a big-tech coding interview and asked me how to actually practice. Instead of sending him a long chat full of links, I built him **a playful AI-powered mini-site as an inside joke**, so he could drill problems without losing his mind.
  2. He liked it far more than either of us expected. What started as **a weekend joke for 1 friend** turned into a real engineering project: **a continuous topic map, a strict 15-case judge, and timed exam rooms** that feel like the actual interview.
  3. Along the way I kept seeing **students and junior engineers** struggle to find structured prep while the best tools sit behind pricey subscriptions. So the rule was set early: **100% free and open**, tailored to **Israeli and global hiring**, in full Hebrew as well as English, with no corners cut on craft.
- **Hebrew:**
  1. חבר קרוב בשם **ברגר** התכונן לראיון קוד בחברה גדולה ושאל אותי איך מתאמנים נכון. במקום לשלוח לו עוד הודעת וואטסאפ ארוכה עם קישורים, בניתי לו **מיני-אתר מבוסס AI כבדיחה פנימית**, כדי שהתרגול יהיה קצת יותר משחק ופחות סיוט.
  2. ברגר התלהב הרבה יותר ממה שמישהו מאיתנו ציפה. מה שהתחיל כ**בדיחה של סוף שבוע לחבר אחד** הפך לפרויקט הנדסי אמיתי: **מפת נושאים רציפה, שופט קפדני של 15 בדיקות וחדרי מבחן עם שעון** שמרגישים כמו הראיון עצמו.
  3. בדרך ראיתי שוב ושוב כמה קשה ל**סטודנטים וג'וניורים** למצוא הכנה מסודרת, כשהכלים הטובים נעולים מאחורי מנויים יקרים. אז הכלל נקבע מוקדם: **הכל חינמי ופתוח**, מותאם ל**גיוס בישראל ובעולם**, בעברית מלאה ובאנגלית, בלי לוותר על איכות.

#### 3b. Vision
- **Eyebrow:** `The vision` / `החזון`
- **Heading:** `Where this is headed` / `לאן זה הולך`
- **English:**
  1. Today Leet-For-Berger ships **{problems} problems in 8 languages**, a **continuous 6-tier map**, a **daily quiz with a live leaderboard**, an interview simulator, and company sets with an Israel hiring filter.
  2. This is the start. The goal is **the open standard for technical interview prep**: a **live Socratic AI mentor** that nudges without spoiling, **real-time battles** against friends, deeper coverage of every hiring team that matters, and a workspace that stays **fast, honest, and free for everyone**.
- **Hebrew:**
  1. היום יש ב-Leet-For-Berger **{problems} בעיות ב-8 שפות**, **מפה רציפה ב-6 שלבים**, **חידון יומי עם טבלת מובילים**, סימולטור ראיונות ותרגול לפי חברות, כולל סינון למגייסות בישראל.
  2. וזו רק ההתחלה. המטרה: **הסטנדרט הפתוח להכנה לראיונות טכניים**. **מנטור AI סוקרטי** שמכוון בזמן אמת בלי לגלות את הפתרון, **קרבות קוד חיים** מול חברים, כיסוי עמוק של כל צוות גיוס שחשוב, וסביבת תרגול **מהירה, כנה וחינמית לכולם**.

### Section 4: Principles, satire toggle & comparison

- **Eyebrow:** `Principles` / `עקרונות`
- **Heading:** `What this is built on` / `על מה זה בנוי`
- **Subhead:** `Same platform. 2 very different slide decks.` / `אותה פלטפורמה. 2 מצגות שונות לגמרי.`
- **Toggle:** `Plain talk` | `Enterprise 360°` / `תכל'ס` | `תאגיד 360°`
- **Mode caption:**
  - `plain`: `Direct developer talk, zero slide-deck fluff.` / `עברית ישירה של מפתחים, בלי ז'רגון של מצגות.`
  - `corporate`: `Optimized for stakeholders, board decks, and strategy consultants.` / `מותאם לבעלי עניין, ישיבות דירקטוריון ויועצי אסטרטגיה.`

**4 beliefs (`en`):**
1. Plain: **A map beats an endless list.** {topics} topics wired by prerequisites, so you always know what to learn next, not just what to grind.
   Corporate: **360° agile knowledge topologies.** Empowering cross-functional algorithmic human capital through next-gen prerequisite alignment in a hybrid paradigm.
2. Plain: **A judge that cannot lie.** 15 cases per run (5 visible, 10 hidden), every solution verified in CI across 8 languages, 0 fake verdicts.
   Corporate: **Holistic compiler synergy at scale.** Delivering outcome-driven, Client-Zero execution excellence across 8 mission-critical runtime verticals.
3. Plain: **Actually free, not "free until click 3."** Runs on $0 infrastructure with 0 paywalls and 0 ads.
   Corporate: **Zero-burn-rate capital efficiency.** Maximizing long-term stakeholder value through disruptive $0 cloud unit economics (because no VC gave us a corporate card).
4. Plain: **Built for humans, not streak-addicted robots.** A rest day (Saturday by default) that protects your streak, native Hebrew right to left, and a site that does not take itself too seriously.
   Corporate: **Multicultural work-life-balance orchestration.** Operationalizing sustainable developer velocity across the entire value chain with turnkey rest-day governance.

**4 beliefs (`he`):**
1. תכל'ס: **מפה מנצחת רשימה אינסופית.** {topics} נושאים עם קשרי קדם ברורים, כדי שתמיד יהיה ברור מה השלב הבא ולמה לומדים אותו.
   תאגיד 360°: **מינוף טופולוגיות ידע אג'יליות 360°.** יצירת מסע משתמש הוליסטי הממקסם הון אנושי אלגוריתמי בסביבה היברידית ודינמית.
2. תכל'ס: **שופט שלא משקר.** 15 בדיקות בכל הרצה (5 גלויות, 10 מוסתרות), כל פתרון מאומת ב-CI בכל 8 השפות, ואפס תוצאות מזויפות.
   תאגיד 360°: **סינרגיית קומפיילר מונחית-דאטה מקצה לקצה.** מערך בקרת איכות רב-שכבתי במודל Zero-Trust, עם עמידות תפעולית של 15 נקודות מגע (5 גלויות לבעלי עניין, 10 בארכיון האסטרטגי).
3. תכל'ס: **חינם באמת, לא "חינם עד הקליק השלישי".** רץ על תשתית של $0, בלי חומת תשלום ובלי פרסומות.
   תאגיד 360°: **אסטרטגיית Burn-Rate אפסית ויעילות הונית פורצת דרך.** מודל תמחור משבש שוק ב-$0, הנתמך בהיעדר מוחלט של כרטיס אשראי של משקיעים.
4. תכל'ס: **תרגול שבנוי לבני אדם.** יום מנוחה (שבת כברירת מחדל) ששומר על הרצף, עברית מלאה מימין לשמאל, והומור שלא לוקח את עצמו ברצינות.
   תאגיד 360°: **מערך Work-Life-Balance רב-תרבותי בר-קיימא.** שילוב פרואקטיבי של חלון השבתה שבועי (שבת) לחיזוק שימור המשתמשים לאורך כל שרשרת הערך.

**Comparison (`Us vs. the usual grind` / `אנחנו מול התרגול הרגיל`):**
1. `3,000 unsorted problems and a vague feeling of dread.` -> `1 continuous {topics}-topic map and a {path}-problem core path.`
   `רשימה של 3,000 בעיות בלי סדר ובלי הקשר.` -> `מפה רציפה של {topics} נושאים ומסלול ליבה של {path} בעיות, מהקל לקשה.`
2. `Pay a monthly subscription just to see which companies ask what.` -> `{companies} companies unlocked for $0, with an Israel hiring filter built in.`
   `מנוי פרימיום יקר רק כדי לראות אילו בעיות שואלים בכל חברה.` -> `{companies} חברות ופילטר "מגייסות בישראל" פתוחים לכולם בחינם.`
3. `Keep Shabbat or take a Saturday off? Back to a 0-day streak.` -> `A built-in rest day (Saturday by default) that protects your streak.`
   `שומרים שבת? הרצף מתאפס במוצאי שבת.` -> `יום מנוחה מוגדר מראש (שבת כברירת מחדל) ששומר על הרצף בלי תירוצים.`
4. `Prep material in English only, written for someone else's job market.` -> `Full Hebrew, right to left, while problems and code stay in English as in the real interview.`
   `חומרי הכנה רק באנגלית, שנכתבו לשוק עבודה אחר.` -> `עברית מלאה מימין לשמאל, כשהבעיות והקוד נשארים באנגלית, כמו בראיון האמיתי.`

### Section 5: Investor Relations (`Series $0`) & Under the hood

#### 5a. Investor wall
- **Eyebrow:** `Investor relations` / `קשרי משקיעים`
- **Heading:** `Backed by incredible investors (Series $0)` / `מגובה במשקיעים מובילים (Series $0)`
- **Subhead:** `0 venture funds, 0 board seats, 0 dilution, and 100% free-tier infrastructure pulling overtime.` / `אפס קרנות הון סיכון, אפס מושבים בדירקטוריון, אפס דילול, ו-100% תשתית חינמית שסוחבת הכל על הגב.`
- **6 tiles:**
  1. `GitHub Pages`: `Static hosting · $0/mo` / `אחסון האתר · $0 לחודש`
  2. `Oracle Always Free`: `5-language runner (no acquisition required)` / `שרת הרצה ל-5 שפות (בלי לקנות את החברה)`
  3. `Cloudflare Workers`: `Edge gate & rate limiting · 100,000 req/day` / `אבטחה, ניתוב ועד 100,000 בקשות ביום`
  4. `Supabase Free Tier`: `Auth, cloud sync, and Web Push` / `התחברות, סנכרון התקדמות ותזכורות Web Push`
  5. `Web Workers & WASM`: `JS, TS, Python, and SQL right inside your tab` / `הרצת JS, TS, Python ו-SQL ישירות בדפדפן`
  6. `Claude Code & Antigravity`: `Engineering & code review · sponsored by personal AI subscriptions` / `צוות הפיתוח וה-Code Review · בחסות מנויי ה-AI הפרטיים`

#### 5b. Under the hood (4 `<details>` rows)
- **Eyebrow:** `Architecture` / `ארכיטקטורה`
- **Heading:** `Under the hood` / `מתחת למכסה המנוע`
- **Subhead:** `4 engineering decisions that keep it fast, honest, and $0.` / `4 החלטות הנדסיות שמחזיקות את הכל מהיר, אמין וב-$0 תשתית.`
- **Rows (summary · tag):**
  1. `15-case judge` / `שופט 15 בדיקות` (`5 visible · 10 hidden · deterministic`):
     - `en`: Your code runs inside an isolated Web Worker with a per-case watchdog that stops infinite loops cold. Expected outputs never leave the page, so user code has nothing to peek at. Every hidden case is deterministic and redacted before it ever touches the UI.
     - `he`: הקוד רץ בתוך Web Worker מבודד עם watchdog לכל בדיקה, שעוצר לולאות אינסופיות. התשובות הצפויות לא נכנסות אל ה-Worker, אז גם אם הקוד ינסה להציץ, אין לו מה לקרוא. כל בדיקה מוסתרת נוצרת באופן דטרמיניסטי, והנתונים שלה לא מגיעים לממשק בכלל.
  2. `Zero bundler` / `אפס Bundler` (`Vanilla ES modules · ADR 0001 & 0008`):
     - `en`: The entire app ships as plain ES modules straight from disk. No framework runtime, no bundler pipeline, and no megabytes of hydrated boilerplate. Each problem loads lazily on open, so the landing view stays instant.
     - `he`: Vanilla ES Modules נקיים שמוגשים ישירות לדפדפן, בלי framework ובלי שלב בנייה. כל בעיה נטענת רק ברגע שפותחים אותה (ADR 0008), כדי שהאתר יעלה בשבריר שנייה.
  3. `8 languages + SQL` / `8 שפות + SQL` (`Local WASM + Piston runner · ADR 0005`):
     - `en`: JavaScript, TypeScript, Python (Pyodide), and SQL (SQLite WASM) run locally in your browser. Java, C++, C, C#, and Go run on a Piston VM behind a Cloudflare Worker. Every shipped solution must pass all 15 tests in every language before it merges.
     - `he`: JavaScript, TypeScript, Python ו-SQL רצות מקומית בדפדפן. Java, C++, C, C# ו-Go רצות על שרת Piston מאחורי Cloudflare Worker. כל פתרון באתר עובר את כל 15 הבדיקות בכל 8 השפות ב-CI לפני שהוא עולה לאוויר.
  4. `Atlas map` / `מפת Atlas` (`van Wijk & Nuij camera · WCAG tested`):
     - `en`: The curriculum lives on a single SVG canvas with smooth zoom-and-pan flight instead of nested menus. Labels appear only when they fit without overlapping, and automated tests verify contrast across Dark, Light, and every code theme.
     - `he`: כל תוכנית הלימודים על משטח SVG אחד עם מצלמת זום חלקה (van Wijk & Nuij) במקום תפריטים מקוננים. תוויות מופיעות רק כשהן נכנסות בלי לחפוף, ובדיקות אוטומטיות מאמתות ניגודיות ב-Dark, ב-Light ובכל צבעי הקוד.

### Section 6: Timeline & Easter eggs

#### 6a. Timeline
- **Eyebrow:** `Milestones` / `אבני דרך`
- **Heading:** `How the joke got out of hand` / `ציר הזמן: מבדיחה פנימית לפלטפורמה`
- **5 stops:**
  1. `01 · The Berger mini-site` / `תחנה 1 · הבדיחה של ברגר`
     - `en`: A playful AI-powered mini-site built as an inside joke for a friend before his interview, in vanilla JS with 0 build step (ADR 0001).
     - `he`: מיני-אתר מבוסס AI שנבנה כבדיחה פנימית לחבר לפני ראיון, על טהרת Vanilla JS בלי שלב Build (ADR 0001).
  2. `02 · The 15-case judge and 8 languages` / `תחנה 2 · השופט ו-8 השפות`
     - `en`: Added the strict 15-test harness, seeded complexity growth checks (ADR 0004), and a free remote runner for Java, C++, C, C#, and Go (ADR 0005).
     - `he`: שופט של 15 בדיקות בכל הרצה, בדיקת קצב גידול עם קלטים זרועים (ADR 0004) ושרת הרצה חינמי ל-Java, C++, C, C# ו-Go (ADR 0005).
  3. `03 · Atlas design system and continuous map` / `תחנה 3 · שפת Atlas והמפה הרציפה`
     - `en`: Studied 63 sites, moved to the Atlas hex language, and rebuilt the curriculum as 1 continuous {topics}-topic map (ADR 0010).
     - `he`: מחקר של 63 אתרים, מעבר לשפת המשושים ובניית מפה רציפה אחת של {topics} נושאים (ADR 0010).
  4. `04 · Israeli hiring data and the daily quiz` / `תחנה 4 · השוק הישראלי והחידון היומי`
     - `en`: Mapped {companies} companies with an Israel hiring filter, shipped a bilingual concept quiz with a live leaderboard, and built rest days into every streak.
     - `he`: {companies} חברות עם פילטר משרות בישראל, חידון מושגים דו-לשוני עם טבלת מובילים ויום מנוחה מובנה לרצפים.
  5. `05 · Full Hebrew and Web Push` / `תחנה 5 · עברית מלאה והתראות Push`
     - `en`: Launched native right-to-left Hebrew across the site, guided tours, an installable phone app, and a day/night reminder clock (ADR 0011).
     - `he`: תמיכה מלאה מימין לשמאל, הדרכות אינטראקטיביות, אפליקציה שאפשר להתקין בנייד ושעון תזכורות של יום ולילה (ADR 0011).

#### 6b. Easter eggs
- **Eyebrow:** `House rules & Easter eggs` / `מאחורי הקלעים`
- **Heading:** `Small details I refused to cut` / `הפרטים הקטנים שלא ויתרתי עליהם`
- **3 cards:**
  1. `Shuvat Light Pink`:
     - `en`: A classmate named Shuvat said she wanted a "girls' IDE." So she got her own contrast-checked pink code theme, and every time you switch to it, a toast honors Grace Hopper, Margaret Hamilton, or Ada Lovelace.
     - `he`: שובת, חברה מהלימודים, אמרה שהיא רוצה "IDE של בנות". אז היא קיבלה צבעי קוד ורודים משלה שעוברים בדיקות ניגודיות, וכל מעבר אליהם מזכיר את גרייס הופר, מרגרט המילטון או עדה לאבלייס.
  2. `Dark Berger and Light mode roasts` / `Dark Berger וההומור על Light mode`:
     - `en`: Switch to Light mode and the site asks who hurt you, then hands you an escape hatch back to dark. Pick Dark Berger and you get the house special: well done, the only way to serve it.
     - `he`: כשעוברים ל-Light mode, האתר שואל "מי פגע בך?" ומציע כפתור חירום חזרה ל-Dark. וכשבוחרים ב-Dark Berger? מנת הבית, עשוי היטב.
  3. `0 cookie banners` / `אפס באנרים של עוגיות`:
     - `en`: If you are wondering where the giant cookie banner went: there is none, because nothing here tracks you. No analytics, no ad scripts, no "manage your preferences."
     - `he`: אם תהיתם לאן נעלם באנר העוגיות הענק: אין כזה, כי שום דבר כאן לא עוקב אחריכם. אין אנליטיקס, אין סקריפטים של פרסום ואין "ניהול העדפות".

### Section 7: Builder card & closing rows

- **Eyebrow:** `Who built this` / `מי מאחורי זה`
- **Badge:** `Board of 1` / `דירקטוריון של אדם אחד`
- **Name:** `Roy Carmelli` in both languages (`AUTHOR_NAME`, links from `AUTHOR_LINKS` + `creditLinkName`)
- **Affiliation:** `Computer Science & Brain Sciences, Bar-Ilan University` / `מדעי המחשב ומדעי המוח, אוניברסיטת בר-אילן`
- **Bio:**
  - `en`: Built solo alongside Claude Code and Antigravity, sponsored by personal AI subscriptions. Currently CEO, CTO, designer, DevOps, QA, and support desk.
  - `he`: נבנה לבד, יחד עם Claude Code ו-Antigravity, בחסות מנויי ה-AI הפרטיים: מנכ"ל, CTO, מעצב, DevOps, QA ומוקד תמיכה באדם אחד.
- **4 hairline closing rows:**
  1. `Not sure where to start?` -> `Explore the map` (`#/map`) | `לא בטוחים מאיפה להתחיל?` -> `לפתוח את המפה`
  2. `Interviewing at a specific company soon?` -> `Practice by company` (`#/companies`) | `מתכוננים לראיון בחברה מסוימת?` -> `לתרגל לפי חברות`
  3. `Got 5 minutes for a quick warm-up?` -> `Try the daily challenge` (`#/daily`) | `מחפשים אתגר קצר של 5 דקות?` -> `לעבור לאתגר היומי`
  4. `Want to read the code or drop a star?` -> `View on GitHub` (`https://github.com/Royc4515/leet-for-berger`) | `סקרנים להציץ בקוד או להשאיר כוכב?` -> `לצפות במאגר ב-GitHub`
