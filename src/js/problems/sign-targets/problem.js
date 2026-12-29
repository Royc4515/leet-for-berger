/**
 * Problem: Sign Targets
 *
 * Put + or - in front of every number and count the sign choices whose expression equals the
 * target. If P is the sum of the numbers given +, then P - (total - P) = target, so
 * P = (total + target) / 2 and the question becomes: how many subsets sum to P? That is 0/1
 * knapsack counting, O(n * sum).
 *
 * The length is raised from LeetCode's 20 to 200, so trying all 2^n sign patterns no longer
 * finishes. A zero can take either sign, so every zero doubles the count: 200 zeros give 2^200
 * ways, far beyond 64 bits, hence the answer modulo 10^9 + 7. The total stays at most 1000, so
 * the table stays small.
 *
 * Classic wrong answers: forgetting the parity check (total + target odd means no way at all),
 * forgetting |target| > total, skipping zeros (each one doubles the count) and a negative index
 * for a negative target.
 */

import { mulberry32 } from '../../engine/rng.js';

const MOD = 1_000_000_007;
const MAX_N = 200;
const MAX_SUM = 1000;
const MAX_TARGET = 1000;

/**
 * Reference: count subsets of nums summing to (total + target) / 2, modulo 10^9 + 7.
 * @param {number[]} nums
 * @param {number} target
 * @returns {number}
 */
export function reference(nums, target) {
  let total = 0;
  for (const x of nums) total += x;
  if (Math.abs(target) > total || (total + target) % 2 !== 0) return 0;
  const want = (total + target) / 2;
  const ways = new Array(want + 1).fill(0);
  ways[0] = 1;
  for (const x of nums) {
    // Downward, so each number is used at most once; a zero doubles every entry.
    for (let s = want; s >= x; s--) ways[s] = (ways[s] + ways[s - x]) % MOD;
  }
  return ways[want];
}

/**
 * `n` numbers with exactly `zeros` zeros and the rest positive, summing to exactly `sum`,
 * shuffled. Every positive number is at least `step` and a multiple of it.
 */
function spread(seed, n, zeros, sum, step = 1) {
  const rnd = mulberry32(seed);
  const m = n - zeros;
  const vals = new Array(m).fill(step);
  for (let left = sum - m * step; left > 0; left -= step) vals[Math.floor(rnd() * m)] += step;
  const out = [...vals, ...new Array(zeros).fill(0)];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const visible = [
  { args: [[1, 1, 1, 1, 1], 3], expected: 5, note: 'Exactly one of the five 1s gets a minus sign, in 5 ways.' },
  { args: [[1], 1], expected: 1, note: '+1 is the only way.' },
  { args: [[0, 0, 1], 1], expected: 4, note: '+1 with any signs on the two zeros: +0 and -0 are different choices.' },
  { args: [[2, 3], 2], expected: 0, note: 'The total is 5, an odd number, so every expression is odd and none equals 2.' },
  { args: [spread(101, MAX_N, 150, 600), 100], expected: 98551474, note: '200 numbers, 150 of them zeros. The exact count has 58 digits, so it is reported modulo 10^9 + 7.' },
];

// Hidden tests: a lone zero (two ways), a lone number reaching a negative target, an odd gap,
// a target beyond the total, a small negative target, then five cases at n = 200: all zeros
// (2^200 ways), all ones (200 choose 100), many zeros with a total near the cap, multiples of
// 10 against target 4 (right parity, unreachable), and a total of 1000 against an odd target.
const hiddenArgs = [
  [[0], 0],
  [[1000], -1000],
  [[5], 3],
  [[1, 2, 3, 4, 5], 1000],
  [[3, 1, 4, 1, 5, 9, 2, 6], -7],
  [new Array(MAX_N).fill(0), 0],
  [new Array(MAX_N).fill(1), 0],
  [spread(103, MAX_N, 120, 998), -36],
  [spread(107, MAX_N, 140, 900, 10), 4],
  [spread(109, MAX_N, 30, MAX_SUM), 77],
];

export const problem = {
  id: 'sign-targets',
  title: 'Sign Targets',
  difficulty: 'Medium',
  topics: ['dp'],
  patterns: ['Dynamic Programming', '0/1 Knapsack', 'Counting'],
  timeLimitMs: 2000,
  argNames: ['nums', 'target'],

  // Statement is trusted, author-written HTML. Never interpolate user input into it.
  statementHtml: `
    <p>You are given an array of non-negative integers <code>nums</code> and an integer
    <code>target</code>. Put a sign, <code>+</code> or <code>-</code>, in front of every number and
    add them all up, in their order.</p>
    <p>Return the number of sign choices whose expression equals <code>target</code>. Every
    number gets its own sign, so for a zero, <code>+0</code> and <code>-0</code> count as two
    different choices.</p>
    <p>The count can be astronomically large, so return it <strong>modulo
    1,000,000,007</strong> (10<sup>9</sup> + 7).</p>
  `,
  constraints: [
    "1 <= nums.length <= 200 (raised from LeetCode's 20)",
    '0 <= nums[i] <= 1000',
    '0 <= sum(nums) <= 1000',
    '-1000 <= target <= 1000',
    'Return the count modulo 10^9 + 7 (zeros double it, so it can exceed 64 bits)',
    'Target complexity: O(n * sum(nums)) time, O(sum(nums)) space',
  ],
  examples: visible.slice(0, 3).map((t) => ({
    input: `nums = ${JSON.stringify(t.args[0])}, target = ${t.args[1]}`,
    output: String(t.expected),
    explanation: t.note,
  })),

  // Socratic hint ladder, consumed by the AI Mentor (scripted provider today).
  hints: [
    'How many sign patterns are there for 200 numbers? Could you try them all?',
    'Split the numbers into those with + and those with -. If P is the plus sum, what is the minus sum?',
    'From P - (total - P) = target, what must P be? When can no P work at all?',
    'Counting subsets with a given sum: how does each number update a table indexed by sum?',
    'What does a zero do to the count, and does your table handle it without a special case?',
  ],

  // Walkthrough prose, shown after a solve (docs/PROBLEM_FORMAT.md).
  explanationHtml: `
    <h4>Idea</h4>
    <p>Let <code>P</code> be the sum of the numbers that get a plus sign. The rest sum to
    <code>total - P</code>, so the expression is <code>2P - total</code>. It equals
    <code>target</code> exactly when <code>P = (total + target) / 2</code>. Count the subsets that
    sum to that <code>P</code> with a table <code>ways[s]</code>, adding numbers one at a time.</p>
    <h4>Why it works</h4>
    <p>Each sign choice is one subset (the plus numbers) and each subset is one sign choice, so the
    two counts are equal. Running <code>s</code> downward when adding a number uses it at most once.
    A zero adds <code>ways[s]</code> to itself, doubling every entry, which matches its two signs.</p>
    <h4>Complexity</h4>
    <p>O(n * sum) time and O(sum) space: at most 200 * 1000 additions. Trying every sign pattern is
    O(2^n), hopeless at n = 200.</p>
    <h4>Pitfall</h4>
    <p>Return 0 when <code>|target| &gt; total</code> or <code>total + target</code> is odd; without
    those checks <code>P</code> is negative or fractional. Do not skip zeros: each one doubles the
    count. Reduce modulo <code>10^9 + 7</code> after every addition, since 200 zeros alone give
    2^200 ways.</p>
  `,

  // Neutral signature: starter code and harnesses for all 8 languages are generated from it.
  signature: {
    name: 'findTargetSumWays',
    params: [
      { name: 'nums', type: 'int[]' },
      { name: 'target', type: 'int' },
    ],
    returns: 'int',
  },

  /** Exactly 5 visible tests (detailed feedback). */
  visibleTests: visible.map(({ args, expected }) => ({ args, expected })),

  /** Exactly 10 hidden tests (pass/fail only). Expected values come from the reference. */
  hiddenTests: hiddenArgs.map((args) => ({ args, expected: reference(...args) })),

  /**
   * Custom input: two lines, nums as a JSON array, then target.
   * @param {string} raw
   * @returns {{ ok: true, args: unknown[] } | { ok: false, error: string }}
   */
  parseCustomInput(raw) {
    const lines = raw.trim().split('\n').map((l) => l.trim()).filter(Boolean);
    if (lines.length !== 2) return { ok: false, error: 'Enter two lines: nums as a JSON array, then target.' };
    let nums;
    let target;
    try {
      nums = JSON.parse(lines[0]);
      target = JSON.parse(lines[1]);
    } catch {
      return { ok: false, error: 'Both lines must be valid JSON.' };
    }
    if (!Array.isArray(nums) || nums.length < 1 || nums.length > MAX_N) return { ok: false, error: 'nums must have 1 to 200 elements.' };
    if (!nums.every((x) => Number.isInteger(x) && x >= 0 && x <= MAX_SUM)) return { ok: false, error: 'Each number must be an integer from 0 to 1000.' };
    if (nums.reduce((a, b) => a + b, 0) > MAX_SUM) return { ok: false, error: 'The numbers must sum to at most 1000.' };
    if (!Number.isInteger(target) || Math.abs(target) > MAX_TARGET) return { ok: false, error: 'target must be an integer from -1000 to 1000.' };
    return { ok: true, args: [nums, target] };
  },

  /** Custom inputs have no author-provided answer, so the reference supplies it. */
  solveReference: (args) => reference(args[0], args[1]),

  // Growth estimate after Accepted (docs/adr/0004-complexity-feedback.md). The target is
  // n * sum, and the sum is capped at 1000, so n grows past 200 with the sum held near 1000:
  // n - 400 zeros and 400 small positive numbers, target 0 (the total is even), so the table
  // has about 500 entries and every number, zeros included, sweeps all of it.
  growth: {
    target: 'n',
    n: 'nums.length',
    sizes: [4000, 8000, 16000, 32000, 64000],
    input: (n, seed) => [spread(seed, n, n - 400, MAX_SUM), 0],
  },
};

export default problem;
