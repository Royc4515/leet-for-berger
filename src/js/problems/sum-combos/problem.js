/**
 * Problem: Sum Combos
 *
 * Every multiset of the given distinct positive values (each usable any number of times) that
 * adds up to a target. Backtracking with pruning: walk the sorted values, allow the current value
 * again, and stop a branch as soon as the next value overshoots what is left.
 *
 * The output order is fixed so judging is exact: each combination non-decreasing, and the list
 * sorted lexicographically. A depth-first search over the sorted values that tries smaller values
 * first and records a combination when the remainder hits zero produces exactly this order (no
 * combination is a prefix of another, since all have the same sum).
 */

import { mulberry32 } from '../../engine/rng.js';

const MAX_N = 30;
const MIN_V = 2;
const MAX_V = 40;
const MAX_TARGET = 40;
// The statement guarantees fewer than this many combinations; custom input is held to it too.
const MAX_ANSWERS = 150;

/**
 * Reference: sort, then depth-first search; each step reuses the current value or moves right,
 * and breaks out of the loop once a value exceeds the remainder.
 * @param {number[]} candidates distinct positive integers
 * @param {number} target
 * @returns {number[][]}
 */
export function reference(candidates, target) {
  const a = [...candidates].sort((x, y) => x - y);
  const out = [];
  const path = [];
  const dfs = (start, left) => {
    if (left === 0) {
      out.push([...path]);
      return;
    }
    for (let i = start; i < a.length && a[i] <= left; i++) {
      path.push(a[i]);
      dfs(i, left - a[i]);
      path.pop();
    }
  };
  dfs(0, target);
  return out;
}

/**
 * Max-size case: 30 distinct seeded values from [2, 40] in seeded order, and the largest target
 * from 40 down whose answer stays under the 150-combination guarantee.
 */
function maxCase(seed) {
  const rnd = mulberry32(seed);
  const pool = Array.from({ length: MAX_V - MIN_V + 1 }, (_, i) => i + MIN_V);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const candidates = pool.slice(0, MAX_N);
  let target = MAX_TARGET;
  while (reference(candidates, target).length >= MAX_ANSWERS) target--;
  return [candidates, target];
}

/** n distinct seeded values from [lo, 40], in seeded order, with the given target. */
function sampled(seed, n, lo, target) {
  const rnd = mulberry32(seed);
  const pool = Array.from({ length: MAX_V - lo + 1 }, (_, i) => i + lo);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return [pool.slice(0, n), target];
}

const visible = [
  { args: [[2, 3, 6, 7], 7], expected: [[2, 2, 3], [7]], note: '2 is used twice in [2, 2, 3]; 7 on its own is also a combination.' },
  { args: [[2, 3, 5], 8], expected: [[2, 2, 2, 2], [2, 3, 3], [3, 5]], note: 'Combinations are listed in lexicographic order.' },
  { args: [[2], 1], expected: [], note: 'Nothing adds up to 1, so the answer is empty.' },
  {
    args: [[8, 4, 2], 8],
    expected: [[2, 2, 2, 2], [2, 2, 4], [4, 4], [8]],
    note: 'The input is not sorted, but every combination is written in non-decreasing order.',
  },
  { args: [[10, 2], 12], expected: [[2, 2, 2, 2, 2, 2], [2, 10]], note: 'Values compare numerically: 2 before 10.' },
];

// Hidden tests: the smallest exact hit, one value equal to the target, a near miss with no
// answer, a string-sort trap (2, 10, 20), only even values against an even target, every value
// from 2 to 31 against 20 (137 answers), and the largest inputs (30 values, near 150 answers).
const hiddenArgs = [
  [[2], 2],
  [[40], 40],
  [[3, 4], 5],
  [[20, 2, 10, 30], 40],
  [[8, 6, 4, 2], 20],
  sampled(5, 8, MIN_V, 30),
  sampled(9, 20, 5, 40),
  [Array.from({ length: MAX_N }, (_, i) => MAX_N + 1 - i), 20],
  maxCase(11),
  maxCase(17),
];

export const problem = {
  id: 'sum-combos',
  title: 'Sum Combos',
  difficulty: 'Medium',
  topics: ['arrays-strings'],
  patterns: ['Backtracking'],
  timeLimitMs: 3000,
  argNames: ['candidates', 'target'],

  // Statement is trusted, author-written HTML. Never interpolate user input into it.
  statementHtml: `
    <p>Given an array <code>candidates</code> of <em>distinct</em> positive integers and an integer
    <code>target</code>, return every unique combination of values from <code>candidates</code>
    whose sum is <code>target</code>. Each value may be used any number of times. Two combinations
    are the same when they use every value the same number of times.</p>
    <p>The order is fixed: write each combination in non-decreasing order, and sort the list of
    combinations lexicographically, comparing values numerically. If no combination exists, return
    an empty list.</p>
    <p>The inputs are chosen so that fewer than 150 combinations add up to <code>target</code>.</p>
  `,
  constraints: [
    '1 <= candidates.length <= 30',
    '2 <= candidates[i] <= 40',
    'All values in candidates are distinct',
    '1 <= target <= 40',
    'Fewer than 150 combinations sum to target',
    'Each combination non-decreasing; the list in lexicographic order',
    'Target complexity: O(n * 2^(t / m)) time in the worst case, where m is the smallest value; in practice proportional to the answers found',
  ],
  examples: visible.slice(0, 3).map((t) => ({
    input: `candidates = ${JSON.stringify(t.args[0])}, target = ${t.args[1]}`,
    output: JSON.stringify(t.expected),
    explanation: t.note,
  })),

  // Socratic hint ladder, consumed by the AI Mentor (scripted provider today).
  hints: [
    'If the same value can be picked again, what should the next step of the search be allowed to choose?',
    'How can you avoid producing both [2, 3] and [3, 2]? What if each step may only pick values no smaller than the last one?',
    'After sorting, once one value is larger than what is left of the target, what about every value after it?',
    'When exactly should a combination be recorded, and what must you store so later changes do not alter it?',
    'How does the default sort in your language order 10 and 2?',
  ],

  // Walkthrough prose, shown after a solve (docs/PROBLEM_FORMAT.md).
  explanationHtml: `
    <h4>Idea</h4>
    <p>Sort the values, then run a depth-first search carrying the remainder and a start index.
    Each call tries every value from the start index on: it adds the value, recurses with the same
    index (so the value may repeat), and removes it again. When the remainder reaches zero, record
    a copy of the current combination.</p>
    <h4>Why it works</h4>
    <p>Because a step never picks a value earlier than the last one, each multiset is built in
    exactly one way: in non-decreasing order. Trying smaller values first yields the combinations
    in lexicographic order. Sorting also allows pruning: once a value exceeds the remainder, every
    later value does too, so the loop stops.</p>
    <h4>Complexity</h4>
    <p>Exponential in the worst case, roughly O(n * 2^(t / m)) for target t and smallest value m,
    plus the cost of copying each answer. With pruning the search stays close to the number of
    combinations found.</p>
    <h4>Pitfall</h4>
    <p>Restarting the loop at index 0 in every call produces the same combination in several
    orders. Recurse with <code>i</code>, not <code>i + 1</code> (that would forbid reuse) and not
    <code>0</code>. Store a copy of the path, and sort numerically.</p>
  `,

  // Neutral signature: starter code and harnesses for all 8 languages are generated from it.
  signature: {
    name: 'combinationSum',
    params: [
      { name: 'candidates', type: 'int[]' },
      { name: 'target', type: 'int' },
    ],
    returns: 'int[][]',
  },

  /** Exactly 5 visible tests (detailed feedback). */
  visibleTests: visible.map(({ args, expected }) => ({ args, expected })),

  /** Exactly 10 hidden tests (pass/fail only). Expected values come from the reference. */
  hiddenTests: hiddenArgs.map((args) => ({ args, expected: reference(...args) })),

  /**
   * Custom input: two lines, candidates as a JSON array, then target.
   * @param {string} raw
   * @returns {{ ok: true, args: unknown[] } | { ok: false, error: string }}
   */
  parseCustomInput(raw) {
    const lines = raw.trim().split('\n').map((l) => l.trim()).filter(Boolean);
    if (lines.length !== 2) return { ok: false, error: 'Enter two lines: candidates as a JSON array, then target.' };
    let candidates;
    let target;
    try {
      candidates = JSON.parse(lines[0]);
      target = JSON.parse(lines[1]);
    } catch {
      return { ok: false, error: 'Both lines must be valid JSON.' };
    }
    if (!Array.isArray(candidates) || candidates.length < 1 || candidates.length > MAX_N) return { ok: false, error: 'candidates must have 1 to 30 elements.' };
    if (!candidates.every((v) => Number.isInteger(v) && v >= MIN_V && v <= MAX_V)) return { ok: false, error: 'Values must be integers from 2 to 40.' };
    if (new Set(candidates).size !== candidates.length) return { ok: false, error: 'Values must be distinct.' };
    if (!Number.isInteger(target) || target < 1 || target > MAX_TARGET) return { ok: false, error: 'target must be an integer from 1 to 40.' };
    if (reference(candidates, target).length >= MAX_ANSWERS) return { ok: false, error: 'This input has 150 or more combinations; use a smaller target or larger values.' };
    return { ok: true, args: [candidates, target] };
  },

  /** Custom inputs have no author-provided answer, so the reference supplies it. */
  solveReference: (args) => reference(args[0], args[1]),
};

export default problem;
