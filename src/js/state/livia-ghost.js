/**
 * Livia Ghost: plays the daily quiz off the leaderboard (named for Livia, who asked for it, the
 * way the site is named for Berger and the pink code theme for Shuvat). The score is still kept on
 * the device and in the account's quiz progress; it is just never sent to the board.
 *
 * A device preference, like the quiz language (state/user-data.js lists why it is not user data):
 * read when a daily quiz starts, so turning it on later does not pull back a score already sent.
 */

/** localStorage key: '1' while Livia Ghost is on. */
export const LIVIA_GHOST_KEY = 'lfb:livia-ghost';

/** @returns {boolean} */
export function loadLiviaGhost() {
  try {
    return localStorage.getItem(LIVIA_GHOST_KEY) === '1';
  } catch {
    return false;
  }
}

/** @param {boolean} on */
export function saveLiviaGhost(on) {
  try {
    if (on) localStorage.setItem(LIVIA_GHOST_KEY, '1');
    else localStorage.removeItem(LIVIA_GHOST_KEY);
  } catch {
    /* storage blocked: the choice lasts for this page only */
  }
}
