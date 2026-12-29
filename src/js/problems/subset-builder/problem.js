/**
 * Problem: Subset Builder
 *
 * Every subset of a set of distinct integers. The canonical backtracking template: at each step
 * either record the current partial choice or extend it with a later element. There are 2^n
 * subsets, so the work is O(2^n * n) whatever the method; the point is generating each exactly
 * once.
 *
 * The output order is fixed so judging is exact: each subset ascending, and the list sorted
 * lexicographically, with a subset placed before every subset that extends it ([] first). A
 * depth-first search over the sorted values that records each node on entry produces exactly
 * this order.
 */

import { mulberry32 } from '../../engine/rng.js';

const MAX_N = 14;
const MAX_V = 10;

/**
 * Reference: sort, then depth-first search recording every partial subset on entry.
 * @param {number[]} nums distinct integers
 * @returns {number[][]}
 */
export function reference(nums) {
  const a = [...nums].sort((x, y) => x - y);
  const out = [];
  const path = [];
  const dfs = (start) => {
    out.push([...path]);
    for (let i = start; i < a.length; i++) {
      path.push(a[i]);
      dfs(i + 1);
      path.pop();
    }
  };
  dfs(0);
  return out;
}

/** n distinct seeded values from [-MAX_V, MAX_V], in seeded (Fisher-Yates) order. */
function distinctValues(seed, n) {
  const rnd = mulberry32(seed);
  const pool = Array.from({ length: 2 * MAX_V + 1 }, (_, i) => i - MAX_V);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, n);
}

const visible = [
  {
    args: [[1, 2, 3]],
    expected: [[], [1], [1, 2], [1, 2, 3], [1, 3], [2], [2, 3], [3]],
    note: 'A subset comes right before the subsets that extend it, so [1, 2] precedes [1, 2, 3], which precedes [1, 3].',
  },
  { args: [[0]], expected: [[], [0]], note: 'The empty subset always counts.' },
  { args: [[3, 1]], expected: [[], [1], [1, 3], [3]], note: 'The input is not sorted, but every subset is written in ascending order.' },
  { args: [[-1, 5]], expected: [[], [-1], [-1, 5], [5]], note: 'Values compare numerically: -1 before 5.' },
  {
    args: [[10, -10, 0]],
    expected: [[], [-10], [-10, 0], [-10, 0, 10], [-10, 10], [0], [0, 10], [10]],
    note: 'Numeric order, not the order of the characters: -10 < 0 < 10.',
  },
];

// Hidden tests: negatives mixed with positives (string sorting breaks), a descending input,
// values where 2 and 10 trap a string sort, and the largest inputs (14 values, 16384 subsets).
const hiddenArgs = [
  [[5]],
  [[4, 3, 2, 1]],
  [[2, 10, 1]],
  [[-3, -2, -1, 0]],
  [distinctValues(3, 7)],
  [distinctValues(5, 10)],
  [distinctValues(7, 12)],
  [distinctValues(11, MAX_N)],
  [distinctValues(13, MAX_N)],
  [Array.from({ length: MAX_N }, (_, i) => MAX_V - i)],
];

export const problem = {
  id: 'subset-builder',
  title: 'Subset Builder',
  difficulty: 'Medium',
  topics: ['arrays-strings'],
  patterns: ['Backtracking', 'Bit Manipulation'],
  timeLimitMs: 3000,
  argNames: ['nums'],

  // Statement is trusted, author-written HTML. Never interpolate user input into it.
  statementHtml: `
    <p>Given an array <code>nums</code> of <em>distinct</em> integers, return every subset of its
    values (the power set), including the empty subset and the full set.</p>
    <p>The order is fixed: write each subset in ascending order, and sort the list of subsets
    lexicographically, comparing values numerically. A subset that is a prefix of another comes
    first, so <code>[1, 2]</code> comes before <code>[1, 2, 3]</code>, which comes before
    <code>[1, 3]</code>, and the empty subset is always first.</p>
  `,
  constraints: [
    '1 <= nums.length <= 14 (raised from the usual 10)',
    '-10 <= nums[i] <= 10',
    'All values in nums are distinct',
    'Each subset ascending; the list in lexicographic order',
    'Target complexity: O(2^n * n) time, the size of the output',
  ],
  examples: visible.slice(0, 3).map((t) => ({
    input: `nums = ${JSON.stringify(t.args[0])}`,
    output: JSON.stringify(t.expected),
    explanation: t.note,
  })),

  // Socratic hint ladder, consumed by the AI Mentor (scripted provider today).
  hints: [
    'For each value, how many choices do you have about including it? How many subsets does that make?',
    'If you sort the values first, how do you keep every subset ascending for free?',
    'Picture a search that, from the current subset, may add any value larger than its last one. Which subsets does it visit?',
    'When should a subset be recorded: when the search reaches it, or only when it can grow no further?',
    'How does the default sort in your language order 10, 2 and -1?',
  ],

  // Walkthrough prose, shown after a solve (docs/PROBLEM_FORMAT.md).
  explanationHtml: `
    <h4>Idea</h4>
    <p>Sort the values, then run a depth-first search where each call first records the current
    partial subset and then tries extending it with each later value in turn, undoing the choice on
    the way back.</p>
    <h4>Why it works</h4>
    <p>Each subset of the sorted values is reached by exactly one path, adding its elements in
    increasing order, so nothing is missed or repeated. Recording a subset on entry, before any of
    its extensions, puts every prefix ahead of the subsets that extend it, and trying smaller next
    values first gives the required lexicographic order.</p>
    <h4>Complexity</h4>
    <p>O(2^n * n) time and space: there are 2^n subsets and copying each costs up to n. No method
    can do better, because that is the size of the output.</p>
    <h4>Pitfall</h4>
    <p>Store a copy of the current subset, not the working list itself, or every entry ends up as
    the same emptied list. And sort numerically first: the input is unsorted, and a string sort
    would put <code>-1</code> and <code>10</code> in the wrong places.</p>
    <h4>Brute force first</h4>
    <p>Count a bitmask from 0 to 2^n - 1, take the values whose bits are set, then sort the list of
    subsets. Every subset is one mask, so it is correct, and producing them is already O(2^n * n).
    The waste is the final sort: about 2^n * log(2^n) comparisons of up to n values, O(2^n * n^2),
    some 3.2 * 10^6 value comparisons at n = 14. The depth-first search emits the subsets already in
    order, so no sort is needed.</p>
    <h4>Trace</h4>
    <p>On <code>nums = [3,1]</code>, sorted to <code>[1,3]</code>:</p>
    <table class="trace" data-case="3">
      <thead><tr><th>call</th><th>current subset</th><th>record</th><th>then try</th></tr></thead>
      <tbody>
        <tr><td>dfs(0)</td><td>[]</td><td>[]</td><td>add 1, then add 3</td></tr>
        <tr><td>dfs(1)</td><td>[1]</td><td>[1]</td><td>add 3</td></tr>
        <tr><td>dfs(2)</td><td>[1,3]</td><td>[1,3]</td><td>nothing left; remove 3, then 1</td></tr>
        <tr><td>dfs(2)</td><td>[3]</td><td>[3]</td><td>nothing left; remove 3</td></tr>
      </tbody>
    </table>
    <p>Result: <code>[[],[1],[1,3],[3]]</code>.</p>
    <h4>Follow-ups</h4>
    <ul>
      <li>The values may repeat: sort, and skip a value equal to the one before it at the same depth.</li>
      <li>Only subsets of size <code>k</code>: record only at depth <code>k</code>, and stop early when
      too few values remain.</li>
      <li>Iterative version: start from <code>[[]]</code> and, for each value, append a copy of every
      subset with that value added (a different order, then sorted).</li>
    </ul>
    <h4>What interviewers look for</h4>
    <p>That you state the output size, 2^n subsets, as the lower bound, record a copy rather than the
    working list, and can explain why recording on entry gives the required order. Knowing both the
    recursion and the bitmask version is a plus.</p>
  `,

  // Neutral signature: starter code and harnesses for all 8 languages are generated from it.
  signature: {
    name: 'subsets',
    params: [{ name: 'nums', type: 'int[]' }],
    returns: 'int[][]',
  },

  /** Exactly 5 visible tests (detailed feedback). */
  visibleTests: visible.map(({ args, expected }) => ({ args, expected })),

  /** Exactly 10 hidden tests (pass/fail only). Expected values come from the reference. */
  hiddenTests: hiddenArgs.map((args) => ({ args, expected: reference(...args) })),

  /**
   * Custom input: nums as a JSON array.
   * @param {string} raw
   * @returns {{ ok: true, args: unknown[] } | { ok: false, error: string }}
   */
  parseCustomInput(raw) {
    let nums;
    try {
      nums = JSON.parse(raw.trim());
    } catch {
      return { ok: false, error: 'Enter nums as a JSON array, for example [1,2,3].' };
    }
    if (!Array.isArray(nums) || nums.length < 1 || nums.length > MAX_N) return { ok: false, error: 'nums must have 1 to 14 elements.' };
    if (!nums.every((v) => Number.isInteger(v) && Math.abs(v) <= MAX_V)) return { ok: false, error: 'Values must be integers from -10 to 10.' };
    if (new Set(nums).size !== nums.length) return { ok: false, error: 'Values must be distinct.' };
    return { ok: true, args: [nums] };
  },

  /** Custom inputs have no author-provided answer, so the reference supplies it. */
  solveReference: (args) => reference(args[0]),
};

export default problem;
