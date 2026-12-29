/**
 * Context lines for the browse page heads (docs/DESIGN.md "Page head", docs/archive/SITEWIDE_LOOK_PLAN.md).
 * Each line may carry one `**...**` highlight, and only on your position or your next step: amber
 * means what to do now, so a line with no such fact carries none.
 *
 * Pure: no DOM, no clock; the language is a parameter (`lang = 'en'`). Unit-tested in
 * tests/head-copy.test.js.
 */

/** @typedef {'en'|'he'} Lang */

const heProblems = (n) => (n === 1 ? 'בעיה אחת' : `${n} בעיות`);
const heDays = (n) => (n === 1 ? 'יום אחד' : `${n} ימים`);
// A title holding `**` would split the highlight in two: a problem title never should, but the
// rule is enforced here rather than trusted.
const safe = (s) => String(s).replaceAll('*', '');

/**
 * The Problems page: the bank's size, the judge, and your next problem on the path once it is known.
 * @param {{ available: number, nextTitle: string|null, lang?: Lang }} opts
 * @returns {string}
 */
export function problemsSub({ available, nextTitle, lang = 'en' }) {
  if (lang === 'he') {
    const base = `${heProblems(available)} ב-26 נושאים, וכל הגשה נבדקת מול 15 בדיקות.`;
    return nextTitle ? `${base} **הבאה במסלול שלך: ${safe(nextTitle)}.**` : `${base} 5 גלויות ו-10 מוסתרות.`;
  }
  const base = `${available} problems in 26 topics, and every submission runs 15 tests.`;
  return nextTitle ? `${base} **Next on your path: ${safe(nextTitle)}.**` : `${base} 5 you can open, 10 hidden.`;
}

/**
 * The learning path: what it is, and the tier you are in.
 * @param {{ tierNumber: number|null, tierTitle: string|null, complete: boolean, lang?: Lang }} opts
 *   tierNumber: 1-based tier holding your next problem
 * @returns {string}
 */
export function pathSub({ tierNumber, tierTitle, complete, lang = 'en' }) {
  if (lang === 'he') {
    const base = 'המסלול שעובר במפה: בעיה אחת לכל תת-נושא, לפי סדר הדרישות המקדימות.';
    if (complete || !tierNumber) return `${base} כל דפוס מרכזי כבר נפתר פעם אחת.`;
    return `${base} **עכשיו בשלב ${tierNumber}, ${safe(tierTitle)}.**`;
  }
  const base = 'The route through the map: one problem per subtopic, in prerequisite order.';
  if (complete || !tierNumber) return `${base} You have solved every core pattern once.`;
  return `${base} **You are in tier ${tierNumber}, ${safe(tierTitle)}.**`;
}

/**
 * The Daily page: what the daily is, and a streak at risk today.
 * @param {{ streak: number, solvedToday: boolean, restToday: boolean, lang?: Lang }} opts
 *   solvedToday: an accepted solve today (any problem keeps the streak)
 * @returns {string}
 */
export function dailySub({ streak, solvedToday, restToday, lang = 'en' }) {
  const atRisk = streak > 0 && !solvedToday && !restToday;
  if (lang === 'he') {
    const base = 'בעיה אחת ביום, זהה לכולם, מתוך מסלול הלמידה. בעיה חדשה בכל חצות.';
    return atRisk ? `${base} **פתרון אחד היום שומר על רצף של ${heDays(streak)}.**` : base;
  }
  const base = 'One problem a day, the same for everyone, picked from the learning path. A new one at midnight, your time.';
  return atRisk ? `${base} **One solve today keeps your ${streak}-day streak.**` : base;
}

/**
 * A company page: how much of its list is here, and its most asked problem you have not solved.
 * @param {{ total: number, onSite: number, top: number, solved: number, nextTitle: string|null, lang?: Lang }} opts
 * @returns {string}
 */
export function companySub({ total, onSite, top, solved, nextTitle, lang = 'en' }) {
  if (lang === 'he') {
    const base = `${heProblems(total)} בסך הכול. ${onSite} מתוך ${top} המובילות זמינות כאן לתרגול, ו-${solved} מהן נפתרו.`;
    return nextTitle ? `${base} **הבאה בתור: ${safe(nextTitle)}.**` : base;
  }
  const base = `${total} tagged problems. ${onSite} of the top ${top} can be practiced here, ${solved} solved.`;
  return nextTitle ? `${base} **Next up: ${safe(nextTitle)}.**` : base;
}

/**
 * The Modes hub: no single next step, so no highlight.
 * @param {{ lang?: Lang }} [opts]
 * @returns {string}
 */
export function modesSub({ lang = 'en' } = {}) {
  return lang === 'he'
    ? 'אימון שמרגיש כמו ביום הראיון: חדר מבחן עם שעון, מרוץ מול בוט או חידון אמריקאי קצר.'
    : 'Practice the way it feels on the day: a timed exam room, a race against a bot, or a quick multiple-choice quiz.';
}

/**
 * Interview and Mock OA setup: no highlight.
 * @param {{ lang?: Lang }} [opts]
 * @returns {string}
 */
export function interviewSetupSub({ lang = 'en' } = {}) {
  return lang === 'he'
    ? 'כדאי להתייחס לזה כמו לדבר האמיתי. הבעיות מוסתרות עד שהשעון מתחיל.'
    : 'Treat it like the real thing. The problems stay hidden until the clock starts.';
}

/**
 * 1v1 Battle setup: no highlight.
 * @param {{ lang?: Lang }} [opts]
 * @returns {string}
 */
export function battleSetupSub({ lang = 'en' } = {}) {
  return lang === 'he'
    ? 'ההגשה הראשונה שמקבלת Accepted מנצחת.'
    : 'First to an accepted submission wins.';
}

/**
 * Interview report: explains scoring, no highlight.
 * @param {{ lang?: Lang }} [opts]
 * @returns {string}
 */
export function interviewReportSub({ lang = 'en' } = {}) {
  return lang === 'he'
    ? 'הציון נקבע בעיקר לפי הבדיקות שעברו. מהירות מוסיפה בונוס. כל מעבר לשונית מוריד 5 נקודות, עד 20 בסך הכול.'
    : 'Coverage dominates the score; speed is a bonus; tab switches cost 5 points each (max 20).';
}

/**
 * The Quiz hub: highlights today's daily quiz only while it has not been played today.
 * @param {{ playedToday: boolean, lang?: Lang }} opts
 * @returns {string}
 */
export function quizSub({ playedToday, lang = 'en' }) {
  if (lang === 'he') {
    const base = 'שאלות אמריקאיות על הרעיונות שבודקים בראיונות לסטודנטים ולמשרה ראשונה: OOP, מבני נתונים, מסדי נתונים, מקביליות, רשתות ועוד. בלי עורך קוד, אז זה עובד גם בטלפון.';
    return playedToday ? `${base} בעברית או באנגלית.` : `${base} **החידון היומי של היום מחכה לך.**`;
  }
  const base = 'Multiple-choice questions on the ideas student and first-job interviews test: OOP, data structures, databases, concurrency, networking and more. No editor needed, so it works on a phone.';
  return playedToday ? `${base} In English or Hebrew.` : `${base} **Today's daily quiz is waiting.**`;
}

/**
 * The daily quiz leaderboard: no highlight.
 * @param {{ lang?: Lang }} [opts]
 * @returns {string}
 */
export function quizBoardSub({ lang = 'en' } = {}) {
  return lang === 'he'
    ? 'התוצאות נבדקות בשרת, ורק המשחק הראשון של היום נספר. בתיקו, מי שמהיר יותר מקדים. השבוע מתחיל ביום ראשון ונגמר בשבת.'
    : 'Scores are checked on the server, and only your first play of the day counts. Ties go to the faster player. Weeks run Sunday to Saturday.';
}

/**
 * The Problem Map: solved and open topic counts, with your next topic highlighted when one remains.
 * @param {{ solved: number, total: number, open: number, topics: number, nextTopic: string|null, lang?: Lang }} opts
 * @returns {string}
 */
export function mapSub({ solved, total, open, topics, nextTopic, lang = 'en' }) {
  if (lang === 'he') {
    const base = `${solved} מתוך ${total} נפתרו · ${open} מתוך ${topics} נושאים פתוחים.`;
    return nextTopic ? `${base} **הנושא הבא: \u2066${safe(nextTopic)}\u2069.**` : base;
  }
  const base = `${solved} of ${total} solved · ${open} of ${topics} topics open.`;
  return nextTopic ? `${base} **Next topic: ${safe(nextTopic)}.**` : base;
}
