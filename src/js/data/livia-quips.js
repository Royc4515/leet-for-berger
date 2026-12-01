/**
 * What the site says when Livia Ghost is switched (owner's request; the git set, chosen by the owner
 * 2026-12-01): lines for going ghost, a line for coming back. Random, never the same line twice in
 * a row while there is another (pickLine from data/theme-quips.js).
 * Shown as a toast by the quiz hub's switch.
 *
 * Pure: no DOM; randomness comes in as `random`.
 */
import { pickLine } from './theme-quips.js';

/** Lines per language: `on` when the ghost goes on, `off` when it goes off. */
export const LIVIA_QUIPS = {
  en: {
    on: ['Livia Ghost. Your score is in .gitignore now.', 'Livia Ghost. Committed locally, never pushed.', 'Livia Ghost. Private repo energy.'],
    off: ['Livia Ghost off. Merged to main. Everyone can see.'],
  },
  // Git words stay in English inside the Hebrew, as developers say them (and as the theme quips do).
  he: {
    on: ['Livia Ghost. התוצאה שלך ב-.gitignore.', 'Livia Ghost. עשית commit, לא עשית push.', 'Livia Ghost. אנרגיה של private repo.'],
    off: ['Livia Ghost כבוי. עכשיו זה ב-main, כולם רואים.'],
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
