/**
 * Counts a number on a browse page up once per browser session (docs/archive/SITEWIDE_LOOK_PLAN.md D4):
 * the decision is the pure `countPlan()` in data/count-once.js, the memory lives in sessionStorage
 * (survives a reload, clears with the tab), and the motion is the shared `countUp()`. Blocked
 * storage only means no count; reduced motion shows the number straight away.
 *
 * While a number counts, a screen reader reads the final value from a hidden copy and never the
 * moving one, and the element carries `data-counting` so a test can wait for where it lands. Once
 * the count lands (or is stopped) the element holds plain text again.
 *
 * Loaded with the views that use it, so it stays out of the startup graph.
 */
import { h } from './dom.js';
import { countUp, reducedMotion } from './motion.js';
import { countPlan, parseSeen, COUNT_MS } from '../data/count-once.js';

const KEY = 'lfb:counted:v1';

/**
 * Shows `value` in `el`, counting up to it when this session has not shown it yet or it rose.
 * @param {HTMLElement} el
 * @param {string} key one number on one page, e.g. 'problems:solved'
 * @param {number} value
 * @param {(n: number) => string} [format] how a number reads ("3 days", "50%")
 * @returns {() => void} stop: ends the count at its final text (call it from the view's cleanup)
 */
export function countOnce(el, key, value, format = (n) => String(n)) {
  let plan;
  try {
    plan = countPlan(parseSeen(sessionStorage.getItem(KEY)), key, value);
    sessionStorage.setItem(KEY, JSON.stringify(plan.seen));
  } catch {
    // Blocked or full storage: show the number without counting, or it would count on every visit
    el.textContent = format(value);
    return () => {};
  }
  if (plan.from === null) {
    el.textContent = format(value);
    return () => {};
  }
  return run(el, value, plan.from, format);
}

/**
 * Counts a fresh result up from 0 every time it is drawn: a quiz score, an interview report. Each
 * one is new, so there is no memory; the same reading rules and timing as countOnce().
 * @param {HTMLElement} el
 * @param {number} value
 * @param {(n: number) => string} [format]
 * @param {() => void} [onDone] runs once the number has landed (straight away under reduced motion);
 *   not when the count is stopped early, so a burst never fires on a page being left
 * @returns {() => void} stop: ends the count at its final text
 */
export function countFresh(el, value, format = (n) => String(n), onDone = () => {}) {
  if (!(value > 0)) {
    el.textContent = format(value);
    onDone();
    return () => {};
  }
  return run(el, value, 0, format, onDone);
}

/**
 * True the first time this browser session asks for `key`, false afterwards, on the same memory
 * as countOnce(): an entrance that plays once per session (the guest home). Blocked storage
 * answers false, so a page that cannot remember never replays its entrance on every visit.
 * @param {string} key one entrance, e.g. 'entrance:guest-home'
 * @returns {boolean}
 */
export function firstThisSession(key) {
  try {
    const plan = countPlan(parseSeen(sessionStorage.getItem(KEY)), key, 1);
    sessionStorage.setItem(KEY, JSON.stringify(plan.seen));
    return plan.from !== null;
  } catch {
    return false;
  }
}

/**
 * Runs one count: the final value in a screen-reader-only copy, the moving number in an
 * aria-hidden copy, `data-counting` until the last frame writes the final value, then plain text.
 */
function run(el, value, from, format, onDone = () => {}) {
  if (reducedMotion()) {
    el.textContent = format(value);
    onDone();
    return () => {};
  }
  const visual = h('span', { 'aria-hidden': 'true' });
  el.replaceChildren(h('span.sr-only', {}, format(value)), visual);
  el.dataset.counting = '';
  return countUp(visual, value, {
    from,
    duration: COUNT_MS,
    format,
    onDone: (completed) => {
      el.textContent = format(value);
      delete el.dataset.counting;
      if (completed) onDone();
    },
  });
}
