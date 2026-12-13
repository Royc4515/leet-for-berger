/**
 * When the site asks a guest to sign in, and a signed-in user to turn on reminders (owner's
 * request: get guests into an account as early as possible). A guest meets three offers:
 * - **welcome**: a small card in the corner on arrival (not over a problem, a tour or a session),
 *   at most once every 12 hours;
 * - **problem**: a dialog in the middle of the screen when a problem opens, at most once every 4
 *   hours;
 * - **signin**: the same dialog after an Accepted solve or a finished quiz, at most 6 times, a day
 *   apart (the moment there is something to lose).
 * A signed-in user without reminders is offered them after practice at most 4 times, 7 days
 * apart. The banner on the Problems page offers the same until it is done; hidden with its X it
 * stays hidden for 7 days. Browsers refuse a permission prompt that does not come from a tap, and a
 * refusal is final (ADR 0011), so reminders are only ever offered, through a button.
 *
 * Pure: no DOM; time comes in as `now` (ms).
 */

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

/** How often and how far apart each offer may come. */
export const NUDGE_RULES = Object.freeze({
  signin: Object.freeze({ max: 6, gapDays: 1 }),
  push: Object.freeze({ max: 4, gapDays: 7 }),
  welcome: Object.freeze({ gapHours: 12 }),
  problem: Object.freeze({ gapHours: 4 }),
  bannerHideDays: 7,
});

/** What signing in gives a guest: the list in the sign-in dialogs (English, Hebrew). */
const PERKS = [
  ['sync', 'Progress and streak on every device', 'התקדמות ורצף בכל מכשיר'],
  ['mentor', 'An AI mentor when you are stuck', 'מנטור AI כשנתקעים'],
  ['board', 'A place on the daily quiz leaderboard', 'מקום בטבלת המובילים של החידון היומי'],
  ['github', 'Accepted solutions saved to your GitHub', 'פתרונות שעברו נשמרים ב-GitHub שלך'],
];

/** What each dialog and banner says. */
export const NUDGE_COPY = Object.freeze({
  signin: Object.freeze({
    eyebrow: 'Free account',
    title: 'Save your progress',
    body: 'Your solves live only in this browser. Sign in to keep them on every device and keep your streak alive.',
    later: 'Not now',
  }),
  problem: Object.freeze({
    eyebrow: 'Free account',
    title: 'Sign in before you start',
    body: 'As a guest, this solve stays in this browser only. Signed in, it is saved the moment it passes.',
    later: 'Continue as a guest',
  }),
  welcome: Object.freeze({
    title: 'Keep every solve',
    body: 'Free, one click. Your progress and streak follow you to every device.',
    close: 'Close',
  }),
  auth: Object.freeze({
    perks: Object.freeze(PERKS.map(([id, en]) => Object.freeze({ id, text: en }))),
    trust: 'One click with an account you have. No new password, and nothing is posted for you.',
    privacy: 'Privacy Policy',
    google: 'Continue with Google',
    github: 'Continue with GitHub',
  }),
  push: Object.freeze({
    title: "Don't lose your streak",
    body: 'A reminder at 16:00 and 20:00, only when something is due. Never on your rest day.',
    action: 'Turn on reminders',
    install: 'Show me how',
    later: 'Not now',
    denied: 'Notifications are blocked for this site. Allow them in the browser\'s site settings (the icon by the address), then turn reminders on from your profile.',
    done: 'Reminders on. A test notification is on its way.',
  }),
  results: Object.freeze({
    offer: 'Remind me tomorrow',
    offerNote: "A reminder at 16:00 and 20:00 if tomorrow's quiz is still waiting. Never on your rest day.",
    on: 'Reminders are on. See you tomorrow.',
    install: 'Show me how',
    installNote: 'On an iPhone, reminders need the site on the Home Screen first.',
  }),
  banner: Object.freeze({
    push: Object.freeze({ title: "Don't lose your streak", body: 'Turn on reminders: a nudge before your streak ends, only when something is due.', action: 'Turn on reminders' }),
    signin: Object.freeze({ title: 'Save your progress', body: 'Your solves live only in this browser. Sign in to keep them on every device.', action: 'Sign in' }),
    hide: 'Hide for a week',
  }),
});

/** The same copy in Hebrew (docs/I18N.md: buttons in the infinitive, no gendered second person). */
export const NUDGE_COPY_HE = Object.freeze({
  signin: Object.freeze({
    eyebrow: 'חשבון בחינם',
    title: 'לשמור את ההתקדמות',
    body: 'הפתרונות שמורים רק בדפדפן הזה. אחרי התחברות הם זמינים בכל מכשיר, וגם הרצף נשמר.',
    later: 'לא עכשיו',
  }),
  problem: Object.freeze({
    eyebrow: 'חשבון בחינם',
    title: 'להתחבר לפני שמתחילים',
    body: 'בלי חשבון, הפתרון נשמר רק בדפדפן הזה. אחרי התחברות הוא נשמר ברגע שהוא עובר.',
    later: 'להמשיך בלי חשבון',
  }),
  welcome: Object.freeze({
    title: 'לשמור כל פתרון',
    body: 'בחינם, בלחיצה אחת. ההתקדמות והרצף זמינים בכל מכשיר.',
    close: 'לסגור',
  }),
  auth: Object.freeze({
    perks: Object.freeze(PERKS.map(([id, , he]) => Object.freeze({ id, text: he }))),
    trust: 'לחיצה אחת עם חשבון קיים. בלי סיסמה חדשה, ושום דבר לא מתפרסם בשמך.',
    privacy: 'מדיניות הפרטיות',
    google: 'להמשיך עם Google',
    github: 'להמשיך עם GitHub',
  }),
  push: Object.freeze({
    title: 'לא לאבד את הרצף',
    body: 'תזכורת ב-16:00 וב-20:00, רק כשיש משהו לעשות, ולא ביום המנוחה.',
    action: 'להפעיל תזכורות',
    install: 'להראות איך',
    later: 'לא עכשיו',
    denied: 'ההתראות חסומות באתר הזה. אפשר לאשר אותן בהגדרות האתר בדפדפן (הסמל ליד הכתובת), ואז להפעיל תזכורות מהפרופיל.',
    done: 'התזכורות הופעלו. התראת ניסיון בדרך.',
  }),
  results: Object.freeze({
    offer: 'להזכיר לי מחר',
    offerNote: 'תזכורת ב-16:00 וב-20:00 אם החידון של מחר עוד מחכה. אף פעם לא ביום המנוחה.',
    on: 'התזכורות פועלות. נתראה מחר.',
    install: 'להראות איך',
    installNote: 'באייפון, תזכורות עובדות אחרי שמוסיפים את האתר למסך הבית.',
  }),
  banner: Object.freeze({
    push: Object.freeze({ title: 'לא לאבד את הרצף', body: 'התראה לפני שהרצף נשבר, רק כשיש משהו לעשות.', action: 'להפעיל תזכורות' }),
    signin: Object.freeze({ title: 'לשמור את ההתקדמות', body: 'הפתרונות שמורים רק בדפדפן הזה. התחברות שומרת אותם בכל מכשיר.', action: 'להתחבר' }),
    hide: 'להסתיר לשבוע',
  }),
});

/**
 * The dialog and banner copy in a language.
 * @param {'en'|'he'} [lang]
 * @returns {typeof NUDGE_COPY}
 */
export function nudgeCopy(lang = 'en') {
  return lang === 'he' ? NUDGE_COPY_HE : NUDGE_COPY;
}

/**
 * @typedef {{ count: number, at: number }} NudgeLog how many times a dialog was shown, and when last
 * @typedef {{ signin: NudgeLog, push: NudgeLog, welcome: NudgeLog, problem: NudgeLog, bannerHiddenUntil: { signin: number, push: number } }} NudgeState
 * @typedef {'ready'|'install'|'update'|'unsupported'} PushSupport data/push-device.js
 * @typedef {{ accounts: boolean, signedIn: boolean, push: { support: PushSupport, on: boolean, permission: string } }} NudgeFacts
 */

/** @returns {NudgeState} */
export function emptyNudgeState() {
  return { signin: { count: 0, at: 0 }, push: { count: 0, at: 0 }, welcome: { count: 0, at: 0 }, problem: { count: 0, at: 0 }, bannerHiddenUntil: { signin: 0, push: 0 } };
}

const num = (v) => (Number.isFinite(v) && v >= 0 ? v : 0);

/**
 * A stored state, or an empty one when it is missing or malformed.
 * @param {unknown} raw
 * @returns {NudgeState}
 */
export function normalizeNudgeState(raw) {
  const r = raw && typeof raw === 'object' ? /** @type {any} */ (raw) : {};
  const log = (l) => ({ count: num(l?.count), at: num(l?.at) });
  return { signin: log(r.signin), push: log(r.push), welcome: log(r.welcome), problem: log(r.problem), bannerHiddenUntil: { signin: num(r.bannerHiddenUntil?.signin), push: num(r.bannerHiddenUntil?.push) } };
}

/** Whether reminders can still be offered to a signed-in user (never once the browser refused). */
function pushOfferable({ signedIn, push }) {
  return signedIn && !push.on && push.support !== 'unsupported' && push.permission !== 'denied';
}

/** Whether a dialog's limits allow it now. */
function spaced(log, rule, now) {
  return log.count < rule.max && (log.count === 0 || now - log.at >= rule.gapDays * DAY);
}

/**
 * The dialog to show after something was done (an Accepted solve, a finished quiz), or null.
 * @param {NudgeFacts & { state: NudgeState, now: number, offeredInline?: boolean }} p `offeredInline`: the page itself offers reminders (the daily quiz results)
 * @returns {'signin'|'push'|null}
 */
export function nudgeAfterPractice({ accounts, signedIn, push, state, now, offeredInline = false }) {
  if (!accounts) return null;
  if (!signedIn) return spaced(state.signin, NUDGE_RULES.signin, now) ? 'signin' : null;
  // The daily quiz results offer reminders in place (reminderOnResults): no dialog on top of it.
  if (offeredInline) return null;
  return pushOfferable({ signedIn, push }) && spaced(state.push, NUDGE_RULES.push, now) ? 'push' : null;
}

/**
 * What the daily quiz results say about tomorrow's reminder, for a signed-in player: a one-tap
 * offer where this device can take push, the Home Screen guide on an iPhone in Safari, "on" when
 * this device already gets them, or nothing (a guest, no accounts, unsupported, or refused: the
 * browser's refusal is final, ADR 0011). Unlike the dialog it is not rationed: it sits on the
 * page and asks for nothing until it is tapped.
 * @param {NudgeFacts} p
 * @returns {'offer'|'install'|'on'|null}
 */
export function reminderOnResults({ accounts, signedIn, push }) {
  if (!accounts || !signedIn) return null;
  if (push.on) return 'on';
  if (push.permission === 'denied') return null;
  if (push.support === 'ready') return 'offer';
  return push.support === 'install' ? 'install' : null;
}

/** Whether an offer spaced in hours (no count limit) may come now. */
function hoursApart(log, rule, now) {
  return log.count === 0 || now - log.at >= rule.gapHours * HOUR;
}

/**
 * The small corner card on arrival, or null. Not on a problem: the problem dialog speaks there.
 * @param {{ accounts: boolean, signedIn: boolean, onProblem: boolean, state: NudgeState, now: number }} p
 * @returns {'welcome'|null}
 */
export function nudgeOnArrival({ accounts, signedIn, onProblem, state, now }) {
  if (!accounts || signedIn || onProblem) return null;
  return hoursApart(state.welcome, NUDGE_RULES.welcome, now) ? 'welcome' : null;
}

/**
 * The dialog when a guest opens a problem, or null.
 * @param {{ accounts: boolean, signedIn: boolean, state: NudgeState, now: number }} p
 * @returns {'problem'|null}
 */
export function nudgeOnProblemStart({ accounts, signedIn, state, now }) {
  if (!accounts || signedIn) return null;
  return hoursApart(state.problem, NUDGE_RULES.problem, now) ? 'problem' : null;
}

/**
 * The dialog right after a sign-in that the sign-in dialog started: reminders, now that there is an
 * account to send them to. Not held back by the 7-day gap (this is the moment), only by the count.
 * @param {NudgeFacts & { state: NudgeState }} p
 * @returns {'push'|null}
 */
export function nudgeAfterSignIn({ accounts, signedIn, push, state }) {
  return accounts && pushOfferable({ signedIn, push }) && state.push.count < NUDGE_RULES.push.max ? 'push' : null;
}

/**
 * The banner on the Problems page, or null: reminders for a signed-in user without them; sign-in
 * for a guest who has done something worth saving.
 * @param {NudgeFacts & { hasProgress: boolean, state: NudgeState, now: number }} p
 * @returns {'signin'|'push'|null}
 */
export function homeBanner({ accounts, signedIn, push, hasProgress, state, now }) {
  if (!accounts) return null;
  if (signedIn) return pushOfferable({ signedIn, push }) && now >= state.bannerHiddenUntil.push ? 'push' : null;
  return hasProgress && now >= state.bannerHiddenUntil.signin ? 'signin' : null;
}

/**
 * Notes that an offer was shown.
 * @param {NudgeState} state
 * @param {'signin'|'push'|'welcome'|'problem'} kind
 * @param {number} now
 * @returns {NudgeState}
 */
export function recordNudge(state, kind, now) {
  return { ...state, [kind]: { count: state[kind].count + 1, at: now } };
}

/**
 * Hides a banner for a week (its X).
 * @param {NudgeState} state
 * @param {'signin'|'push'} kind
 * @param {number} now
 * @returns {NudgeState}
 */
export function hideBanner(state, kind, now) {
  return { ...state, bannerHiddenUntil: { ...state.bannerHiddenUntil, [kind]: now + NUDGE_RULES.bannerHideDays * DAY } };
}
