/**
 * Problem: Triplet Target
 *
 * Merging two triplets keeps the element-wise max, so a merge can only raise values. A triplet
 * with any value above the target's at the same position can never be part of a merge that ends
 * at the target, while every other triplet is harmless. The target is reachable exactly when the
 * harmless triplets, merged together, hit all three target values. One pass, O(n). Trying every
 * pair of triplets (or simulating merges until nothing changes) is quadratic and too slow at
 * n = 10^5; checking only that each target value appears somewhere, without discarding the
 * triplets that overshoot, is the classic wrong answer.
 */

import { mulberry32 } from '../../engine/rng.js';

const MAX_N = 100000;
const MAX_V = 1000;

/**
 * Reference: merge every triplet that stays at or below the target, then compare.
 * @param {number[][]} triplets
 * @param {number[]} target
 * @returns {boolean}
 */
export function reference(triplets, target) {
  const best = [0, 0, 0];
  for (const t of triplets) {
    if (t[0] <= target[0] && t[1] <= target[1] && t[2] <= target[2]) {
      for (let k = 0; k < 3; k++) best[k] = Math.max(best[k], t[k]);
    }
  }
  return best[0] === target[0] && best[1] === target[1] && best[2] === target[2];
}

/** One random triplet with values in [1, max]. */
function randomTriplet(rnd, max = MAX_V) {
  return [1 + Math.floor(rnd() * max), 1 + Math.floor(rnd() * max), 1 + Math.floor(rnd() * max)];
}

/**
 * n triplets that never help: a random triplet that overshoots the target somewhere stays as it
 * is (and may well hold target values elsewhere, which traps a solution that forgets to discard
 * it); one that does not is pushed strictly below the target at every position. The helpers the
 * caller appends then decide the answer alone. Every target value must be at least 2.
 */
function decoys(rnd, n, target) {
  return Array.from({ length: n }, () => {
    const t = randomTriplet(rnd);
    if (t[0] <= target[0] && t[1] <= target[1] && t[2] <= target[2]) {
      for (let k = 0; k < 3; k++) t[k] = Math.min(t[k], target[k] - 1);
    }
    return t;
  });
}

/**
 * Max-size input whose answer depends on the last few triplets: n - helpers.length decoys,
 * then the helpers, so a solution that stops early or tries pairs cannot shortcut it.
 */
function bigCase(seed, target, helpers) {
  const rnd = mulberry32(seed);
  return [[...decoys(rnd, MAX_N - helpers.length, target), ...helpers], target];
}

/** n random triplets and a random target, all values in [1, maxV]. */
function randomCase(seed, n, maxV) {
  const rnd = mulberry32(seed);
  const target = randomTriplet(rnd, maxV);
  const triplets = Array.from({ length: n }, () => randomTriplet(rnd, maxV));
  return [triplets, target];
}

const visible = [
  { args: [[[2, 5, 3], [1, 8, 4], [1, 7, 5]], [2, 7, 5]], expected: true, note: 'Merge [2,5,3] and [1,7,5] into [2,7,5]. [1,8,4] would push the middle value past 7, so leave it out.' },
  { args: [[[3, 4, 5], [4, 5, 6]], [3, 2, 5]], expected: false, note: 'Both triplets have a middle value above 2, so no merge can ever show a 2 there.' },
  { args: [[[2, 5, 3], [2, 3, 4], [1, 2, 5], [5, 2, 3]], [5, 5, 5]], expected: true, note: 'Merging [2,5,3], [1,2,5] and [5,2,3] in turn gives [5,5,5].' },
  { args: [[[1, 3, 1], [10, 1, 1], [1, 1, 4]], [1, 3, 4]], expected: true, note: '[10,1,1] overshoots the first value, but [1,3,1] and [1,1,4] are enough.' },
  { args: [[[4, 1, 2]], [4, 1, 2]], expected: true, note: 'With one triplet no merge is possible, but it already equals the target.' },
];

// Hidden tests: a single triplet that differs from the target, every target value present but
// only in triplets that overshoot elsewhere (defeats "each value appears somewhere"), a near miss
// where two values are reachable and the third only from an overshooting triplet, small random
// sets, then 10^5 triplets: decoys with the helpers at the very end (true), the same with the
// last helper overshooting by one (false), every triplet equal to the target, and every value
// at the 1000 cap with a target of all 1000s reached only by three helpers far apart. Trying
// pairs is about 5 * 10^9 checks at this size.
const hiddenArgs = [
  [[[1, 1, 1]], [1, 1, 2]],
  [[[5, 9, 1], [9, 2, 5], [1, 5, 9]], [5, 5, 5]],
  [[[3, 1, 1], [1, 4, 1], [2, 2, 7], [1, 5, 6]], [3, 4, 6]],
  randomCase(41, 8, 6),
  randomCase(43, 1000, 30),
  bigCase(47, [700, 650, 900], [[700, 1, 1], [1, 650, 1], [1, 1, 900]]),
  bigCase(53, [700, 650, 900], [[700, 1, 1], [1, 650, 1], [2, 651, 900]]),
  [Array.from({ length: MAX_N }, () => [17, 450, 999]), [17, 450, 999]],
  (() => {
    const rnd = mulberry32(59);
    const target = [MAX_V, MAX_V, MAX_V];
    const triplets = Array.from({ length: MAX_N }, () => randomTriplet(rnd, MAX_V - 1));
    triplets[11] = [MAX_V, 3, 5];
    triplets[MAX_N / 2] = [8, MAX_V, 2];
    triplets[MAX_N - 1] = [4, 9, MAX_V];
    return [triplets, target];
  })(),
  (() => {
    const rnd = mulberry32(61);
    const target = [2, 2, 2];
    // Values of 1 or 2 everywhere, but every triplet that has a 2 also has a 3: false.
    const triplets = Array.from({ length: MAX_N }, () => {
      const t = [1 + Math.floor(rnd() * 2), 1 + Math.floor(rnd() * 2), 1 + Math.floor(rnd() * 2)];
      if (t.includes(2)) t[t.indexOf(1) === -1 ? Math.floor(rnd() * 3) : t.indexOf(1)] = 3;
      return t;
    });
    return [triplets, target];
  })(),
];

export const problem = {
  id: 'triplet-target',
  title: 'Triplet Target',
  difficulty: 'Medium',
  topics: ['greedy'],
  patterns: ['Greedy', 'Filtering'],
  timeLimitMs: 2000,
  argNames: ['triplets', 'target'],

  // Statement is trusted, author-written HTML. Never interpolate user input into it.
  statementHtml: `
    <p>You are given a list of <code>triplets</code>, where <code>triplets[i] = [a, b, c]</code>,
    and one more triplet <code>target = [x, y, z]</code>.</p>
    <p>You may repeat this operation any number of times (including zero): pick two different
    indices <code>i</code> and <code>j</code> and replace <code>triplets[j]</code> with
    <code>[max(a<sub>i</sub>, a<sub>j</sub>), max(b<sub>i</sub>, b<sub>j</sub>), max(c<sub>i</sub>, c<sub>j</sub>)]</code>,
    the position-by-position maximum of the two.</p>
    <p>Return <code>true</code> if, after some sequence of operations, <code>target</code> is
    one of the triplets in the list, and <code>false</code> otherwise.</p>
  `,
  constraints: [
    '1 <= triplets.length <= 10^5',
    'triplets[i].length == target.length == 3',
    '1 <= a, b, c, x, y, z <= 1000',
    'Target complexity: O(n) time, O(1) extra space',
  ],
  examples: visible.slice(0, 3).map((t) => ({
    input: `triplets = ${JSON.stringify(t.args[0])}, target = ${JSON.stringify(t.args[1])}`,
    output: String(t.expected),
    explanation: t.note,
  })),

  // Socratic hint ladder, consumed by the AI Mentor (scripted provider today).
  hints: [
    'Can a merge ever make a value smaller? What does that tell you about a triplet whose middle value is above the target\'s?',
    'If a triplet never goes above the target at any position, can merging it in ever hurt?',
    'Suppose you merged every triplet that is safe in that sense. What would the result look like, and when does it equal the target?',
    'Do you need to track which triplets you merged, or only the largest value seen so far at each position?',
  ],

  // Walkthrough prose, shown after a solve (docs/PROBLEM_FORMAT.md).
  explanationHtml: `
    <h4>Idea</h4>
    <p>Skip every triplet that is above the target at any position. Merge all the others by
    keeping a running maximum for each of the three positions. Return whether those three
    maxima equal the target.</p>
    <h4>Why it works</h4>
    <p>A merge takes maxima, so values only grow. A triplet that overshoots the target somewhere
    would carry that overshoot into anything it touches, so it can never be part of a merge that
    ends at the target. Every other triplet is safe: merging it in keeps each value at or below
    the target. Merging all safe triplets gives the largest result that stays under the target,
    so if even that misses a value, nothing reaches it; if it hits all three, merging them one by
    one into a single slot produces the target.</p>
    <h4>Complexity</h4>
    <p>O(n) time, one pass over the triplets. O(1) extra space: three running maxima.</p>
    <h4>Pitfall</h4>
    <p>Checking only that each target value appears in some triplet is wrong: the triplet holding
    that value may overshoot another position, as <code>[1,8,4]</code> does against
    <code>[2,7,5]</code>. Filter first, then look for the values.</p>
  `,

  // Neutral signature: starter code and harnesses for all 8 languages are generated from it.
  signature: {
    name: 'mergeTriplets',
    params: [
      { name: 'triplets', type: 'int[][]' },
      { name: 'target', type: 'int[]' },
    ],
    returns: 'bool',
  },

  /** Exactly 5 visible tests (detailed feedback). */
  visibleTests: visible.map(({ args, expected }) => ({ args, expected })),

  /** Exactly 10 hidden tests (pass/fail only). Expected values come from the reference. */
  hiddenTests: hiddenArgs.map((args) => ({ args, expected: reference(...args) })),

  /**
   * Custom input: two lines, triplets as a JSON array of [a, b, c], then target as [x, y, z].
   * @param {string} raw
   * @returns {{ ok: true, args: unknown[] } | { ok: false, error: string }}
   */
  parseCustomInput(raw) {
    const lines = raw.trim().split('\n').map((l) => l.trim()).filter(Boolean);
    if (lines.length !== 2) return { ok: false, error: 'Enter two lines: triplets as a JSON array, then target, for example [[2,5,3],[1,7,5]] and [2,7,5].' };
    let triplets;
    let target;
    try {
      triplets = JSON.parse(lines[0]);
      target = JSON.parse(lines[1]);
    } catch {
      return { ok: false, error: 'Both lines must be valid JSON.' };
    }
    const valid = (t) => Array.isArray(t) && t.length === 3 && t.every((v) => Number.isInteger(v) && v >= 1 && v <= MAX_V);
    if (!Array.isArray(triplets) || triplets.length < 1 || triplets.length > MAX_N) return { ok: false, error: 'There must be 1 to 10^5 triplets.' };
    if (!triplets.every(valid)) return { ok: false, error: 'Each triplet must be three integers from 1 to 1000.' };
    if (!valid(target)) return { ok: false, error: 'target must be three integers from 1 to 1000.' };
    return { ok: true, args: [triplets, target] };
  },

  /** Custom inputs have no author-provided answer, so the reference supplies it. */
  solveReference: (args) => reference(args[0], args[1]),

  // Decoys that each stay strictly below the target at one position, with the three helpers
  // that complete it at the very end, so a solution that stops early still reads every
  // triplet and the answer is true. Trying pairs of triplets is quadratic.
  growth: {
    target: 'n',
    n: 'triplets.length',
    sizes: [62500, 125000, 250000, 500000, 1000000],
    input: (n, seed) => {
      const rnd = mulberry32(seed);
      const target = [700, 650, 900];
      const helpers = [[700, 1, 1], [1, 650, 1], [1, 1, 900]];
      return [[...decoys(rnd, Math.max(0, n - 3), target), ...helpers], target];
    },
    // One small array per triplet: the solve is a few ns per element, so garbage collection from building
    // and copying the input dominates the noise. A quiet run reads "matches", a busy one "inconclusive".
    inconclusiveOk: true,
  },
};

export default problem;
