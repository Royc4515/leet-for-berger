/**
 * The About page (`#/about`): every line of its copy in English and Hebrew, and the small rules
 * that turn it into one language with live numbers (owner's request, docs/archive/ABOUT_PLAN.md).
 *
 * The page sells what ships today and where it is headed, with a self-aware corporate satire mode
 * (`Enterprise 360°`). Its copy was approved line by line by the owner, so a change to a line here
 * is a copy change: it goes through the owner like the theme quips do (docs/I18N.md).
 *
 * Numbers that grow as content ships (problems, topics, companies, the core path) are never typed
 * into the copy: they are `{placeholders}` filled from counts the view passes in, and a missing
 * count throws, so `{problems}` can never reach the page. Highlighted phrases are marked `**...**`
 * and split by `emSegments()` into text segments the view draws with `h()` (no `innerHTML`).
 *
 * Pure: no DOM, no clock; the language is a parameter (`lang = 'en'`). Unit-tested in
 * tests/about.test.js.
 */

import { AUTHOR_NAME } from './credit.js';

/** @typedef {'en'|'he'} Lang */
/** @typedef {'plain'|'corporate'} AboutMode */
/** @typedef {{ problems: number, topics: number, companies: number, path: number }} AboutCounts */
/** @typedef {import('./em-text.js').EmSegment} EmSegment */

/** One line of copy in both languages. */
const t = (en, he) => ({ en, he });

/**
 * A self-hosted logo under src/brand/, as an absolute URL (the same way company-loader.js
 * resolves company logos), so the page never asks a third party for an image.
 */
const mark = (file) => new URL(`../../brand/${file}`, import.meta.url).href;

/** Freezes a tree all the way down, so a view cannot edit the shared copy by accident. */
function deepFreeze(node) {
  if (node && typeof node === 'object' && !Object.isFrozen(node)) {
    Object.freeze(node);
    for (const value of Object.values(node)) deepFreeze(value);
  }
  return node;
}

/**
 * The page's sections, top to bottom. Their ids double as anchors and e2e hooks, so renaming one
 * is a breaking change for the view and the smoke test.
 * @type {ReadonlyArray<string>}
 */
export const ABOUT_SECTIONS = Object.freeze(['hero', 'facts', 'story', 'principles', 'backing', 'history', 'builder']);

/**
 * All of the page's copy. A leaf is `{ en, he }`; anything else (hrefs, product names, the
 * author's name) is the same in both languages and stays a plain value.
 */
export const ABOUT_COPY = deepFreeze({
  hero: {
    eyebrow: t(`About Leet-For-Berger`, `אודות Leet-For-Berger`),
    // Owner's pick (copy pass, variant A as "what started as..."). The ** part is the headline's second,
    // quieter line in the two-tone hero; draw it with emSegments() and strip the markers for aria-label
    title: t(
      `What started as an inside joke for a friend **is now a free, open map for coding interviews.**`,
      `מה שהתחיל כבדיחה פנימית לחבר **הפך למפה פתוחה וחינמית לראיונות קוד.**`,
    ),
    lead: t(
      `Interview prep the way it should be: 1 continuous map, a 15-case judge you can trust, 8 languages, Israeli and global hiring data, and 0 paywalls.`,
      `הכנה לראיונות קוד כמו שהיא צריכה להיות: מפה רציפה אחת, שופט של 15 בדיקות שאפשר לסמוך עליו, 8 שפות, נתוני גיוס מישראל ומהעולם, ו-0 חומות תשלום.`,
    ),
    primary: { label: t(`Explore the map`, `לפתוח את המפה`), href: '#/map' },
    secondary: { label: t(`Browse problems`, `לעבור לבעיות`), href: '#/' },
    widget: {
      header: t(`Judge preview · 15 cases`, `תצוגת השופט · 15 בדיקות`),
      split: t(`5 visible · 10 hidden`, `5 גלויות · 10 מוסתרות`),
      // don't touch / the widget is an animation, and saying so keeps "0 fake verdicts" true (decision log 2026-11-29)
      caption: t(
        `An animation of a Submit. On a problem, the real judge runs your code.`,
        `הדמיה של הגשה. בבעיה עצמה, השופט האמיתי מריץ את הקוד שלך.`,
      ),
      idle: t(`Play the verdict`, `להפעיל את ההדמיה`),
      // English loading text ends in "...", Hebrew in "…", as everywhere else on the site
      running: t(`Running 15 cases...`, `מריץ 15 בדיקות…`),
      replay: t(`Play again`, `להפעיל שוב`),
      verdict: t(`Accepted · 15 / 15`, `Accepted · 15 / 15`),
    },
    progress: {
      zero: t(`Solve a problem to light your first hex.`, `פתרון ראשון ידליק את המשושה הראשון על המפה.`),
      one: t(`You have already lit 1 hex on the map.`, `משושה 1 כבר דולק על המפה שלך.`),
      many: t(`You have already lit {solved} hexes on the map.`, `{solved} משושים כבר דולקים על המפה שלך.`),
    },
  },

  facts: {
    plain: [
      { value: '{problems}', label: t(`CI-verified problems`, `בעיות מאומתות ב-CI`) },
      { value: '8', label: t(`Languages + SQL`, `שפות תכנות + SQL`) },
      { value: '15', label: t(`Tests per run (5 visible, 10 hidden)`, `בדיקות בכל הרצה (5 גלויות, 10 מוסתרות)`) },
      { value: '{topics}', label: t(`Topics on 1 continuous map`, `נושאים על מפה רציפה אחת`) },
      { value: '{companies}', label: t(`Companies (Israel hiring filter included)`, `חברות (כולל מגייסות בישראל)`) },
      // $0 for everyone: the personal AI subscriptions paid for the build, not for running it (owner, 2026-11-29)
      { value: '$0', label: t(`Subscription and infra cost`, `עלות מנוי ותשתית`) },
    ],
    corporate: [
      { value: '1', label: t(`Full-time headcount across 1 country (plus your browser tab)`, `כוח אדם במשרה מלאה, במדינה 1 (ועוד הלשונית שפתוחה עכשיו)`) },
      { value: '$0', label: t(`Total M&A spend since founding`, `תקציב מיזוגים ורכישות (M&A) מאז היום הראשון`) },
      { value: '0', label: t(`Alignment syncs scheduled per quarter`, `ישיבות סטטוס ו"בואו ניישר קו" ברבעון`) },
      { value: '360°', label: t(`Synergistic value for algorithmic stakeholders`, `ערך סינרגטי מונחה-דאטה לכל בעלי העניין האלגוריתמיים`) },
      { value: '100%', label: t(`Strategic leverage of the internet's Free Tier`, `מינוף אסטרטגי של ה-Free Tier הגלובלי`) },
      { value: '0', label: t(`Consent modals blocking your screen`, `פופאפים של עוגיות שדורשים "העדפות פרטיות"`) },
    ],
  },

  story: {
    // First person singular: a solo project saying "we" would be the pose the satire mocks
    origin: {
      eyebrow: t(`The origin`, `איך הכל התחיל`),
      heading: t(`It started with Berger`, `הכל התחיל מברגר`),
      paragraphs: [
        t(
          `A close friend named **Berger** was preparing for a big-tech coding interview and asked me how to actually practice. Instead of sending him a long chat full of links, I built him **a playful AI-powered mini-site as an inside joke**, so he could drill problems without losing his mind.`,
          `חבר קרוב בשם **ברגר** התכונן לראיון קוד בחברה גדולה ושאל אותי איך מתאמנים נכון. במקום לשלוח לו עוד הודעת וואטסאפ ארוכה עם קישורים, בניתי לו **מיני-אתר מבוסס AI כבדיחה פנימית**, כדי שהתרגול יהיה קצת יותר משחק ופחות סיוט.`,
        ),
        t(
          `He liked it far more than either of us expected. What started as **a weekend joke for 1 friend** turned into a real engineering project: **a continuous topic map, a strict 15-case judge, and timed exam rooms** that feel like the actual interview.`,
          `ברגר התלהב הרבה יותר ממה שמישהו מאיתנו ציפה. מה שהתחיל כ**בדיחה של סוף שבוע לחבר אחד** הפך לפרויקט הנדסי אמיתי: **מפת נושאים רציפה, שופט קפדני של 15 בדיקות וחדרי מבחן עם שעון** שמרגישים כמו הראיון עצמו.`,
        ),
        t(
          `Along the way I kept seeing **students and junior engineers** struggle to find structured prep while the best tools sit behind pricey subscriptions. So the rule was set early: **100% free and open**, tailored to **Israeli and global hiring**, in full Hebrew as well as English, with no corners cut on craft.`,
          `בדרך ראיתי שוב ושוב כמה קשה ל**סטודנטים וג'וניורים** למצוא הכנה מסודרת, כשהכלים הטובים נעולים מאחורי מנויים יקרים. אז הכלל נקבע מוקדם: **הכל חינמי ופתוח**, מותאם ל**גיוס בישראל ובעולם**, בעברית מלאה ובאנגלית, בלי לוותר על איכות.`,
        ),
      ],
    },
    vision: {
      eyebrow: t(`The vision`, `החזון`),
      heading: t(`Where this is headed`, `לאן זה הולך`),
      paragraphs: [
        t(
          `Today Leet-For-Berger ships **{problems} problems in 8 languages and SQL**, a **continuous 6-tier map**, a **daily quiz with a live leaderboard**, an interview simulator, and company sets with an Israel hiring filter.`,
          `היום יש ב-Leet-For-Berger **{problems} בעיות ב-8 שפות וב-SQL**, **מפה רציפה ב-6 שלבים**, **חידון יומי עם טבלת מובילים**, סימולציית ראיון ותרגול לפי חברות, כולל סינון למגייסות בישראל.`,
        ),
        t(
          `This is the start. The goal is **the open standard for technical interview prep**: a **live Socratic AI mentor** that nudges without spoiling, **real-time battles** against friends, deeper coverage of every hiring team that matters, and a workspace that stays **fast, honest, and free for everyone**.`,
          `וזו רק ההתחלה. המטרה: **הסטנדרט הפתוח להכנה לראיונות טכניים**. **מנטור AI סוקרטי** שמכוון בזמן אמת בלי לגלות את הפתרון, **קרבות קוד חיים** מול חברים, כיסוי עמוק של כל צוות גיוס שחשוב, וסביבת תרגול **מהירה, כנה וחינמית לכולם**.`,
        ),
      ],
    },
  },

  principles: {
    eyebrow: t(`Principles`, `עקרונות`),
    heading: t(`What this is built on`, `על מה זה בנוי`),
    subhead: t(`Same platform. 2 very different slide decks.`, `אותה פלטפורמה. 2 מצגות שונות לגמרי.`),
    // The accessible name of the satire toggle (segmented() needs one); it also flips the Fast Facts
    toggleLabel: t(`Copy tone`, `סגנון הניסוח`),
    modes: {
      plain: {
        label: t(`Plain talk`, `תכל'ס`),
        caption: t(`Direct developer talk, zero slide-deck fluff.`, `עברית ישירה של מפתחים, בלי ז'רגון של מצגות.`),
      },
      corporate: {
        label: t(`Enterprise 360°`, `תאגיד 360°`),
        caption: t(`Optimized for stakeholders, board decks, and strategy consultants.`, `מותאם לבעלי עניין, ישיבות דירקטוריון ויועצי אסטרטגיה.`),
      },
    },
    // Each fact has one home on the page: the rest day lives in belief 4 and comparison row 3 only
    beliefs: [
      {
        plain: {
          title: t(`A map beats an endless list.`, `מפה מנצחת רשימה אינסופית.`),
          body: t(
            `{topics} topics wired by prerequisites, so you always know what to learn next, not just what to grind.`,
            `{topics} נושאים עם קשרי קדם ברורים, כדי שתמיד יהיה ברור מה השלב הבא, ולא רק לפתור באקראי.`,
          ),
        },
        corporate: {
          title: t(`360° agile knowledge topologies.`, `מינוף טופולוגיות ידע אג'יליות 360°.`),
          body: t(
            `Empowering cross-functional algorithmic human capital through next-gen prerequisite alignment in a hybrid paradigm.`,
            `יצירת מסע משתמש הוליסטי הממקסם הון אנושי אלגוריתמי בסביבה היברידית ודינמית.`,
          ),
        },
      },
      {
        plain: {
          title: t(`A judge that cannot lie.`, `שופט שלא משקר.`),
          body: t(
            `15 cases per run, every solution verified in CI (8 languages, plus SQL), 0 fake verdicts.`,
            `15 בדיקות בכל הרצה, כל פתרון מאומת ב-CI (8 שפות, ועוד SQL), ו-0 תוצאות מזויפות.`,
          ),
        },
        corporate: {
          title: t(`Holistic compiler synergy at scale.`, `סינרגיית קומפיילר הוליסטית בקנה מידה.`),
          body: t(
            `Delivering outcome-driven, Client-Zero execution excellence across 8 mission-critical runtime verticals.`,
            `מצוינות ביצועית מוכוונת תוצאות בגישת Client-Zero, על פני 8 ורטיקלים קריטיים של זמני ריצה.`,
          ),
        },
      },
      {
        plain: {
          title: t(`Actually free, not "free until click 3."`, `חינם באמת, לא "חינם עד הקליק השלישי".`),
          body: t(`Runs on $0 infrastructure with 0 paywalls and 0 ads.`, `רץ על תשתית של $0, בלי חומת תשלום ובלי פרסומות.`),
        },
        corporate: {
          title: t(`Zero-burn-rate capital efficiency.`, `אסטרטגיית Burn-Rate אפסית ויעילות הונית פורצת דרך.`),
          body: t(
            `Maximizing long-term stakeholder value through disruptive $0 cloud unit economics (because no VC gave us a corporate card).`,
            `מודל תמחור משבש שוק ב-$0, הנתמך בהיעדר מוחלט של כרטיס אשראי של משקיעים.`,
          ),
        },
      },
      {
        plain: {
          title: t(`Built for humans, not streak-addicted robots.`, `תרגול שבנוי לבני אדם, לא לרובוטים שמכורים לרצף.`),
          body: t(
            `A rest day (Saturday by default) that protects your streak, native Hebrew right to left, and a site that does not take itself too seriously.`,
            `יום מנוחה (שבת כברירת מחדל) ששומר על הרצף, עברית מלאה מימין לשמאל, והומור שלא לוקח את עצמו ברצינות.`,
          ),
        },
        corporate: {
          title: t(`Multicultural work-life-balance orchestration.`, `מערך Work-Life-Balance רב-תרבותי בר-קיימא.`),
          body: t(
            `Operationalizing sustainable developer velocity across the entire value chain with turnkey rest-day (Saturday) governance.`,
            `שילוב פרואקטיבי של חלון השבתה שבועי (שבת) לחיזוק שימור המשתמשים לאורך כל שרשרת הערך.`,
          ),
        },
      },
    ],
    comparison: {
      heading: t(`Leet-For-Berger vs. the usual grind`, `Leet-For-Berger מול התרגול הרגיל`),
      usualLabel: t(`The usual grind`, `התרגול הרגיל`),
      oursLabel: t(`Leet-For-Berger`, `Leet-For-Berger`),
      rows: [
        {
          usual: t(`An endless list of unsorted problems and a vague feeling of dread.`, `רשימה אינסופית של בעיות, בלי סדר ובלי הקשר.`),
          ours: t(`1 continuous {topics}-topic map and a {path}-problem core path, easy to hard.`, `מפה רציפה של {topics} נושאים ומסלול ליבה של {path} בעיות, מהקל לקשה.`),
        },
        {
          // No competitor price: it goes stale and the repository cannot prove it (decision log)
          usual: t(`Pay a monthly subscription just to see which companies ask what.`, `לשלם על מנוי חודשי רק כדי לראות אילו בעיות שואלים בכל חברה.`),
          ours: t(`{companies} companies unlocked for $0, with an Israel hiring filter built in.`, `{companies} חברות וסינון "מגייסות בישראל" פתוחים לכולם ב-$0.`),
        },
        {
          usual: t(`Keep Shabbat or take a Saturday off? Back to a 0-day streak.`, `שומרים שבת או לוקחים חופש בשבת? הרצף חוזר ל-0.`),
          ours: t(`A built-in rest day (Saturday by default) that protects your streak.`, `יום מנוחה מובנה (שבת כברירת מחדל) ששומר על הרצף.`),
        },
        {
          usual: t(`Prep material in English only, written for someone else's job market.`, `חומרי הכנה רק באנגלית, שנכתבו לשוק עבודה אחר.`),
          ours: t(
            `Full Hebrew, right to left, while problems and code stay in English as in the real interview.`,
            `עברית מלאה מימין לשמאל, כשהבעיות והקוד נשארים באנגלית, כמו בראיון האמיתי.`,
          ),
        },
      ],
    },
  },

  backing: {
    investors: {
      eyebrow: t(`Investor relations`, `קשרי משקיעים`),
      heading: t(`Backed by incredible investors (Series $0)`, `מגובה במשקיעים מובילים (Series $0)`),
      subhead: t(
        `0 venture funds, 0 board seats, 0 dilution, and 100% free-tier infrastructure pulling overtime.`,
        `0 קרנות הון סיכון, 0 מושבים בדירקטוריון, 0 דילול, ו-100% תשתית חינמית שסוחבת הכל על הגב.`,
      ),
      // Logos at the owner's request (2026-11-29), drawn as the site draws company marks: the brand's
      // own colours on the warm logo plate. Sources and licences: src/brand/marks/README.md
      tiles: [
        { name: 'GitHub Pages', marks: [mark('marks/github.svg')], note: t(`Static hosting · $0/mo`, `אחסון האתר · $0 לחודש`) },
        { name: 'Oracle Always Free', marks: [mark('companies/oracle.webp')], note: t(`5-language runner (no acquisition required)`, `שרת הרצה ל-5 שפות (בלי צורך ברכישה)`) },
        { name: 'Cloudflare Workers', marks: [mark('marks/cloudflare-workers.svg')], note: t(`Edge gate & rate limiting · 100,000 req/day`, `אבטחה, ניתוב ועד 100,000 בקשות ביום`) },
        { name: 'Supabase Free Tier', marks: [mark('marks/supabase.svg')], note: t(`Auth, cloud sync, and Web Push`, `התחברות, סנכרון התקדמות ותזכורות Web Push`) },
        { name: 'Web Workers & WASM', marks: [mark('marks/webassembly.svg')], note: t(`JS, TS, Python, and SQL right inside your tab`, `הרצת JS, TS, Python ו-SQL ישירות בדפדפן`) },
        { name: 'Claude Code & Antigravity', marks: [mark('marks/claude.svg'), mark('marks/antigravity.svg')], note: t(`Engineering & code review · sponsored by personal AI subscriptions`, `צוות הפיתוח וה-Code Review · בחסות מנויי ה-AI הפרטיים`) },
      ],
      // Worded like the companies page's note (ui/views/companies.js); the view passes it to siteFooter({ note })
      trademark: t(
        `Names and logos are trademarks of their owners, used here only to name the free services this site runs on. No affiliation or endorsement.`,
        `השמות והלוגואים הם סימנים מסחריים של בעליהם, ומופיעים כאן רק כדי לציין את השירותים החינמיים שהאתר רץ עליהם. אין כאן קשר או המלצה מצד החברות.`,
      ),
    },
    hood: {
      eyebrow: t(`Architecture`, `ארכיטקטורה`),
      heading: t(`Under the hood`, `מתחת למכסה המנוע`),
      subhead: t(`4 engineering decisions that keep it fast, honest, and $0.`, `4 החלטות הנדסיות שמחזיקות את הכל מהיר, שקוף וב-$0.`),
      rows: [
        {
          summary: t(`15-case judge`, `שופט 15 בדיקות`),
          tag: t(`5 visible · 10 hidden · deterministic`, `5 גלויות · 10 מוסתרות · דטרמיניסטי`),
          body: t(
            `Browser languages run inside an isolated Web Worker with a per-case watchdog that stops infinite loops cold, and Java, C++, C, C#, and Go run in a sandboxed VM. Expected outputs never leave the page, so user code has nothing to peek at. Every hidden case is deterministic and redacted before it ever touches the UI.`,
            `שפות הדפדפן רצות בתוך Web Worker מבודד עם watchdog לכל בדיקה שעוצר לולאות אינסופיות, ו-Java, C++, C, C# ו-Go רצות ב-VM מבודד. התשובות הצפויות לא יוצאות מהדף, אז גם אם הקוד ינסה להציץ, אין לו מה לקרוא. כל בדיקה מוסתרת נוצרת באופן דטרמיניסטי, והנתונים שלה לא מגיעים לממשק בכלל.`,
          ),
        },
        {
          summary: t(`Zero bundler`, `אפס Bundler`),
          tag: t(`Vanilla ES modules · ADR 0001 & 0008`, `מודולים נקיים · ADR 0001, ADR 0008`),
          body: t(
            `The entire app ships as plain ES modules straight from disk. No framework runtime, no bundler pipeline, and no megabytes of hydrated boilerplate. Each problem loads lazily on open, so the landing view stays instant.`,
            `Vanilla ES Modules נקיים שמוגשים ישירות לדפדפן, בלי framework ובלי שלב בנייה. כל בעיה נטענת רק ברגע שפותחים אותה (ADR 0008), כדי שהאתר יעלה בשבריר שנייה.`,
          ),
        },
        {
          summary: t(`8 languages + SQL`, `8 שפות + SQL`),
          tag: t(`Local WASM + Piston runner · ADR 0005`, `WASM מקומי + שרת Piston · ADR 0005`),
          body: t(
            `JavaScript, TypeScript, Python (Pyodide), and SQL (SQLite WASM) run locally in your browser. Java, C++, C, C#, and Go run on a Piston VM behind a Cloudflare Worker. Every algorithm solution must pass all 15 tests in all 8 languages, and every SQL solution in SQLite, before it merges.`,
            `JavaScript, TypeScript, Python (Pyodide) ו-SQL (SQLite WASM) רצות מקומית בדפדפן. Java, C++, C, C# ו-Go רצות על שרת Piston מאחורי Cloudflare Worker. כל פתרון אלגוריתמי עובר את כל 15 הבדיקות בכל 8 השפות, וכל פתרון SQL ב-SQLite, ב-CI לפני שהוא נכנס לקוד.`,
          ),
        },
        {
          summary: t(`Atlas map`, `מפת Atlas`),
          tag: t(`van Wijk & Nuij camera · WCAG tested`, `מצלמת van Wijk & Nuij · נבדק לפי WCAG`),
          body: t(
            `The curriculum lives on a single SVG canvas with smooth zoom-and-pan flight instead of nested menus. Labels appear only when they fit without overlapping, and automated tests verify contrast across Dark, Light, and every code theme.`,
            `כל תוכנית הלימודים על משטח SVG אחד עם מצלמת זום חלקה (van Wijk & Nuij) במקום תפריטים מקוננים. תוויות מופיעות רק כשהן נכנסות בלי לחפוף, ובדיקות אוטומטיות מאמתות ניגודיות ב-Dark, ב-Light ובכל צבעי הקוד.`,
          ),
        },
      ],
    },
  },

  history: {
    timeline: {
      eyebrow: t(`Milestones`, `אבני דרך`),
      heading: t(`How the joke got out of hand`, `איך הבדיחה יצאה משליטה`),
      stops: [
        {
          label: t(`01 · The Berger mini-site`, `תחנה 1 · הבדיחה של ברגר`),
          body: t(
            `A playful AI-powered mini-site built as an inside joke for a friend before his interview, in vanilla JS with no build step (ADR 0001).`,
            `מיני-אתר מבוסס AI שנבנה כבדיחה פנימית לחבר לפני ראיון, על טהרת Vanilla JS בלי שלב בנייה (ADR 0001).`,
          ),
        },
        {
          label: t(`02 · The 15-case judge and 8 languages`, `תחנה 2 · השופט ו-8 השפות`),
          // Growth checks run after an Accepted Submit, not live while typing (ADR 0004)
          body: t(
            `Added the strict 15-test harness, seeded complexity growth checks (ADR 0004), and a free remote runner for Java, C++, C, C#, and Go (ADR 0005).`,
            `שופט של 15 בדיקות בכל הרצה, בדיקת קצב גידול על קלטים קבועים (ADR 0004) ושרת הרצה חינמי ל-Java, C++, C, C# ו-Go (ADR 0005).`,
          ),
        },
        {
          label: t(`03 · Atlas design system and continuous map`, `תחנה 3 · שפת Atlas והמפה הרציפה`),
          body: t(
            `Studied 63 sites, moved to the Atlas hex language, and rebuilt the curriculum as 1 continuous {topics}-topic map (ADR 0010).`,
            `מחקר של 63 אתרים, מעבר לשפת המשושים ובניית מפה רציפה אחת של {topics} נושאים (ADR 0010).`,
          ),
        },
        {
          label: t(`04 · Israeli hiring data and the daily quiz`, `תחנה 4 · השוק הישראלי והחידון היומי`),
          body: t(
            `Mapped {companies} companies with an Israel hiring filter and shipped a bilingual concept quiz with a live leaderboard.`,
            `{companies} חברות עם סינון למגייסות בישראל, וחידון מושגים דו-לשוני עם טבלת מובילים.`,
          ),
        },
        {
          label: t(`05 · Hebrew and Web Push`, `תחנה 5 · עברית והתראות Push`),
          body: t(
            `Launched right-to-left Hebrew across every browse page and guided tour, an installable phone app, and a day/night reminder clock (ADR 0011).`,
            `עברית מלאה מימין לשמאל בכל עמודי הגלישה וההדרכות, אפליקציה שאפשר להתקין בנייד ושעון תזכורות של יום ולילה (ADR 0011).`,
          ),
        },
      ],
    },
    eggs: {
      eyebrow: t(`House rules & Easter eggs`, `מאחורי הקלעים`),
      heading: t(`Small details I refused to cut`, `הפרטים הקטנים שלא ויתרתי עליהם`),
      cards: [
        {
          // The quips this card describes live in data/theme-quips.js; keep the two in step.
          // The theme's name is a product name, so it reads the same in Hebrew (as in the theme picker)
          title: t(`Shuvat Light Pink`, `Shuvat Light Pink`),
          body: t(
            `A classmate named Shuvat said she wanted a "girls' IDE." So she got her own contrast-checked pink code theme, and every time you switch to it, a toast honors Grace Hopper, Margaret Hamilton, or Ada Lovelace.`,
            `שובת, חברה מהלימודים, אמרה שהיא רוצה "IDE של בנות". אז היא קיבלה צבעי קוד ורודים משלה שעוברים בדיקות ניגודיות, וכל מעבר אליהם מזכיר את גרייס הופר, מרגרט המילטון או עדה לאבלייס.`,
          ),
        },
        {
          // The switch this card describes lives in state/livia-ghost.js, its lines in data/livia-quips.js.
          // The mode's name is a product name, so it reads the same in Hebrew (as on the switch)
          title: t(`Livia Ghost`, `Livia Ghost`),
          body: t(
            `A friend named Livia wanted the daily quiz without her score on the leaderboard. So she got a ghost mode: the quiz still counts toward her streak, and the board never sees it. Committed, never pushed.`,
            `ליויה, חברה, רצתה לשחק בחידון היומי בלי שהתוצאה שלה תופיע בטבלה. אז היא קיבלה מצב רפאים: החידון עדיין נספר לרצף שלה, והטבלה לא רואה כלום. commit בלי push.`,
          ),
        },
        {
          title: t(`Dark Berger and Light mode roasts`, `Dark Berger וההומור על Light mode`),
          body: t(
            `Switch to Light mode and the site asks who hurt you, then hands you an escape hatch back to dark. Pick Dark Berger and you get the house special: well done, the only way to serve it.`,
            `כשעוברים ל-Light mode, האתר שואל "מי פגע בך?" ומציע כפתור חירום חזרה ל-Dark mode. וכשבוחרים ב-Dark Berger? מנת הבית: עשוי היטב, הדרך היחידה להגיש אותו.`,
          ),
        },
        {
          // don't touch / must match privacy.html: the site does count visits anonymously ("Visit counts"), so never claim "no analytics" or "nothing tracks you" here
          title: t(`0 cookie banners`, `0 באנרים של עוגיות`),
          body: t(
            `If you are wondering where the giant cookie banner went: there is none, because there are no tracking cookies. No ad scripts, no "manage your preferences." Just an anonymous visit count.`,
            `אם תהיתם לאן נעלם באנר העוגיות הענק: אין כזה, כי אין כאן עוגיות מעקב. אין סקריפטים של פרסום ואין "ניהול העדפות". יש רק ספירת כניסות אנונימית.`,
          ),
        },
      ],
    },
  },

  builder: {
    eyebrow: t(`Who built this`, `מי מאחורי זה`),
    badge: t(`Board of 1`, `דירקטוריון של אדם אחד`),
    // don't touch / the name stays Latin in Hebrew too: credit.js keeps link text and accessible name in step (WCAG 2.5.3)
    name: AUTHOR_NAME,
    affiliation: t(`Computer Science & Brain Sciences, Bar-Ilan University`, `מדעי המחשב ומדעי המוח, אוניברסיטת בר-אילן`),
    bio: t(
      `Built solo alongside Claude Code and Antigravity, sponsored by personal AI subscriptions. Currently CEO, CTO, designer, DevOps, QA, and support desk.`,
      `נבנה לבד, יחד עם Claude Code ו-Antigravity, בחסות מנויי ה-AI הפרטיים: מנכ"ל, CTO, מעצב, DevOps, QA ומוקד תמיכה באדם אחד.`,
    ),
    // Said in the external link's accessible name, worded as the footer credit says it (credit.js)
    newTab: t(`opens in a new tab`, `נפתח בכרטיסייה חדשה`),
    closing: [
      { prompt: t(`Not sure where to start?`, `לא בטוחים מאיפה להתחיל?`), label: t(`Explore the map`, `לפתוח את המפה`), href: '#/map' },
      { prompt: t(`Interviewing at a specific company soon?`, `מתכוננים לראיון בחברה מסוימת?`), label: t(`Practice by company`, `לתרגל לפי חברות`), href: '#/companies' },
      { prompt: t(`Got 5 minutes for a quick warm-up?`, `מחפשים אתגר קצר של 5 דקות?`), label: t(`Try the daily challenge`, `לעבור לאתגר היומי`), href: '#/daily' },
      {
        prompt: t(`Want to read the code or drop a star?`, `סקרנים להציץ בקוד או להשאיר כוכב?`),
        label: t(`View on GitHub`, `לצפות במאגר ב-GitHub`),
        href: 'https://github.com/Royc4515/leet-for-berger',
        external: true,
      },
    ],
  },
});

/**
 * Lines the page shows before its counts are known (loading, a failed fetch) and the hero's scroll
 * cue. Kept apart from ABOUT_COPY because aboutContent() needs every count, and these must render
 * when the counts never arrive.
 */
const STATUS_COPY = deepFreeze({
  // English loading text ends in "...", Hebrew in "…", as everywhere else on the site
  loading: t(`Loading the About page...`, `טוען את עמוד האודות…`),
  errorTitle: t(`Could not load the About page`, `לא הצלחנו לטעון את עמוד האודות`),
  errorBody: t(`The live numbers could not be loaded. Check your connection and try again.`, `לא הצלחנו לטעון את המספרים העדכניים. כדאי לבדוק את החיבור ולנסות שוב.`),
  retry: t(`Try again`, `לנסות שוב`),
  back: t(`Back to problems`, `חזרה לבעיות`),
  scrollCue: t(`Scroll`, `גלילה`),
});

const COUNT_KEYS = Object.freeze(['problems', 'topics', 'companies', 'path']);

/** 'he' or 'en': any other value reads as English, the site's default. */
const pickLang = (lang) => (lang === 'he' ? 'he' : 'en');

/** A count the copy can show: a whole number, zero or more. */
const isCount = (n) => Number.isInteger(n) && n >= 0;

/** The counts the plain Fast Facts show (the corporate ones are fixed jokes). */
const PLAIN_FACT_KEYS = Object.freeze(['problems', 'topics', 'companies']);

/**
 * Checks every count the copy needs before anything is filled, so a page never half-renders.
 * @param {Partial<AboutCounts>|undefined} counts
 * @param {ReadonlyArray<string>} [keys] the counts to require
 * @returns {AboutCounts}
 */
function checkCounts(counts, keys = COUNT_KEYS) {
  for (const key of keys) {
    const value = counts && Object.hasOwn(counts, key) ? counts[key] : undefined;
    if (!isCount(value)) throw new TypeError(`about: count "${key}" must be a whole number >= 0, got ${String(value)}`);
  }
  return /** @type {AboutCounts} */ (counts);
}

/** Replaces each `{name}` with its value; an unknown name throws rather than showing braces. */
function fill(text, values) {
  return text.replace(/\{(\w+)\}/g, (_, name) => {
    // Own keys only: a name inherited from a prototype is not a count
    if (!Object.hasOwn(values, name)) throw new TypeError(`about: no value for {${name}}`);
    return String(values[name]);
  });
}

/** True for a `{ en, he }` leaf. */
const isLeaf = (node) => node !== null && typeof node === 'object' && typeof node.en === 'string' && typeof node.he === 'string';

/** The tree in one language: leaves become filled strings, plain strings are filled too, the rest is kept. */
function resolve(node, lang, values) {
  if (isLeaf(node)) return fill(node[lang], values);
  if (typeof node === 'string') return fill(node, values);
  if (Array.isArray(node)) return node.map((child) => resolve(child, lang, values));
  if (node && typeof node === 'object') {
    return Object.fromEntries(Object.entries(node).map(([key, value]) => [key, resolve(value, lang, values)]));
  }
  return node;
}

/**
 * The whole page's copy in one language, with live counts filled in. Highlighted phrases keep
 * their `**...**` markers; pass a paragraph to `emSegments()` to draw it. Leaves out the Fast
 * Facts (`buildAboutMetrics()`) and the progress line (`heroProgressLine()`).
 * @param {Lang|string} [lang] 'he' for Hebrew, anything else for English
 * @param {AboutCounts} counts live numbers: shipped problems, map topics, companies, core path length
 * @returns {object} the resolved tree, shaped like ABOUT_COPY (minus `facts` and `hero.progress`) with strings for leaves
 * @throws {TypeError} when a count is missing or not a whole number >= 0
 */
export function aboutContent(lang = 'en', counts) {
  const values = checkCounts(counts);
  // The progress line depends on the visitor, not the catalog: heroProgressLine() serves it.
  // The Fast Facts depend on the satire mode: buildAboutMetrics() serves them, so the view has one way to draw them
  const { progress: _perVisitor, ...hero } = ABOUT_COPY.hero;
  const { facts: _perMode, ...rest } = ABOUT_COPY;
  // Hrefs and names hold no braces, so filling plain strings too is safe and keeps one code path
  return deepFreeze(resolve({ ...rest, hero }, pickLang(lang), values));
}

/**
 * The page's loading, error and scroll-cue lines, which render before (or without) the counts.
 * @param {Lang|string} [lang]
 * @returns {Readonly<{ loading: string, errorTitle: string, errorBody: string, retry: string, back: string, scrollCue: string }>}
 */
export function aboutStatusCopy(lang = 'en') {
  const l = pickLang(lang);
  return Object.freeze(Object.fromEntries(Object.entries(STATUS_COPY).map(([key, leaf]) => [key, leaf[l]])));
}

/**
 * The 6 Fast Facts under the hero, for the satire toggle's current mode.
 * @param {Partial<AboutCounts>|undefined} counts problems, topics and companies for the plain facts; none for corporate
 * @param {AboutMode|string} [mode] 'corporate' for Enterprise 360°, anything else for plain talk
 * @param {Lang|string} [lang]
 * @returns {ReadonlyArray<{ value: string, label: string }>}
 * @throws {TypeError} in plain mode, when a count it shows is missing or not a whole number >= 0
 */
export function buildAboutMetrics(counts, mode = 'plain', lang = 'en') {
  const corporate = mode === 'corporate';
  // Same rule as aboutContent: while a fetch is still settling the view must wait, not show "undefined"
  const values = corporate ? {} : checkCounts(counts, PLAIN_FACT_KEYS);
  const facts = ABOUT_COPY.facts[corporate ? 'corporate' : 'plain'];
  const l = pickLang(lang);
  return Object.freeze(facts.map((f) => Object.freeze({ value: fill(f.value, values), label: fill(f.label[l], {}) })));
}

/**
 * The line under the judge widget that tells a visitor how much of the map they have lit.
 * @param {number} solved problems this browser has solved; anything not a count reads as 0
 * @param {Lang|string} [lang]
 * @returns {string}
 */
export function heroProgressLine(solved, lang = 'en') {
  const n = typeof solved === 'number' && Number.isFinite(solved) && solved > 0 ? Math.floor(solved) : 0;
  const { zero, one, many } = ABOUT_COPY.hero.progress;
  const l = pickLang(lang);
  if (n === 0) return zero[l];
  if (n === 1) return one[l];
  return fill(many[l], { solved: n });
}

/** Re-exported so the About view and its tests keep their import; the code lives in em-text.js. */
export { emSegments } from './em-text.js';
