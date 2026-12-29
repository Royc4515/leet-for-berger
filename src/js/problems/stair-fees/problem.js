/**
 * Problem: Stair Fees
 *
 * Least total fee to climb past the last stair, paying cost[i] on every stair you step on, moving 1
 * or 2 stairs at a time and starting on stair 0 or 1. With best(i) the least fee to stand at
 * position i (unpaid), best(0) = best(1) = 0 and best(i) = min(best(i-1) + cost[i-1],
 * best(i-2) + cost[i-2]); the answer is best(n), kept in two variables. Classic wrong answers:
 * greedily stepping onto the cheaper of the next two stairs (fails on [1, 2, 100, 1]), stopping on
 * the last stair instead of past it, and plain recursion, which is exponential. n is raised to 10^5
 * from LeetCode's 1000, so plain recursion times out and memoized recursion runs 10^5 frames deep.
 */

import { mulberry32 } from '../../engine/rng.js';
import { intArray } from '../../engine/growth-inputs.js';

const MIN_N = 2;
const MAX_N = 100000;
const MAX_V = 999;

/**
 * Reference: rolling two-state DP over positions.
 * @param {number[]} cost
 * @returns {number} least total fee to reach the position past the last stair
 */
export function reference(cost) {
  let prev = 0; // best(i - 2)
  let cur = 0; // best(i - 1)
  for (let i = 2; i <= cost.length; i++) {
    const next = Math.min(cur + cost[i - 1], prev + cost[i - 2]);
    prev = cur;
    cur = next;
  }
  return cur;
}

function randomCosts(seed, n, lo, hi) {
  const rnd = mulberry32(seed);
  return Array.from({ length: n }, () => lo + Math.floor(rnd() * (hi - lo + 1)));
}

const visible = [
  { args: [[10, 15, 20]], expected: 15, note: 'Start on stair 1, pay 15, then climb 2 stairs past the top.' },
  { args: [[1, 100, 1, 1, 1, 100, 1, 1, 100, 1]], expected: 6, note: 'Step on stairs 0, 2, 4, 6, 7 and 9, skipping every 100.' },
  { args: [[5, 3]], expected: 3, note: 'Start on stair 1 and climb 1 stair past the top.' },
  { args: [[1, 2, 100, 1]], expected: 3, note: 'Start on the dearer stair 1 (2), then jump to stair 3 (1). Starting on stair 0 forces 1 + 2 + 1 = 4 at best.' },
  { args: [[7, 7, 7, 7]], expected: 14, note: 'Any route touches at least two of the four stairs.' },
];

// Hidden tests: two stairs each way round, a zero-cost stair, the greedy trap again deeper in the
// row, zero-fee stairs a jump of two must reach, a mid-size random row, then 10^5 stairs (random,
// all maximal, a pattern that punishes two-step jumps, small values) where plain recursion is
// exponential and memoized recursion runs 10^5 frames deep.
const hiddenArgs = [
  [[999, 0]],
  [[0, 999]],
  [[0, 0, 0]],
  [[3, 1, 2, 999, 1, 999, 1]],
  [[999, 999, 0, 999, 999, 0]],
  [randomCosts(211, 1000, 0, MAX_V)],
  [randomCosts(223, MAX_N, 0, MAX_V)],
  [Array(MAX_N).fill(MAX_V)],
  [Array.from({ length: MAX_N }, (_, i) => (i % 3 === 2 ? MAX_V : i % 7))],
  [randomCosts(227, MAX_N, 0, 3)],
];

export const problem = {
  id: 'stair-fees',
  title: 'Stair Fees',
  difficulty: 'Easy',
  topics: ['dp'],
  patterns: ['Dynamic Programming'],
  timeLimitMs: 2000,
  argNames: ['cost'],

  // Statement is trusted, author-written HTML. Never interpolate user input into it.
  statementHtml: `
    <p>A staircase has <code>n</code> stairs, numbered from <code>0</code>. Stepping on stair
    <code>i</code> costs a fee of <code>cost[i]</code>. You begin on the ground and may start on
    either stair <code>0</code> or stair <code>1</code>; from any stair you move up <code>1</code> or
    <code>2</code> stairs at a time.</p>
    <p>The goal is the top, the position just past the last stair (index <code>n</code>), which has no
    fee. Return the least total fee you can pay to reach it.</p>
  `,
  constraints: [
    '2 <= cost.length <= 10^5 (raised from LeetCode\'s 1000)',
    '0 <= cost[i] <= 999',
    'Target complexity: O(n) time, O(1) extra space',
  ],
  examples: visible.slice(0, 3).map((t) => ({
    input: `cost = ${JSON.stringify(t.args[0])}`,
    output: String(t.expected),
    explanation: t.note,
  })),

  // Socratic hint ladder, consumed by the AI Mentor (scripted provider today).
  hints: [
    'Is it safe to always step onto the cheaper of the next two stairs? Try [1, 2, 100, 1].',
    'To arrive at the top, where must you have been standing just before, and what did that stair cost?',
    'If you knew the least fee to reach each of the two positions below i, could you get the one for i?',
    'How many of those earlier answers do you need to keep at any moment?',
  ],

  // Walkthrough prose, shown after a solve (docs/PROBLEM_FORMAT.md).
  explanationHtml: `
    <h4>Idea</h4>
    <p>Let <code>best(i)</code> be the least fee to stand at position <code>i</code>, before paying
    for it. Starting on stair 0 or 1 is free, so <code>best(0) = best(1) = 0</code>, and
    <code>best(i) = min(best(i - 1) + cost[i - 1], best(i - 2) + cost[i - 2])</code>. The answer is
    <code>best(n)</code>, the top. Scan once, keeping only the last two values.</p>
    <h4>Why it works</h4>
    <p>Any route to position <code>i</code> arrives from <code>i - 1</code> or <code>i - 2</code> and
    pays the fee of the stair it leaves. The cheapest such route is the cheapest route to that stair
    plus its fee, so taking the smaller of the two options covers every route.</p>
    <h4>Complexity</h4>
    <p>O(n) time and O(1) extra space. Plain recursion tries both moves from every stair and is
    exponential.</p>
    <h4>Pitfall</h4>
    <p>Greedily stepping onto the cheaper of the next two stairs fails on
    <code>[1, 2, 100, 1]</code>: it starts on the 1 and is then forced onto the 2. Also aim past the
    last stair, at index <code>n</code>, not at the last stair itself.</p>
  `,

  // Neutral signature: starter code and harnesses for all 8 languages are generated from it.
  signature: {
    name: 'minCostClimbingStairs',
    params: [{ name: 'cost', type: 'int[]' }],
    returns: 'int',
  },

  /** Exactly 5 visible tests (detailed feedback). */
  visibleTests: visible.map(({ args, expected }) => ({ args, expected })),

  /** Exactly 10 hidden tests (pass/fail only). Expected values come from the reference. */
  hiddenTests: hiddenArgs.map((args) => ({ args, expected: reference(...args) })),

  /**
   * Custom input: cost as a JSON array.
   * @param {string} raw
   * @returns {{ ok: true, args: unknown[] } | { ok: false, error: string }}
   */
  parseCustomInput(raw) {
    let cost;
    try {
      cost = JSON.parse(raw.trim());
    } catch {
      return { ok: false, error: 'Enter cost as a JSON array, for example [10,15,20].' };
    }
    if (!Array.isArray(cost) || cost.length < MIN_N || cost.length > MAX_N) return { ok: false, error: 'cost must have 2 to 10^5 elements.' };
    if (!cost.every((v) => Number.isInteger(v) && v >= 0 && v <= MAX_V)) return { ok: false, error: 'Fees must be integers from 0 to 999.' };
    return { ok: true, args: [cost] };
  },

  /** Custom inputs have no author-provided answer, so the reference supplies it. */
  solveReference: (args) => reference(args[0]),

  // Growth estimate after Accepted (docs/adr/0004-complexity-feedback.md). Random fees; the
  // recurrence reads every stair once and has no early exit, so any fees are a worst case.
  growth: {
    target: 'n',
    n: 'cost.length',
    sizes: [1024000, 2048000, 4096000, 8192000],
    input: (n, seed) => [intArray(n, mulberry32(seed), { min: 0, max: MAX_V })],
  },
};

export default problem;
