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

## Progress tracker (6 parts)

| Part | Scope | Status | Next action |
|---|---|---|---|
| **Research** | Audit 20+ real About pages (competitors, startups, mega-corporations) | Done (`docs/research/ABOUT_REFERENCES.md`) | Reference throughout |
| **Part 1** | Sync `main`, create `feat/about-page`, verify 40 baseline tests, lock 7-section architecture & satire approach | Done (`feat/about-page` ready, 40/40 baseline tests green) | Complete |
| **Part 2** | Pure bilingual data model (`src/js/data/about.js`) + TDD unit tests (`tests/about.test.js`) | **In review (checkpoint here):** English & Hebrew Copy Agents finished polishing all 7 sections (below). Ready for Claude + Owner sign-off, then write tests first (TDD) -> implement -> Commit 1. | Review finalized copy -> execute Part 2 TDD |
| **Part 3** | Interactive HTML preview artifact -> `src/js/ui/views/about.js`, Atlas-token CSS in `src/css/app.css`, `SPOT` in `src/js/ui/motion.js` -> Commit 2 | Pending | Starts after Part 2 Review |
| **Part 4** | Lazy route `#/about` (`hebrew: true`) in `src/js/main.js`, Footer links (`src/js/ui/footer.js`, `privacy.html`), Command Palette (`src/js/ui/palette.js`), Share preview page (`src/js/data/share.js`, `scripts/share/pages.mjs`) -> Commit 3 | Pending | Starts after Part 3 Review |
| **Part 5** | Playwright e2e in `e2e/smoke.mjs` (EN + HE RTL, Dark + Light, 1440 px + 390 px, Reduced Motion, interactive judge demo + satire toggle + engineering tabs, zero console errors) + visual screenshot QA -> Commit 4 | Pending | Starts after Part 4 Review |
| **Part 6** | Update `CHANGELOG.md`, `CLAUDE.md`, `docs/PLAN.md`, archive this plan (`docs/archive/ABOUT_PLAN.md`), final comment/diff audit, rebase/sync `origin/main`, full test verification, push & PR -> Commit 5 | Pending | Starts after Part 5 Review |

---

## Architecture blueprint (Parts 2-4)

- **Pure data module (`src/js/data/about.js`):**
  - Exports `ABOUT_DEMO_CASES` (15 deterministic demo cases: 5 visible + 10 hidden, matching Invariant 1), `buildAboutMetrics(counts, mode, lang)`, `aboutContent(lang, counts)`, and `heroProgressLine(solved, lang)`.
  - Zero DOM access; takes dynamic counts (`problems`, `topics`, `companies`, `quizQuestions`, `languages`) and `lang = 'en'` so numbers never go stale as new waves ship.
  - Resend-style story paragraphs use structured arrays of `{ text, em?: boolean }` segments rendered safely via `h()` text nodes (zero `innerHTML`).
  - Reuses `AUTHOR_NAME`, `AUTHOR_LINKS`, `EXTERNAL_LINK`, `creditLinkName` from `src/js/data/credit.js` rather than duplicating links.
- **View (`src/js/ui/views/about.js`):**
  - Exported `renderAbout(root, { store })` returning a full `cleanup()` function (cancels `countUp` rAFs, clears demo timers, sets `alive = false` to guard async `loadSets()` company count updates).
  - 7 sections:
    1. Asymmetric Hero + interactive 15-hex Judge Preview (`burst()` on `Accepted · 15 / 15`, live user solved hex count from `store`).
    2. Live Fast Facts (typographic IBM/Supabase strip; switches live between `Plain talk` and `Enterprise 360°` when toggled).
    3. Asymmetric 2-column Origin ("It started with Berger") & Vision ("Where we are headed") with bright `em` phrases.
    4. 4 Beliefs with Atlas `segmented()` toggle (`Plain talk` / `Enterprise 360°`) + PostHog-style "Us vs. the usual grind" comparison card.
    5. Monochrome `Investor Relations (Series $0)` 6-tile grid + 4 interactive Engineering tabs/accordion (`Under the hood`).
    6. 5-stop Milestone Timeline ("How the joke got out of hand") + 3 Culture / Easter Eggs cards (`Shuvat Light Pink`, `Dark Berger`, Shabbat rest day & 0 cookie banners).
    7. Builder Card (`Board of 1`, Roy Carmelli + `credit.js` links) + 4 Stripe-style hairline closing action rows + `siteFooter()`.
- **Navigation / Entry points:**
  - Shared footer (`src/js/ui/footer.js` and `privacy.html` footer) + Command Palette (`src/js/ui/palette.js`, searchable in EN & HE) so the 5-item header and mobile tab bar remain uncluttered and `tests/credit.test.js` stays green.
  - Optional share button & preview page (`SHARE_PAGES.about = 's/about.html'`).
- **CSS (`src/css/app.css`):**
  - Strictly Atlas tokens (`--bg`, `--panel`, `--text`, `--muted`, `--accent`, `--ok`, `--fs-*`, `--s-*`, `--r-*`, `--t-*`, `--ease*`) to satisfy every check in `tests/design-tokens.test.js`.
  - Logical CSS properties (`padding-inline`, `margin-inline`, `border-inline-start`, `text-align: start`) for seamless RTL mirroring, full `prefers-reduced-motion: reduce` support, and zero horizontal overflow at `390px`.

---

## Finalized bilingual copy (vetted by English & Hebrew Copy Agents)

Both copy passes verified: **0 em dashes**, **0 unapproved exclamation marks**, digits for all numbers, gender-neutral Hebrew (`docs/I18N.md`: infinitive buttons, no gendered 2nd-person singular, `בעיות` for problems, `בדיקות` for tests, `צבעי קוד` for code themes, `מריץ בדיקות…` in present tense with ellipsis). Bold markers (`**...**`) in Section 3 indicate highlighted `em` spans.

### Section 1: Hero & Interactive 15-Hex Judge Preview

| Element | English (`en`) | Hebrew (`he`) |
|---|---|---|
| Eyebrow | `ABOUT LEET-FOR-BERGER` | `אודות Leet-For-Berger` |
| H1 | `Started as an inside joke for a friend. Now the open map for coding interviews.` | `התחיל מבדיחה פנימית לחבר. הפך למפה החינמית לראיונות קוד.` |
| Lead | `The interview prep we wished existed: a continuous map, a 15-case judge you can trust, 8 languages, Israeli and global hiring data, and 0 paywalls.` | `הכנה לראיון טכני כמו שהיינו רוצים למצוא ביום שלפני: מפה אחת ברורה, שופט של 15 בדיקות שאפשר לסמוך עליו, 8 שפות, התאמה לשוק הישראלי ואפס חומות תשלום.` |
| Primary CTA (`#/map`) | `Explore the map` | `לפתוח את המפה` |
| Secondary CTA (`#/`) | `Browse problems` | `לעבור לבעיות` |
| Widget header | `Judge preview · 15 cases` | `תצוגה חיה של השופט · 15 בדיקות` |
| Widget split | `5 visible · 10 hidden` | `5 גלויות · 10 מוסתרות` |
| Demo button (idle / running / replay) | `Run demo verdict` / `Running 15 cases...` / `Run again` | `להריץ בדיקת דוגמה` / `מריץ בדיקות…` / `להריץ שוב` |
| Verdict | `Accepted · 15 / 15` | `Accepted · 15 / 15` |
| Progress (0 / 1 / many) | `Solve a problem to light your first hex.` / `You have already lit 1 hex on the map.` / `You have already lit {solved} hexes on the map.` | `פתרון ראשון ידליק את המשושה הראשון על המפה.` / `משושה 1 כבר דולק על המפה שלך` / `{solved} משושים כבר דולקים על המפה שלך` |

### Section 2: Live Fast Facts

**Plain talk (`plain`):**

| Value | English (`en`) | Hebrew (`he`) |
|---|---|---|
| `{problems}` | `CI-verified problems` | `בעיות מאומתות ב-CI` |
| `8` | `Languages + SQL` | `שפות תכנות + SQL` |
| `15` | `Tests per run (5 visible, 10 hidden)` | `בדיקות בכל הרצה (5 גלויות, 10 מוסתרות)` |
| `{topics}` | `Topics on 1 continuous map` | `נושאים על מפה רציפה אחת` |
| `{companies}` | `Companies (Israel hiring filter included)` | `חברות (כולל מגייסות בישראל)` |
| `$0` | `Subscription and infra cost` | `עלות מנוי ותשתית` |

**Enterprise 360° (`corporate`):**

| Value | English (`en`) | Hebrew (`he`) |
|---|---|---|
| `1` | `Full-time headcount across 1 country (plus your browser tab)` | `עובד, משרד אחד, מדינה אחת (ועוד הדפדפן שפתוח עכשיו)` |
| `$0` | `Total M&A spend since founding` | `תקציב מיזוגים ורכישות (M&A) מאז היום הראשון` |
| `0` | `Alignment syncs scheduled per quarter` | `ישיבות סטטוס ו"בואו ניישר קו" ברבעון` |
| `360°` | `Synergistic value for algorithmic stakeholders` | `ערך סינרגטי מונחה-דאטה לכל בעלי העניין האלגוריתמיים` |
| `100%` | `Strategic leverage of the internet's Free Tier` | `מינוף אסטרטגי של ה-Free Tier הגלובלי` |
| `0` | `Consent modals blocking your screen` | `פופאפים של עוגיות שדורשים "העדפות פרטיות"` |

### Section 3: Origin & Vision

#### 3a. Origin
- **Eyebrow:** `THE ORIGIN` / `איך הכל התחיל`
- **Heading:** `It started with Berger` / `הכל התחיל מברגר`
- **English:**
  - A close friend named **Berger** was prepping for a big-tech coding interview and asked how to actually structure his practice. Instead of dumping a messy list of links into a chat thread, I spun up a **playful AI-powered mini-site as an inside joke** so he could drill problems without losing his mind.
  - He liked it far more than either of us expected. What started as **a weekend joke for 1 friend** quickly grew into a real engineering effort: **a continuous topic map, a strict 15-case judge, and timed exam rooms** built to feel like the actual interview.
  - Watching **students and junior engineers** struggle to get structured prep while the best tools sit behind pricey subscriptions made the rule obvious: **keep it 100% free and open**, tailor it for **Israeli and global hiring**, support full Hebrew RTL, and refuse to cut corners on craft.
- **Hebrew:**
  - חבר טוב בשם **ברגר** התראיין לחברה גדולה ושאל איך מתכוננים לראיונות קוד ואיך ניגשים נכון לבעיות. במקום לשלוח לו עוד הודעת וואטסאפ ארוכה עם רשימת קישורים וטיפים ידנית, הרמתי עבורו **כבדיחה פנימית מיני-אתר מבוסס AI** שיהפוך את התרגול לקצת יותר משחקי ופחות מדכא.
  - ברגר התלהב הרבה יותר מהצפוי. מה שהתחיל כ**פרויקט סוף שבוע לחבר אחד** התגלגל מהר מאוד לפלטפורמה שלמה: **מפת למידה מסודרת, שופט קוד אמין, סימולטור ראיונות, האתגר היומי**, ואפילו יום מנוחה בשבת שלא שובר רצף.
  - מהיכרות מקרוב עם כמה קשה ל**סטודנטים וג'וניורים** למצוא הכנה ממוקדת ואיכותית בלי לשלם על מנויי פרימיום יקרים, העיקרון נקבע מהרגע הראשון: **הכל פתוח וחינמי לכולם**, עם התאמה אמיתית ל**שוק הישראלי**, חברות שמגייסות בארץ ותמיכה מלאה בעברית.

#### 3b. Vision
- **Eyebrow:** `THE VISION` / `החזון`
- **Heading:** `Where we are headed` / `לאן אנחנו מכוונים`
- **English:**
  - Today, Leet-For-Berger ships **{problems} problems across 8 languages**, a **continuous 6-tier map**, a **daily quiz with a live leaderboard**, company sets with Israeli hiring filters, and reminders that respect a **Shabbat-friendly rest day**.
  - We are just getting started. Our goal is to become **the open standard for technical interview prep**: a **live Socratic AI mentor** that nudges without spoiling, **real-time head-to-head battles** with friends, deeper coverage of every hiring team that matters, and a workspace that stays **fast, honest, and free for everyone**.
- **Hebrew:**
  - היום כבר יש ב-Leet-For-Berger **{problems} בעיות ב-8 שפות**, **מפת למידה רציפה ב-6 שלבים**, **החידון היומי עם טבלת מובילים**, סימולטור ראיונות, תרגול ממוקד לפי חברות בארץ ובעולם, ותזכורות חכמות שמכבדות **יום מנוחה**.
  - אבל זו רק ההתחלה. **החזון שלנו** הוא להפוך לסטנדרט הפתוח להכנה לראיונות טכניים: **מנטור AI סוקרטי** שמכוון בזמן אמת בלי לחשוף את הפתרון, **קרבות קוד חיים** מול חברים, כיסוי מעמיק לכל חברת הייטק רלוונטית, וסביבה שבה **התרגול חד, מהיר ושקוף** - בלי חומות תשלום ובלי פוזה.

### Section 4: Principles, Satire Toggle & Comparison

- **Eyebrow:** `PRINCIPLES` / `עקרונות`
- **Heading:** `What we believe` / `במה אנחנו מאמינים`
- **Subhead:** `Same platform. 2 very different slide decks.` / `אותה פלטפורמה. 2 מצגות שונות לגמרי.`
- **Toggle:** `Plain talk` | `Enterprise 360°` / `תכל'ס` | `תאגיד 360°`
- **Mode caption (optional):**
  - `plain`: `Direct developer talk, zero slide-deck fluff.` / `עברית ישירה של מפתחים, בלי ז'רגון של מצגות.`
  - `corporate`: `Optimized for stakeholders, board decks, and strategy consultants.` / `מותאם לבעלי עניין, ישיבות דירקטוריון ויועצי אסטרטגיה.`

**4 Beliefs (`en`):**
1. Plain: **A map beats an endless list.** `{topics}` topics wired by prerequisites so you always know what to learn next, not just what to grind.
   Corporate: **360° agile knowledge topologies.** Empowering cross-functional algorithmic human capital through next-gen prerequisite alignment in a hybrid paradigm.
2. Plain: **A judge that cannot lie.** 15 cases per run (5 visible, 10 hidden), verified in CI across 8 languages, with 0 fake verdicts.
   Corporate: **Holistic compiler synergy at scale.** Delivering outcome-driven, Client-Zero execution excellence across 8 mission-critical runtime verticals.
3. Plain: **Actually free, not "free until click 3."** Engineered to run on `$0` infrastructure with 0 paywalls, 0 ads, and 0 data brokers.
   Corporate: **Zero-burn-rate capital efficiency.** Maximizing long-term stakeholder value through disruptive `$0` cloud unit economics (because no VC gave us a corporate card).
4. Plain: **Built for humans, not streak-addicted robots.** A configurable Shabbat-friendly rest day that protects your streak, native Hebrew RTL, and software that does not take itself too seriously.
   Corporate: **Multicultural work-life-balance orchestration.** Operationalizing sustainable developer velocity across the entire value chain with turnkey rest-day governance.

**4 Beliefs (`he`):**
1. תכל'ס: **מפה מנצחת רשימה אינסופית.** `{topics}` נושאים עם קשרי קדם ברורים, כדי שתמיד יהיה ברור מה השלב הבא ולמה לומדים אותו.
   תאגיד 360°: **מינוף טופולוגיות ידע אג'יליות 360°.** יצירת מסע משתמש הוליסטי הממקסם הון אנושי אלגוריתמי בסביבה היברידית ודינמית.
2. תכל'ס: **שופט שלא משקר.** 15 בדיקות בכל הרצה (5 גלויות, 10 מוסתרות), אימות CI בכל 8 השפות, ואפס תוצאות מזויפות.
   תאגיד 360°: **סינרגיית קומפיילר מונחית-דאטה מקצה לקצה.** מערך בקרת איכות רב-שכבתי במודל Zero-Trust, עם עמידות תפעולית של 15 נקודות מגע (5 גלויות לבעלי עניין, 10 בארכיון האסטרטגי).
3. תכל'ס: **חינם באמת, לא "חינם עד הקליק השלישי".** כל המערכת בנויה לרוץ על תשתית של `$0` - בלי למכור מידע, בלי פרסומות ובלי חומת תשלום שמתחבאת מאחורי הפתרון.
   תאגיד 360°: **אסטרטגיית Burn-Rate אפסית ויעילות הונית פורצת דרך.** מודל תמחור משבש שוק ב-`$0`, הנתמך בהיעדר מוחלט של כרטיס אשראי של משקיעים.
4. תכל'ס: **תרגול שבנוי לבני אדם.** יום מנוחה בשבת שלא שובר רצף, עברית מלאה ב-RTL, והומור שלא לוקח את עצמו ברצינות מדי.
   תאגיד 360°: **מערך Work-Life-Balance רב-תרבותי בר-קיימא.** שילוב פרואקטיבי של חלון השבתה שבועי (שבת) לחיזוק שימור המשתמשים לאורך כל שרשרת הערך.

**Comparison (`Us vs. the usual grind` / `אנחנו מול התרגול הרגיל`):**
1. `3,000 unsorted problems and a vague feeling of dread.` -> `1 continuous {topics}-topic map and a 131-problem core path.`
   `רשימה של 3,000 בעיות בלי סדר ובלי הקשר.` -> `מפה רציפה ומסלול ליבה של 131 דפוסים שמתקדמים שלב אחרי שלב.`
2. `Pay $35/month just to see which companies ask what.` -> `{companies} companies unlocked for $0, with an Israel hiring filter built in.`
   `מנוי פרימיום יקר רק כדי לראות אילו בעיות שואלים בכל חברה.` -> `{companies} חברות ופילטר "מגייסות בישראל" פתוחים לכולם בחינם.`
3. `Keep Shabbat or take a Saturday off? Back to a 0-day streak.` -> `A built-in rest day (Saturday by default) that protects your streak.`
   `שומרים שבת? הרצף מתאפס במוצאי שבת.` -> `יום מנוחה מוגדר מראש (שבת כברירת מחדל) ששומר על הרצף בלי תירוצים.`
4. `Cookie walls, ad trackers, and popups begging for an upgrade.` -> `0 ads, 0 analytics scripts, and 0 tracking cookies.`
   `באנר עוגיות שמכסה חצי מסך ועשרות טראקרים ברקע.` -> `0 פרסומות, 0 אנליטיקס ו-0 עוגיות מעקב.`

### Section 5: Investor Relations (`Series $0`) & Under the Hood

#### 5a. Investor Wall
- **Eyebrow:** `INVESTOR RELATIONS` / `קשרי משקיעים`
- **Heading:** `Backed by incredible investors (Series $0)` / `מגובה במשקיעים מובילים (Series $0)`
- **Subhead:** `0 venture funds, 0 board seats, 0 dilution, and 100% free-tier infrastructure pulling overtime.` / `אפס קרנות הון סיכון, אפס דילול, ו-100% תשתית חינמית שסוחבת הכל על הגב.`
- **6 Tiles:**
  1. `GitHub Pages` - `Static hosting · $0/mo` / `אחסון האתר · $0 לחודש`
  2. `Oracle Always Free` - `5-language runner (no $110B acquisition required)` / `שרת הרצה ל-5 שפות (בלי רכישה ב-110 מיליארד דולר)`
  3. `Cloudflare Workers` - `Edge gate & rate limiting · 100,000 req/day` / `אבטחה, ניתוב ועד 100,000 בקשות ביום`
  4. `Supabase Free Tier` - `Auth, cloud sync, and Web Push` / `התחברות, סנכרון התקדמות ותזכורות Web Push`
  5. `Web Workers & WASM` - `JS, TS, Python, and SQL right inside your tab` / `הרצת JS, TS, Python ו-SQL ישירות בדפדפן`
  6. `Claude Code & Antigravity` - `Engineering & code review · sponsored by personal AI subscriptions` / `צוות הפיתוח וה-Code Review · בחסות מנויי ה-AI הפרטיים`

#### 5b. Under the Hood (4 Interactive Tabs)
- **Eyebrow:** `ARCHITECTURE` / `ארכיטקטורה`
- **Heading:** `Under the hood` / `מתחת למכסה המנוע`
- **Subhead:** `No black boxes. Here is how a static site runs real code in 8 languages for $0.` / `4 החלטות הנדסיות שמחזיקות את הכל מהיר, אמין וב-$0 תשתית.`
- **Tabs:**
  1. `15-case judge` / `שופט 15 בדיקות` (`5 visible · 10 hidden · deterministic`):
     - `en`: Your code runs inside an isolated Web Worker with a per-case watchdog that stops infinite loops cold. Expected outputs never leave the page, so user code has nothing to peek at. Every hidden case is deterministic and redacted before it ever touches the UI.
     - `he`: הקוד רץ בתוך Web Worker מבודד עם watchdog לכל בדיקה. התשובות הצפויות לעולם לא נכנסות אל ה-Worker - אז גם אם הקוד ינסה "להציץ" בסביבת הריצה, אין לו מה לקרוא.
  2. `Zero bundler` / `אפס Bundler` (`Vanilla ES modules · ADR 0001 & 0008`):
     - `en`: The entire app ships as plain ES modules straight from disk. No framework runtime, no bundler pipeline, and no megabytes of hydrated boilerplate. Each problem loads lazily on open so the landing view stays instant.
     - `he`: Vanilla ES Modules נקיים שמוגשים ישירות לדפדפן, בלי שלב בנייה. כל בעיה נטענת רק ברגע שפותחים אותה (ADR 0008), כדי שהאתר יעלה בשבריר שנייה.
  3. `8 languages + SQL` / `8 שפות + SQL` (`Local WASM + Piston runner · ADR 0005`):
     - `en`: JavaScript, TypeScript, Python (Pyodide), and SQL (SQLite WASM) execute locally in your browser. Java, C++, C, C#, and Go run on a Piston VM behind a Cloudflare Worker. Every shipped solution must pass all 15 tests in every language before it merges.
     - `he`: Python, JS, TS ו-SQL רצות מקומית בדפדפן. Java, C++, C, C# ו-Go רצות על שרת Piston מאחורי Cloudflare Worker. כל פתרון באתר עובר בדיקת CI אוטומטית בכל 8 השפות לפני העלייה לאוויר.
  4. `Atlas map` / `מפת Atlas` (`van Wijk & Nuij camera · WCAG tested`):
     - `en`: The curriculum lives on a single SVG canvas with smooth zoom-and-pan flight instead of nested menus. Labels appear only when they fit without overlapping, and automated tests verify contrast across Dark, Light, and every code theme.
     - `he`: עולם SVG אחד עם מצלמת זום חלקה (van Wijk & Nuij), תוויות שמופיעות רק כשהן נכנסות לשדה הראייה, ומראה אתר שעובר בדיקות ניגודיות אוטומטיות גם ב-Dark וגם ב-Light.

### Section 6: Timeline & Easter Eggs

#### 6a. Timeline
- **Eyebrow:** `MILESTONES` / `אבני דרך`
- **Heading:** `How the joke got out of hand` / `ציר הזמן: מבדיחה פנימית לפלטפורמה`
- **5 stops:**
  1. `01 · The Berger mini-site` / `תחנה 1 · הבדיחה של ברגר`
     - `en`: A playful AI-powered mini-site built as an inside joke for a friend before his interview, shipped in vanilla JS with 0 build step (ADR 0001).
     - `he`: מיני-אתר מבוסס AI שנבנה כבדיחה פנימית לחבר לפני ראיון, על טהרת Vanilla JS בלי שלב Build (ADR 0001).
  2. `02 · The 15-case judge and 8 languages` / `תחנה 2 · השופט ו-8 השפות`
     - `en`: Added the strict 15-test harness, seeded complexity growth checks (ADR 0004), and a free remote runner for Java, C++, C, C#, and Go (ADR 0005).
     - `he`: שופט של 15 בדיקות בכל הרצה, מדידת גידול סיבוכיות בזמן אמת (ADR 0004) ושרת הרצה חינמי ל-Java, C++, C, C# ו-Go (ADR 0005).
  3. `03 · Atlas design system and continuous map` / `תחנה 3 · שפת Atlas והמפה הרציפה`
     - `en`: Audited 63 sites, moved to the Atlas hex language, and rebuilt the curriculum as 1 continuous `{topics}`-topic map (ADR 0010).
     - `he`: מחקר של 63 אתרים, מעבר לשפת המשושים ובניית מפה אינטראקטיבית אחת של `{topics}` נושאים (ADR 0010).
  4. `04 · Israeli hiring data and the daily quiz` / `תחנה 4 · השוק הישראלי והחידון היומי`
     - `en`: Mapped `{companies}` companies with an Israel hiring filter, shipped a bilingual concept quiz with a live leaderboard, and built rest days into every streak.
     - `he`: `{companies}` חברות עם פילטר משרות בישראל, חידון מושגים דו-לשוני עם טבלת מובילים ויום מנוחה מובנה לרצפים.
  5. `05 · Full Hebrew RTL and Web Push` / `תחנה 5 · עברית מלאה ב-RTL והתראות Push`
     - `en`: Launched native right-to-left Hebrew across the shell, interactive guided tours, an installable mobile app, and a day/night reminder clock (ADR 0011).
     - `he`: תמיכה מלאה מימין לשמאל, הדרכות אינטראקטיביות, שעון תזכורות ואפשרות התקנה לנייד (ADR 0011).

#### 6b. Culture & Easter Eggs
- **Eyebrow:** `HOUSE RULES & EASTER EGGS` / `מאחורי הקלעים`
- **Heading:** `Small details we refused to cut` / `מאחורי הקלעים: הפרטים הקטנים`
- **3 cards:**
  1. `Shuvat Light Pink`:
     - `en`: A classmate named Shuvat said she wanted a "girls' IDE." So she got her own contrast-checked pink code theme, and every time you switch to it, a toast honors Grace Hopper, Margaret Hamilton, or Ada Lovelace.
     - `he`: שובת, חברה מהלימודים, אמרה שהיא אוהבת "IDE של בנות". אז היא קיבלה צבעי קוד ורודים משלה שעוברים בדיקות ניגודיות מחמירות - וכמחווה לחלוצות התחום, כל מעבר אליהם מזכיר את גרייס הופר, מרגרט המילטון ועדה לאבלייס.
  2. `Dark Berger and Light mode roasts` / `Dark Berger וההומור על Light mode`:
     - `en`: Switch to Light mode and the site asks who hurt you, then hands you an escape hatch back to dark. Pick Dark Berger and you get the house special: well done, the only way to serve it.
     - `he`: כשעוברים ל-Light mode, האתר שואל "מי פגע בך?" ומציע כפתור חירום חזרה ל-Dark mode. כשבוחרים ב-Dark Berger? מנת הבית, עשוי היטב.
  3. `Shabbat rest days and 0 cookie banners` / `יום מנוחה בשבת ואפס עוגיות מעקב`:
     - `en`: Keeping Shabbat should not cap your streak at 6 days, so a configurable rest day is built into every calendar and reminder. And if you are wondering where the giant cookie banner went: there is none, because there is no tracking.
     - `he`: אף אחד לא צריך להיתקע על רצף של 6 ימים בגלל שבת - לכן יום מנוחה מובנה בכל רצף, בלוח השנה ובתזכורות. ואם תהיתם איפה מסתתר באנר אישור העוגיות הענק: אין כזה, כי אין כאן אנליטיקס ואין מעקב.

### Section 7: Builder Card & Closing Action Rows

- **Eyebrow:** `WHO BUILT THIS` / `מי מאחורי זה`
- **Badge:** `Board of 1` / `דירקטוריון של אדם אחד`
- **Name:** `Roy Carmelli` / `רועי כרמלי` *(links reuse `AUTHOR_LINKS` + `creditLinkName` from `src/js/data/credit.js`)*
- **Affiliation:** `Computer Science & Brain Sciences, Bar-Ilan University` / `מדעי המחשב ומדעי המוח, אוניברסיטת בר-אילן`
- **Bio:**
  - `en`: Built solo alongside Claude Code and Antigravity, sponsored by his own personal AI subscriptions. Currently serving as CEO, CTO, designer, DevOps, QA, and support desk.
  - `he`: נבנה לבד יחד עם Claude Code ו-Antigravity (בחסות מנויי ה-AI הפרטיים): מנכ"ל, סמנכ"ל טכנולוגיות, מעצב, DevOps ומוקד תמיכה באדם אחד.
- **4 Hairline Closing Action Rows:**
  1. `Not sure where to start?` -> `Explore the map` (`#/map`) | `לא בטוחים מאיפה להתחיל?` -> `לפתוח את המפה`
  2. `Interviewing at a specific company soon?` -> `Practice by company` (`#/companies`) | `מתכוננים לראיון בחברה מסוימת?` -> `לתרגל לפי חברות`
  3. `Got 5 minutes for a quick warm-up?` -> `Try the daily challenge` (`#/daily`) | `מחפשים אתגר קצר של 5 דקות?` -> `לעבור לאתגר היומי`
  4. `Want to read the code or drop a star?` -> `View on GitHub` (`https://github.com/Royc4515/leet-for-berger`) | `סקרנים להציץ בקוד או להשאיר כוכב?` -> `לצפות במאגר ב-GitHub`
