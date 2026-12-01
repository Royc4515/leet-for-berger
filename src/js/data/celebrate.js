/**
 * Which completions to celebrate (docs/archive/SITEWIDE_LOOK_PLAN.md Part 6): a tier, a topic or a company
 * that reached 100% since this device last looked at that page bursts once. Pure: the memory is a
 * plain object of scopes ("path", "company:<slug>") to the ids complete when last seen; the view
 * reads and writes it (localStorage `lfb:celebrated:v1`).
 *
 * A scope seen for the first time records what is complete without celebrating, so a returning
 * user is not greeted by a burst for work finished long ago. An id that is no longer complete
 * (progress reset) leaves the memory, so finishing it again is celebrated again.
 */

/**
 * @param {Record<string, string[]>} memory
 * @param {string} scope one page's set, e.g. 'path' or 'company:google'
 * @param {string[]} complete ids complete now, e.g. ['tier:0', 'topic:arrays']
 * @returns {{ fresh: string[], memory: Record<string, string[]> }} fresh: complete now, not before
 */
export function celebratePlan(memory, scope, complete) {
  const now = [...new Set(complete.filter((id) => typeof id === 'string' && id))];
  const before = Object.hasOwn(memory, scope) ? memory[scope] : undefined;
  const fresh = Array.isArray(before) ? now.filter((id) => !before.includes(id)) : [];
  return { fresh, memory: { ...memory, [scope]: now } };
}

/**
 * Reads the stored memory; anything malformed reads as empty, so the worst case is no burst.
 * @param {string|null} raw
 * @returns {Record<string, string[]>}
 */
export function parseCelebrated(raw) {
  let value;
  try {
    value = JSON.parse(raw ?? '');
  } catch {
    return {};
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const out = {};
  for (const [scope, ids] of Object.entries(value)) {
    if (Array.isArray(ids)) out[scope] = ids.filter((id) => typeof id === 'string');
  }
  return out;
}

/**
 * The one burst a page plays (D6: at most one signature moment per page): a tier before a topic,
 * then path order.
 * @param {string[]} fresh ids from celebratePlan, in page order
 * @returns {string|null}
 */
export function pickCelebration(fresh) {
  return fresh.find((id) => id.startsWith('tier:')) ?? fresh[0] ?? null;
}
