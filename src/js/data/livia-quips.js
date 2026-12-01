/**
 * What the site says when Livia Ghost is switched (owner's request): a line for going ghost, a line
 * for coming back. Random, never the same line twice in a row (pickLine from data/theme-quips.js).
 * Shown as a toast by the quiz hub's switch.
 *
 * Pure: no DOM; randomness comes in as `random`.
 */
import { pickLine } from './theme-quips.js';

/** Lines per language: `on` when the ghost goes on, `off` when it goes off. */
export const LIVIA_QUIPS = {
  en: {
    on: [
      'Livia Ghost on. You answer, the leaderboard sees nothing. Very mysterious.',
      'Livia Ghost on. Your score is now classified. Need-to-know basis.',
      'Livia Ghost on. The leaderboard will never know. Neither will Berger.',
      'Livia Ghost on. Like a hidden test case: you pass, nobody sees the details.',
    ],
    off: ['Livia Ghost off. Back on the board, in full view.', 'Livia Ghost off. The leaderboard missed you. Probably.'],
  },
  he: {
    on: [
      'Livia Ghost פועל. עונים, והטבלה לא רואה כלום. מסתורי.',
      'Livia Ghost פועל. התוצאה שלך מסווגת עכשיו. רק למי שצריך לדעת.',
      'Livia Ghost פועל. הטבלה לא תדע. גם ברגר לא.',
      'Livia Ghost פועל. כמו בדיקה נסתרת: עוברים, ואף אחד לא רואה את הפרטים.',
    ],
    off: ['Livia Ghost כבוי. חזרה לטבלה, מול כולם.', 'Livia Ghost כבוי. הטבלה התגעגעה. כנראה.'],
  },
};

/**
 * The line for a switch of Livia Ghost.
 * @param {boolean} on the new state
 * @param {() => number} random in [0, 1)
 * @param {string} [last] the line shown last time, so it does not come twice in a row
 * @param {'en'|'he'} [lang] the page language
 * @returns {string}
 */
export function liviaQuip(on, random, last, lang = 'en') {
  const Q = LIVIA_QUIPS[lang] ?? LIVIA_QUIPS.en;
  return pickLine(on ? Q.on : Q.off, random, last);
}
