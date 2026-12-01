/**
 * The 100% moment (docs/archive/SITEWIDE_LOOK_PLAN.md Part 6): the decision is the pure celebratePlan() in
 * data/celebrate.js; this module keeps its memory in localStorage and plays the burst once the
 * element is on screen, so a completion further down the page is not celebrated out of sight.
 * Loaded with the views that use it, so it stays out of the startup graph.
 */
import { burst } from './motion.js';
import { celebratePlan, parseCelebrated } from '../data/celebrate.js';

const KEY = 'lfb:celebrated:v1';

/**
 * Records what is complete on one page and returns what became complete since the last look.
 * Blocked storage returns nothing: without a memory every visit would look new.
 * @param {string} scope e.g. 'path' or 'company:google'
 * @param {string[]} complete ids complete now, in page order
 * @returns {string[]}
 */
export function freshCompletions(scope, complete) {
  try {
    const plan = celebratePlan(parseCelebrated(localStorage.getItem(KEY)), scope, complete);
    localStorage.setItem(KEY, JSON.stringify(plan.memory));
    return plan.fresh;
  } catch {
    return [];
  }
}

/**
 * Bursts green and amber hexes from `el` the first time most of it is on screen (straight away
 * when it already is). Nothing plays under reduced motion (burst() checks).
 * @param {Element|null} el
 * @param {() => void} [onPlayed] runs once the burst has played
 * @returns {() => void} stop: forget the element (call it on re-render and cleanup)
 */
export function burstWhenSeen(el, onPlayed = () => {}) {
  if (!el || typeof IntersectionObserver !== 'function') return () => {};
  const io = new IntersectionObserver(
    (entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      io.disconnect();
      burst(el, { count: 18, colors: ['var(--ok)', 'var(--accent)'] });
      onPlayed();
    },
    { threshold: 0.6 },
  );
  io.observe(el);
  return () => io.disconnect();
}
