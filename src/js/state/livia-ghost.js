/**
 * Livia Ghost: plays the daily quiz off the leaderboard (named for Livia, who asked for it, the
 * way the site is named for Berger and the pink code theme for Shuvat). The score is still kept on
 * the device and in the account's quiz progress; it is just never sent to the board.
 *
 * The switch lives in the quiz progress record (state/quiz-progress.js `ghost`), so it follows the
 * account across devices (owner's request). It is read when a daily quiz starts, so turning it on
 * later does not pull back a score already sent.
 */
import { loadQuizProgress, saveQuizProgress, ghostOn, setGhost } from './quiz-progress.js';

/** @returns {boolean} */
export function loadLiviaGhost() {
  return ghostOn(loadQuizProgress());
}

/**
 * Saves the switch; saving the quiz record schedules an account sync (auth/account.js).
 * @param {boolean} on
 */
export function saveLiviaGhost(on) {
  saveQuizProgress(setGhost(loadQuizProgress(), on, new Date()));
}
