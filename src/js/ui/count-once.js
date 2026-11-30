/**
 * Counts a number on a browse page up once per browser session (docs/SITEWIDE_LOOK_PLAN.md D4):
 * the decision is the pure `countPlan()` in data/count-once.js, the memory lives in sessionStorage
 * (survives a reload, clears with the tab), and the motion is the shared `countUp()`. Blocked
 * storage only means no count; reduced motion shows the number straight away (countUp does).
 *
 * Loaded with the views that use it, so it stays out of the startup graph.
 */
import { countUp, reducedMotion } from './motion.js';
import { countPlan, parseSeen, COUNT_MS } from '../data/count-once.js';

const KEY = 'lfb:counted:v1';

/**
 * Shows `value` in `el`, counting up to it when this session has not shown it yet or it rose.
 * The final text is written first (countUp does), so the number is right even if no frame runs.
 * While it counts the element carries `data-counting`, so a test (or anything reading the number)
 * can wait for where it lands.
 * @param {HTMLElement} el
 * @param {string} key one number on one page, e.g. 'problems:solved'
 * @param {number} value
 * @param {(n: number) => string} [format] how a number reads ("3 days", "50%")
 * @returns {() => void} stop: ends the count at its final text (call it from the view's cleanup)
 */
export function countOnce(el, key, value, format = (n) => String(n)) {
  let seen = {};
  try {
    seen = parseSeen(sessionStorage.getItem(KEY));
  } catch {
    el.textContent = format(value);
    return () => {};
  }
  const plan = countPlan(seen, key, value);
  try {
    sessionStorage.setItem(KEY, JSON.stringify(plan.seen));
  } catch {
    /* storage full or blocked: the number still shows, it just may count again */
  }
  if (plan.from === null) {
    el.textContent = format(value);
    return () => {};
  }
  return marked(el, countUp(el, value, { from: plan.from, duration: COUNT_MS, format }));
}

/**
 * Counts a fresh result up from 0 every time it is drawn: a quiz score, an interview report. Each
 * one is new, so there is no memory; the same mark and timing as countOnce().
 * @param {HTMLElement} el
 * @param {number} value
 * @param {(n: number) => string} [format]
 * @param {() => void} [onDone] runs once the number has landed (straight away under reduced motion)
 * @returns {() => void} stop: ends the count at its final text
 */
export function countFresh(el, value, format = (n) => String(n), onDone = () => {}) {
  if (!(value > 0)) {
    el.textContent = format(value);
    return () => {};
  }
  return marked(el, countUp(el, value, { from: 0, duration: COUNT_MS, format }), onDone);
}

/** Marks a counting element `data-counting` until its count lands, then runs `onDone`. */
function marked(el, stop, onDone = () => {}) {
  if (reducedMotion()) {
    onDone();
    return stop;
  }
  el.dataset.counting = '';
  const done = setTimeout(() => {
    delete el.dataset.counting;
    onDone();
  }, COUNT_MS + 50);
  return () => {
    clearTimeout(done);
    delete el.dataset.counting;
    stop();
  };
}
