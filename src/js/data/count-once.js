/**
 * When a number on a browse page counts up (docs/archive/SITEWIDE_LOOK_PLAN.md D4): the first time it is
 * seen in a browser session it counts from 0; afterwards it counts only when it rose, from where it
 * was. A returning user opens Problems many times a day, and a count on every visit is noise.
 *
 * Pure: no DOM, no storage, no clock. `ui/count-once.js` keeps the memory in sessionStorage.
 * Unit-tested in tests/count-once.test.js.
 */

/** How long one count takes, inside the 700 ms budget of the plan. */
export const COUNT_MS = 640;

/** @typedef {Record<string, number>} SeenNumbers number last shown per key, this session */

/**
 * Decides whether a number counts up, and from what.
 * @param {SeenNumbers} seen what this session has shown so far (never changed in place)
 * @param {string} key one number on one page, e.g. 'problems:solved'
 * @param {number} value the number to show now
 * @returns {{ from: number|null, seen: SeenNumbers }} from: where to count from, or null to just show it
 */
export function countPlan(seen, key, value) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return { from: null, seen };
  const prev = Object.hasOwn(seen, key) ? seen[key] : undefined;
  const from = prev === undefined ? (value > 0 ? 0 : null) : value > prev ? prev : null;
  return { from, seen: { ...seen, [key]: value } };
}

/**
 * Reads the stored memory; anything malformed reads as nothing seen, so a broken value never
 * stops a page from drawing. Only finite, non-negative numbers are kept, the same rule countPlan
 * applies to a value.
 * @param {string|null} raw
 * @returns {SeenNumbers}
 */
export function parseSeen(raw) {
  try {
    const data = JSON.parse(raw ?? '');
    if (!data || typeof data !== 'object' || Array.isArray(data)) return {};
    return Object.fromEntries(Object.entries(data).filter(([, v]) => typeof v === 'number' && Number.isFinite(v) && v >= 0));
  } catch {
    return {};
  }
}
