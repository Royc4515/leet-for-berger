/**
 * Hints on the problem screen: which steps there are and whether the topic starts hidden.
 *
 * A problem's topic and patterns ("Two Pointers", "Hash Map") give the approach away. Where the
 * user should find it themselves (today's daily challenge and practice from a company's list until
 * the problem is solved, and every timed session) they are hidden, and opening them is the first hint. The problem's own hints (the
 * ladder its author wrote, 3-5 questions) follow, one at a time. Pure: no DOM, no clock.
 */

/**
 * Whether the problem screen hides the topic and pattern tags at first.
 * @param {{ inSession: boolean, problemId: string, dailyId?: string|null, fromCompany?: boolean, solved?: boolean }} opts
 *   inSession: an interview, mock OA or battle; dailyId: today's daily challenge, when known;
 *   fromCompany: opened from a company's list, where the interview it prepares for will not say
 * @returns {boolean}
 */
export function topicStartsHidden({ inSession, problemId, dailyId = null, fromCompany = false, solved = false }) {
  if (inSession) return true;
  // A solved problem is a review: nothing left to give away.
  return (fromCompany || dailyId === problemId) && !solved;
}

/**
 * The steps the Hints block opens, in order: the topic first when it is hidden, then each hint.
 * @param {{ topics: string[], patterns?: string[], hints?: string[], topicHidden: boolean }} opts
 *   topics: display labels of the problem's topics
 * @returns {({ kind: 'topic', labels: string[] } | { kind: 'hint', text: string, n: number })[]}
 */
export function hintSteps({ topics, patterns = [], hints = [], topicHidden }) {
  const steps = [];
  const labels = [...topics, ...patterns];
  if (topicHidden && labels.length) steps.push({ kind: 'topic', labels });
  hints.forEach((text, i) => steps.push({ kind: 'hint', text, n: i + 1 }));
  return steps;
}

/**
 * The Hints block's summary line: how many steps are open.
 * @param {number} open
 * @param {number} total
 * @returns {string}
 */
export function hintsSummary(open, total) {
  const n = Math.max(0, Math.min(open, total));
  return n ? `Hints · ${n} of ${total} open` : `Hints · ${total}`;
}

/**
 * The button that opens the next step, or null when every step is open.
 * @param {ReturnType<typeof hintSteps>} steps
 * @param {number} open
 * @returns {string|null}
 */
export function nextHintLabel(steps, open) {
  const next = steps[open];
  if (!next) return null;
  return next.kind === 'topic' ? 'Show the topic' : `Show hint ${next.n}`;
}
