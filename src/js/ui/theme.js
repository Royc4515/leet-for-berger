/**
 * Site and code themes in the page (docs/DESIGN.md "Themes"). The site theme belongs to
 * theme-boot.js, which applies it before the first paint; this module reads and changes it
 * through `window.lfbTheme`, keeps the code theme choice, and builds the controls that change
 * either one (Profile, the workspace toolbar, the command palette). Both are device preferences,
 * not account data (state/user-data.js).
 */
import { h, segmented, tr, tp } from './dom.js';
import { glide } from './motion.js';
import { CODE_THEME_OPTIONS, MATCH_SITE, codeThemeFor, parseCodeThemePref } from '../data/themes.js';

const CODE_KEY = 'lfb:code-theme';
const CHANGE = 'theme:change';

// theme-boot.js runs in the <head> of every page; the stand-in keeps the page working if it was blocked.
const site = globalThis.lfbTheme ?? { options: [], get: () => 'dark', set: () => {}, current: () => 'dark' };

// With storage blocked a choice still holds for this page.
let unsavedCode = null;

// The site theme options come from theme-boot.js in English; their words are translated here, where
// they are shown, so the boot script's values and order stay the one source.
// Mode and theme names stay in English on the Hebrew site too (owner's decision), as the quips say them.
const SITE_LABEL_HE = { dark: 'Dark', light: 'Light', shuvat: 'Shuvat', system: 'System' };
const siteLabel = (o) => tr(o.label, SITE_LABEL_HE[o.value] ?? o.label);
// Code theme names stay in English on the Hebrew site; only "Match site" is words, not a name.
const codeLabel = (o) => o.label;

/** @returns {string} the saved code theme choice (a CODE_THEME_OPTIONS value) */
export function getCodeThemePref() {
  let saved = unsavedCode;
  try {
    saved = localStorage.getItem(CODE_KEY) ?? unsavedCode;
  } catch {
    /* storage blocked */
  }
  return parseCodeThemePref(saved);
}

/**
 * Saves the code theme choice and tells the page (the editor redraws).
 * @param {string} pref a CODE_THEME_OPTIONS value
 */
export function setCodeThemePref(pref) {
  const from = getCodeThemePref();
  unsavedCode = parseCodeThemePref(pref);
  try {
    localStorage.setItem(CODE_KEY, unsavedCode);
  } catch {
    /* storage blocked */
  }
  dispatchEvent(new CustomEvent(CHANGE));
  // A choice the user made (ui/theme-quips.js answers it), unlike CHANGE, which redraws.
  dispatchEvent(new CustomEvent('theme:chosen', { detail: { kind: 'code', from, to: unsavedCode } }));
}

/**
 * Saves the site theme choice ('dark', 'light', 'shuvat' or 'system') and applies it.
 * @param {string} pref
 */
export function setSiteThemePref(pref) {
  site.set(pref);
}

/** @returns {import('../data/themes.js').CodeTheme} the code theme to show now */
export function currentCodeTheme() {
  const now = site.current();
  return codeThemeFor(getCodeThemePref(), now === 'light' || now === 'shuvat' ? now : 'dark');
}

/**
 * Calls `cb` whenever the site or code theme changes.
 * @param {() => void} cb
 * @param {AbortSignal} [signal] stops listening when aborted (a view's cleanup)
 */
export function onThemeChange(cb, signal) {
  addEventListener(CHANGE, () => cb(), { signal });
}

/**
 * The site theme as a segmented control (Profile). Follows changes made elsewhere (the palette).
 * @param {AbortSignal} signal
 * @returns {HTMLElement}
 */
export function siteThemeControl(signal) {
  const group = segmented({ label: tp('Site theme', 'מראה האתר'), options: site.options.map((o) => ({ ...o, label: tp(o.label, SITE_LABEL_HE[o.value] ?? o.label) })), value: site.get(), onChange: setSiteThemePref });
  onThemeChange(() => {
    for (const b of group.querySelectorAll('[data-value]')) b.setAttribute('aria-pressed', String(b.dataset.value === site.get()));
    glide(group, '[aria-pressed="true"]');
  }, signal);
  return group;
}

/**
 * The code theme as a select (Profile and the workspace toolbar). Follows changes made elsewhere.
 * @param {AbortSignal} signal
 * @returns {HTMLSelectElement}
 */
export function codeThemeSelect(signal) {
  const select = h(
    'select.select.code-theme-select',
    { 'aria-label': tp('Code theme', 'צבעי הקוד'), title: tp('Code theme', 'צבעי הקוד') },
    // Inside a page (the profile, the exam room's toolbar): the page's language, English in the exam room.
    CODE_THEME_OPTIONS.map((o) => h('option', { value: o.value }, o.value === MATCH_SITE ? tp(o.label, 'Match site') : o.label)),
  );
  select.value = getCodeThemePref();
  select.addEventListener('change', () => setCodeThemePref(select.value));
  onThemeChange(() => {
    select.value = getCodeThemePref();
  }, signal);
  return select;
}

/**
 * Command palette entries: one per site theme and one per code theme.
 * @returns {import('../data/palette-search.js').PaletteItem[]}
 */
export function themePaletteItems() {
  return [
    ...site.options.map((o) => ({ kind: 'setting', id: `theme-${o.value}`, label: tr(`Theme: ${o.label}`, `מראה: ${siteLabel(o)}`), keywords: `appearance mode colors colours site מראה ערכת נושא צבעים מצב כהה בהיר${o.value === 'shuvat' ? ' pink ורוד שובת' : ''}`, run: () => setSiteThemePref(o.value) })),
    ...CODE_THEME_OPTIONS.map((o) => ({ kind: 'setting', id: `code-theme-${o.value}`, label: tr(`Code theme: ${o.label}`, `צבעי קוד: ${codeLabel(o)}`), keywords: `editor syntax colors colours ${o.value === MATCH_SITE ? 'default' : ''} עורך קוד צבעים ערכת נושא`.trim(), run: () => setCodeThemePref(o.value) })),
  ];
}
