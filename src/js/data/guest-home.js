/**
 * The guest home (docs/archive/SITEWIDE_LOOK_PLAN.md D7): what a first-time visitor sees above the
 * Problems list in place of the stats strip. Pure: who counts as new, the copy in both languages,
 * the 15-case judge preview and the entrance timing, which tests hold to its 1.2 s budget.
 */

/** Visible and hidden cases per run (CLAUDE.md invariant 1). */
export const VISIBLE_CASES = 5;
export const HIDDEN_CASES = 10;

/** The guest entrance ends within this many milliseconds. */
export const ENTRANCE_BUDGET_MS = 1200;

/** Every line of the guest home, in English and Hebrew. */
export const GUEST_COPY = {
  en: {
    title: 'Practice coding interviews the way they are judged.',
    // The page head already says every submission runs 15 tests; this line explains the split.
    sub: `You can read ${VISIBLE_CASES} of the tests in full: input, expected and your output. The other ${HIDDEN_CASES} stay hidden and only pass or fail.`,
    primary: 'Start the learning path',
    secondary: 'Open the map',
    visible: `${VISIBLE_CASES} visible`,
    visibleNote: 'input, expected, your output',
    hidden: `${HIDDEN_CASES} hidden`,
    hiddenNote: 'pass or fail',
    preview: `A run of ${VISIBLE_CASES + HIDDEN_CASES} tests: ${VISIBLE_CASES} visible with details, ${HIDDEN_CASES} hidden, pass or fail`,
  },
  he: {
    title: 'לתרגל ראיונות קוד כמו שבודקים אותם.',
    sub: `${VISIBLE_CASES} מהבדיקות גלויות במלואן: קלט, צפוי והפלט שלך. ${HIDDEN_CASES} האחרות נסתרות, ורק עוברות או נכשלות.`,
    primary: 'להתחיל את מסלול הלמידה',
    secondary: 'לפתוח את המפה',
    visible: `${VISIBLE_CASES} גלויות`,
    visibleNote: 'קלט, צפוי, הפלט שלך',
    hidden: `${HIDDEN_CASES} נסתרות`,
    hiddenNote: 'עובר או נכשל',
    preview: `ריצה של ${VISIBLE_CASES + HIDDEN_CASES} בדיקות: ${VISIBLE_CASES} גלויות עם פירוט, ${HIDDEN_CASES} נסתרות, עובר או נכשל`,
  },
};

/**
 * The guest home's copy in one language.
 * @param {'en'|'he'} lang
 * @returns {typeof GUEST_COPY.en}
 */
export const guestCopy = (lang) => (lang === 'he' ? GUEST_COPY.he : GUEST_COPY.en);

/**
 * A first-time visitor: nothing submitted, solved or opened yet on this device.
 * @param {{ submissions: number, solved: number, touched: number }} activity
 * @returns {boolean}
 */
export function isNewVisitor({ submissions, solved, touched }) {
  return !(submissions > 0 || solved > 0 || touched > 0);
}

/**
 * The judge preview's cells, in run order: the visible cases first, as the judge runs them.
 * @returns {{ index: number, kind: 'visible'|'hidden' }[]}
 */
export function judgeCells() {
  return Array.from({ length: VISIBLE_CASES + HIDDEN_CASES }, (_, index) => ({ index, kind: index < VISIBLE_CASES ? 'visible' : 'hidden' }));
}

/**
 * When the entrance ends, from the motion tokens it uses (app.css `.guest-word`, `.judge-cell`):
 * words rise one stagger apart after a short lead-in, then the cells light one stagger apart.
 * @param {{ words: number, cells: number, t: { fast: number, base: number, slow: number, stage: number, stagger: number } }} opts
 * @returns {number} milliseconds until the last word and the last cell have settled
 */
export function entranceMs({ words, cells, t }) {
  const wordsEnd = words ? t.fast + (words - 1) * t.stagger + t.stage : 0;
  const cellsEnd = cells ? t.slow + (cells - 1) * t.stagger + t.base : 0;
  return Math.max(wordsEnd, cellsEnd);
}
