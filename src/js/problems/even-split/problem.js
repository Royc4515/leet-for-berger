/**
 * Problem: Even Split
 *
 * Decide whether an array of positive integers can be split into two groups with equal sums.
 * That is subset sum with target total / 2: a 0/1 knapsack over reachable sums, kept in one
 * boolean array scanned from high to low so each number is used at most once.
 *
 * Classic wrong answers: trying every subset (2^n, hopeless at n = 200), greedily dropping the
 * largest number into the lighter group, assuming an even total is always splittable, and running
 * the 1D table upward, which reuses the same number several times.
 */

import { mulberry32 } from '../../engine/rng.js';

const MAX_N = 200;
const MAX_V = 100;

/**
 * Reference: reach[s] says some subset of the numbers seen so far sums to s.
 * @param {number[]} nums
 * @returns {boolean}
 */
export function reference(nums) {
  const total = nums.reduce((a, b) => a + b, 0);
  if (total % 2 !== 0) return false;
  const half = total / 2;
  const reach = new Uint8Array(half + 1);
  reach[0] = 1;
  for (const x of nums) {
    for (let s = half; s >= x; s--) if (reach[s - x]) reach[s] = 1;
  }
  return reach[half] === 1;
}

/** `n` random values in [lo, hi]. */
function randomNums(seed, n, lo, hi) {
  const rnd = mulberry32(seed);
  return Array.from({ length: n }, () => lo + Math.floor(rnd() * (hi - lo + 1)));
}

/** Nudges the last value by one, inside [lo, hi], so the total has the given parity. */
function withParity(nums, parity, lo, hi) {
  const total = nums.reduce((a, b) => a + b, 0);
  if (total % 2 !== parity) {
    const last = nums.length - 1;
    nums[last] += nums[last] < hi ? 1 : -1;
    if (nums[last] < lo) throw new Error('withParity: range too narrow');
  }
  return nums;
}

/**
 * n - 1 random multiples of 4, then one value that is 2 mod 4. The total is even but half of it
 * is odd, while every subset sum is even, so no split exists and no solution can stop early.
 */
function evenButStuck(seed, n) {
  const rnd = mulberry32(seed);
  const nums = Array.from({ length: n - 1 }, () => 4 * (1 + Math.floor(rnd() * 25)));
  nums.push(98);
  return nums;
}

const visible = [
  { args: [[1, 5, 11, 5]], expected: true, note: '[1, 5, 5] and [11] both sum to 11.' },
  { args: [[1, 2, 3, 5]], expected: false, note: 'The total is 11, which is odd, so two equal halves are impossible.' },
  { args: [[1]], expected: false, note: 'One number cannot be shared between two groups.' },
  { args: [[2, 2, 3, 5]], expected: false, note: 'The total 12 is even, but no group sums to 6.' },
  { args: [[3, 3, 3, 4, 5]], expected: true, note: '[4, 5] and [3, 3, 3] both sum to 9.' },
];

// Hidden tests: the smallest yes, a number bigger than half the total, the greedy trap (largest
// first into the lighter group fails), a medium random case, then six cases at n = 200 where
// 2^200 subsets are out of reach: all 100s, all 100s but one 2 (even total, half 9951 unreachable),
// the mod 4 trap (even total, odd half, every subset even), random values with an even total,
// random values with an odd total, and large values 90 to 100 that push the half sum near 10^4.
const hiddenArgs = [
  [[1, 1]],
  [[1, 2, 5]],
  [[3, 3, 2, 2, 2]],
  [withParity(randomNums(4161, 30, 1, MAX_V), 0, 1, MAX_V)],
  [Array(MAX_N).fill(MAX_V)],
  [[...Array(MAX_N - 1).fill(MAX_V), 2]],
  [evenButStuck(4163, MAX_N)],
  [withParity(randomNums(4167, MAX_N, 1, MAX_V), 0, 1, MAX_V)],
  [withParity(randomNums(4169, MAX_N, 1, MAX_V), 1, 1, MAX_V)],
  [withParity(randomNums(4171, MAX_N, 90, MAX_V), 0, 90, MAX_V)],
];

export const problem = {
  id: 'even-split',
  title: 'Even Split',
  difficulty: 'Medium',
  topics: ['dp'],
  patterns: ['Dynamic Programming', '0/1 Knapsack', 'Subset Sum'],
  timeLimitMs: 3000,
  argNames: ['nums'],

  // Statement is trusted, author-written HTML. Never interpolate user input into it.
  statementHtml: `
    <p>You are given an array <code>nums</code> of positive integers. Decide whether its elements can
    be divided into <strong>two groups with equal sums</strong>.</p>
    <p>Every element goes into exactly one of the two groups. Return <code>true</code> if such a split
    exists and <code>false</code> otherwise.</p>
  `,
  constraints: [
    '1 <= nums.length <= 200',
    '1 <= nums[i] <= 100',
    'Target complexity: O(n * sum) time, O(sum) space, where sum is the total of nums (at most 2 * 10^4)',
  ],
  examples: visible.slice(0, 4).map((t) => ({
    input: `nums = ${JSON.stringify(t.args[0])}`,
    output: String(t.expected),
    explanation: t.note,
  })),

  // Socratic hint ladder, consumed by the AI Mentor (scripted provider today).
  hints: [
    'If a split exists, what must each group sum to? What does that tell you when the total is odd?',
    'Once you know the target, do you still need to think about the second group at all?',
    'Which sums can you reach using only the first k numbers, and how does number k + 1 change that set?',
    'The target is at most 10^4. Could one boolean per possible sum replace listing the subsets?',
    'If you update that array in place, in which direction must you scan so each number is used only once?',
  ],

  // Walkthrough prose, shown after a solve (docs/PROBLEM_FORMAT.md).
  explanationHtml: `
    <h4>Idea</h4>
    <p>Two equal groups each hold half the total, so an odd total answers <code>false</code> at once.
    Otherwise ask a smaller question: does some subset sum to <code>half = total / 2</code>? Keep a
    boolean array <code>reach</code> where <code>reach[s]</code> says some subset of the numbers seen so
    far sums to <code>s</code>. Start with <code>reach[0] = true</code>; for each number
    <code>x</code>, set <code>reach[s] = true</code> whenever <code>reach[s - x]</code> is true, for
    <code>s</code> from <code>half</code> down to <code>x</code>.</p>
    <h4>Why it works</h4>
    <p>A sum is reachable with the first <code>k + 1</code> numbers exactly when it was reachable
    without number <code>k + 1</code>, or <code>s - x</code> was. If one group sums to
    <code>half</code>, the leftover elements sum to <code>half</code> too, so finding one group is
    enough.</p>
    <h4>Complexity</h4>
    <p>O(n * half) time and O(half) space: at most 200 * 10^4 = 2 * 10^6 steps. Trying all 2^n subsets
    is hopeless at n = 200.</p>
    <h4>Pitfall</h4>
    <p>Scan <code>s</code> downward. Going upward lets <code>reach[s - x]</code> already include
    <code>x</code>, so one number is counted several times and <code>[1, 2, 5]</code> wrongly reaches 4
    as 2 + 2. An even total is not enough either: <code>[2, 2, 3, 5]</code> sums to 12 but no group
    makes 6. Greedy placement of the largest number into the lighter group also fails.</p>
  `,

  // Neutral signature: starter code and harnesses for all 8 languages are generated from it.
  signature: {
    name: 'canPartition',
    params: [{ name: 'nums', type: 'int[]' }],
    returns: 'bool',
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
      return { ok: false, error: 'Enter nums as a JSON array, for example [1,5,11,5].' };
    }
    if (!Array.isArray(nums) || nums.length < 1 || nums.length > MAX_N) return { ok: false, error: 'nums must have 1 to 200 elements.' };
    if (!nums.every((v) => Number.isInteger(v) && v >= 1 && v <= MAX_V)) return { ok: false, error: 'Values must be integers from 1 to 100.' };
    return { ok: true, args: [nums] };
  },

  /** Custom inputs have no author-provided answer, so the reference supplies it. */
  solveReference: (args) => reference(args[0]),

  // Growth estimate after Accepted (docs/adr/0004-complexity-feedback.md). The work is
  // n * half and, with values capped at 100, half grows with n, so the time is quadratic in
  // nums.length. The mod 4 trap answers false with an even total, so nothing can stop early,
  // and every value stays inside 1..100 while only the length exceeds the limit.
  growth: {
    target: 'n^2',
    n: 'nums.length',
    sizes: [125, 250, 500, 1000, 2000],
    input: (n, seed) => [evenButStuck(seed, n)],
  },
};

export default problem;
