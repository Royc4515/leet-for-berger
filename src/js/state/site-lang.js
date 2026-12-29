/**
 * The site language follows the account (owner's request, 2026-12-01). lang-boot.js keeps the
 * choice on the device (`lfb:site-lang`) and, beside it, when it was made (`lfb:site-lang-at`); the
 * account record carries the same pair as the `siteLang` extra (auth/account.js). The choice made
 * last wins, on whichever device, like the rest day and the Livia Ghost switch. A device that never
 * chose follows the account; with no choice anywhere the browser's language decides (lang-boot.js).
 *
 * Both keys stay on sign-out: they are about the device as much as the person (state/user-data.js).
 * Pure apart from the storage passed in.
 */

/** The language choice on this device; lang-boot.js writes it. */
export const SITE_LANG_KEY = 'lfb:site-lang';
/** When that choice was made (ISO time); lang-boot.js writes it with the choice. */
export const SITE_LANG_AT_KEY = 'lfb:site-lang-at';

const LANGS = ['en', 'he'];

/**
 * @typedef {{ lang: 'en'|'he', at: string }} SiteLangChoice
 */

/**
 * Accepts anything (the server's copy, old data) and returns a well-formed choice or null.
 * @param {any} raw
 * @returns {SiteLangChoice|null}
 */
export function normalizeSiteLang(raw) {
  if (!raw || typeof raw !== 'object' || !LANGS.includes(raw.lang) || typeof raw.at !== 'string' || !raw.at) return null;
  return { lang: raw.lang, at: raw.at };
}

/**
 * The choice made last; a tie keeps this device's. Idempotent.
 * @param {any} local
 * @param {any} remote the account's copy; null when it has none
 * @returns {SiteLangChoice|null}
 */
export function mergeSiteLang(local, remote) {
  const a = normalizeSiteLang(local);
  const b = normalizeSiteLang(remote);
  if (!a) return b;
  if (!b) return a;
  return b.at > a.at ? b : a;
}

/**
 * This device's choice. A language saved before choices carried a time (or by a blocked write)
 * counts as made at the epoch, so any dated choice from the account wins over it.
 * @param {{ getItem: (k: string) => string|null }} storage
 * @returns {SiteLangChoice|null} null when this device never chose
 */
export function readSiteLang(storage) {
  try {
    const lang = storage.getItem(SITE_LANG_KEY);
    if (!LANGS.includes(lang)) return null;
    return { lang, at: storage.getItem(SITE_LANG_AT_KEY) || new Date(0).toISOString() };
  } catch {
    return null;
  }
}

/**
 * Saves the account's choice on this device.
 * @param {SiteLangChoice|null} value
 * @param {{ setItem: (k: string, v: string) => void }} storage
 */
export function writeSiteLang(value, storage) {
  const v = normalizeSiteLang(value);
  if (!v) return;
  try {
    storage.setItem(SITE_LANG_KEY, v.lang);
    storage.setItem(SITE_LANG_AT_KEY, v.at);
  } catch {
    /* storage blocked: the page keeps its language */
  }
}

/**
 * Whether the page should reload to show a language that came from the account. Only on the first
 * sync of a page (a sign-in, or opening the site): a choice made on another device while you work
 * waits for the next page, never reloads you mid-problem, and never while the page is busy.
 * @param {{ value: SiteLangChoice|null, shown: string, firstSync: boolean, busy: boolean, stored: SiteLangChoice|null }} p
 *   shown: the language the page is in now; busy: a timed session, a quiz in play or an open dialog,
 *   which a reload would lose; stored: what this device holds after the write
 * @returns {boolean}
 */
export function reloadForLang({ value, shown, firstSync, busy, stored }) {
  const v = normalizeSiteLang(value);
  // don't touch / with storage blocked the write does not stick, and a reload would come back to the old language and reload again, forever
  const saved = Boolean(v) && stored?.lang === v.lang;
  return saved && v.lang !== shown && firstSync && !busy;
}
