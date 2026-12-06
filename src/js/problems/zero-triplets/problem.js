/**
 * Problem: Zero Triplets
 *
 * Every distinct triple of values that sums to zero. Sorting turns it into "fix one value, then
 * solve a two-sum on the sorted rest with two pointers", O(n^2) instead of O(n^3), and sorting
 * is also what makes skipping duplicates a matter of comparing neighbours.
 *
 * Output order is fixed so judging is exact: each triplet ascending, triplets in lexicographic
 * order. The sorted two-pointer scan produces exactly that order.
 */

import { mulberry32 } from '../../engine/rng.js';

/**
 * Reference: sort, fix the smallest value, close in from both ends; skip repeated values.
 * @param {number[]} nums
 * @returns {number[][]}
 */
export function reference(nums) {
  const a = [...nums].sort((x, y) => x - y);
  const out = [];
  for (let i = 0; i < a.length - 2; i++) {
    if (a[i] > 0) break;
    if (i > 0 && a[i] === a[i - 1]) continue;
    let lo = i + 1;
    let hi = a.length - 1;
    while (lo < hi) {
      const sum = a[i] + a[lo] + a[hi];
      if (sum < 0) lo++;
      else if (sum > 0) hi--;
      else {
        out.push([a[i], a[lo], a[hi]]);
        while (lo < hi && a[lo] === a[lo + 1]) lo++;
        while (lo < hi && a[hi] === a[hi - 1]) hi--;
        lo++;
        hi--;
      }
    }
  }
  return out;
}

const MAX_N = 3000;
const MAX_V = 100000;

/** Seeded values in [-range, range]. */
function randomValues(seed, n, range) {
  const rnd = mulberry32(seed);
  return Array.from({ length: n }, () => Math.floor(rnd() * (2 * range + 1)) - range);
}

/** Odd values in [-MAX_V, MAX_V]: three odd numbers never sum to 0. */
function oddValues(seed, n) {
  const rnd = mulberry32(seed);
  return Array.from({ length: n }, () => 2 * Math.floor(rnd() * MAX_V) - MAX_V + 1);
}

const visible = [
  { args: [[-1, 0, 1, 2, -1, -4]], expected: [[-1, -1, 2], [-1, 0, 1]], note: 'Each triplet is ascending; triplets are in lexicographic order.' },
  { args: [[0, 1, 1]], expected: [], note: 'No triple sums to zero.' },
  { args: [[0, 0, 0]], expected: [[0, 0, 0]], note: 'Three zeros.' },
  { args: [[0, 0, 0, 0]], expected: [[0, 0, 0]], note: 'Values used at different positions still form one distinct triplet.' },
  { args: [[2, -2, 1, 0, 1]], expected: [[-2, 0, 2], [-2, 1, 1]], note: 'A value may appear twice in a triplet if it appears twice in the input.' },
];

// Hidden tests: no answer, many duplicates (the classic "same triplet twice" bug), extreme
// values, and two random inputs of 3000 values where trying every triple times out.
const hiddenArgs = [
  [[1, 2, -2, -1]],
  [[-4, -2, -2, -2, 0, 1, 2, 2, 2, 3, 3, 4, 4, 6, 6]],
  [[3, 0, -2, -1, 1, 2]],
  [[-MAX_V, MAX_V / 2, MAX_V / 2, 0, MAX_V, -MAX_V / 2]],
  [[1, 1, -2, -2, 4, 1]],
  [randomValues(7, 300, 30)],
  [new Array(MAX_N).fill(0)],
  [randomValues(11, MAX_N, MAX_V)],
  [randomValues(13, MAX_N, 50)],
  [randomValues(17, MAX_N, MAX_V)],
];

export const problem = {
  id: 'zero-triplets',
  title: 'Zero Triplets',
  difficulty: 'Medium',
  topics: ['arrays-strings'],
  patterns: ['Two Pointers', 'Sorting'],
  timeLimitMs: 3000,
  argNames: ['nums'],

  // Statement is trusted, author-written HTML. Never interpolate user input into it.
  statementHtml: `
    <p>Given an integer array <code>nums</code>, find every triplet of values
    <code>[a, b, c]</code> taken from three <em>different positions</em> such that
    <code>a + b + c == 0</code>.</p>
    <p>Report each distinct triplet of values once, even if several choices of positions produce
    it. Write every triplet in ascending order (<code>a &lt;= b &lt;= c</code>) and return the
    list sorted lexicographically: by first value, then second, then third. Return an empty list
    when there is none.</p>
  `,
  constraints: [
    '3 <= nums.length <= 3000',
    '-10^5 <= nums[i] <= 10^5',
    'Triplets ascending; the list in lexicographic order; no duplicates',
    'Target complexity: O(n^2) time (O(n^3) times out)',
  ],
  examples: visible.slice(0, 3).map((t) => ({
    input: `nums = ${JSON.stringify(t.args[0])}`,
    output: JSON.stringify(t.expected),
    explanation: t.note,
  })),

  // Socratic hint ladder, consumed by the AI Mentor (scripted provider today).
  hints: [
    'If you fix the first value, what problem is left for the other two?',
    'How would you solve that two-value problem on a sorted array without a hash map?',
    'After sorting, where do equal values sit, and how does that help you avoid reporting a triplet twice?',
    'Once the fixed value is positive, can any later triplet still sum to zero?',
  ],

  // Walkthrough prose, shown after a solve (docs/PROBLEM_FORMAT.md).
  explanationHtml: `
    <h4>Idea</h4>
    <p>Sort the array. Fix the smallest value <code>a[i]</code>, then look for pairs after it that sum
    to <code>-a[i]</code> with two pointers <code>lo</code> and <code>hi</code> closing in from both
    ends. Skip equal neighbours so each distinct triplet is reported once.</p>
    <h4>Why it works</h4>
    <p>In a sorted range, a sum that is too small can only grow by moving <code>lo</code> right, and one
    that is too large can only shrink by moving <code>hi</code> left, so no valid pair is skipped. The
    fixed value and the pair come out in ascending order and <code>i</code> increases, so the triplets
    appear already sorted lexicographically. Once <code>a[i] &gt; 0</code>, all three values are
    positive and the loop stops.</p>
    <h4>Complexity</h4>
    <p>O(n^2) time: n fixed values, each with a linear two-pointer scan; the O(n log n) sort is smaller.
    O(n) space for the sorted copy, plus the output. Trying every triple is O(n^3), about 4.5 * 10^9 at
    n = 3000.</p>
    <h4>Pitfall</h4>
    <p>Duplicates. Skipping repeats of the fixed value but not of <code>lo</code> and <code>hi</code>
    after a match (or the reverse) prints the same triplet several times, for example on an array of
    zeros. In JavaScript, <code>sort()</code> without a comparator orders numbers as strings.</p>
    <h4>Brute force first</h4>
    <p>Try every triple <code>i &lt; j &lt; k</code>, keep those that sum to zero, sort each and drop
    repeats with a set. It is correct but O(n^3): at n = 3000 that is about 4.5 * 10^9 triples, far past
    the time limit. A hash set for the third value brings it to O(n^2) but makes duplicate handling
    messier than the sorted scan.</p>
    <h4>Trace</h4>
    <p>On <code>nums = [2,-2,1,0,1]</code>, sorted to <code>[-2,0,1,1,2]</code>:</p>
    <table class="trace" data-case="5">
      <thead><tr><th>a[i]</th><th>lo, hi</th><th>a[lo] + a[hi]</th><th>sum</th><th>step</th></tr></thead>
      <tbody>
        <tr><td>-2</td><td>1, 4</td><td>0 + 2</td><td>0</td><td>record [-2,0,2]; lo = 2, hi = 3</td></tr>
        <tr><td>-2</td><td>2, 3</td><td>1 + 1</td><td>0</td><td>record [-2,1,1]; pointers cross</td></tr>
        <tr><td>0</td><td>2, 4</td><td>1 + 2</td><td>3</td><td>too big: hi--</td></tr>
        <tr><td>0</td><td>2, 3</td><td>1 + 1</td><td>2</td><td>too big: hi--, pointers meet</td></tr>
        <tr><td>1</td><td></td><td></td><td></td><td>a[i] &gt; 0: stop</td></tr>
      </tbody>
    </table>
    <p>Result: <code>[[-2,0,2],[-2,1,1]]</code>.</p>
    <h4>Follow-ups</h4>
    <ul>
      <li>Closest sum to a target instead of zero: same scan, track the best absolute difference, O(n^2).</li>
      <li>Four values: fix two, two pointers on the rest, O(n^3); in general k values cost O(n^(k-1)).</li>
      <li>Count triplets with sum below a target: when <code>a[i] + a[lo] + a[hi]</code> is small enough, all <code>hi - lo</code> pairs count at once.</li>
    </ul>
    <h4>What interviewers look for</h4>
    <p>Reducing the problem to a sorted two-sum per fixed value, and a clean duplicate rule stated before
    coding. Strong answers test an array of zeros and mention the early stop once <code>a[i] &gt; 0</code>.</p>
  `,

  // Neutral signature: starter code and harnesses for all 8 languages are generated from it.
  signature: {
    name: 'threeSum',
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
      return { ok: false, error: 'Enter nums as a JSON array, for example [-1,0,1,2].' };
    }
    if (!Array.isArray(nums) || nums.length < 3 || nums.length > MAX_N) return { ok: false, error: 'nums must have 3 to 3000 elements.' };
    if (!nums.every((v) => Number.isInteger(v) && Math.abs(v) <= MAX_V)) return { ok: false, error: 'Values must be integers within +-10^5.' };
    return { ok: true, args: [nums] };
  },

  /** Custom inputs have no author-provided answer, so the reference supplies it. */
  solveReference: (args) => reference(args[0]),

  // Growth estimate after Accepted (docs/adr/0004-complexity-feedback.md). Only odd values, so no
  // triplet sums to 0: the two pointers sweep every pair without finding anything, and the output
  // stays empty instead of growing like n^3 and drowning the search time. It starts at 250 so a
  // cubic solution still gets 3 sizes; it goes to 16000 (about 0.5 s) because n = 1000 read 3x
  // slow in a loaded CI process (JIT), and the slope is judged on the top 4 sizes.
  growth: {
    target: 'n^2',
    n: 'nums.length',
    sizes: [250, 500, 1000, 2000, 4000, 8000, 16000],
    input: (n, seed) => [oddValues(seed, n)],
  },
};

export default problem;
