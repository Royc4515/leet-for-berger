/**
 * Problem: Digit Square Loop
 *
 * Equivalent to LeetCode 202 (Happy Number); statement and tests are written for this project.
 * Replace n by the sum of the squares of its digits, again and again. The sequence either reaches
 * 1 (answer true) or falls into a cycle that never contains 1 (answer false). After one step every
 * value is at most 10 * 81 = 810, so the sequence lives in a small finite set and must repeat:
 * the task is cycle detection. Floyd's fast/slow pointers do it in O(1) extra space; a hash set of
 * seen values works too.
 *
 * Classic wrong answers: stopping once n has one digit and testing n == 1 (7 is happy:
 * 7, 49, 97, 130, 10, 1), treating every value that drops below 10 as the end, and an
 * iteration cap that is too small for a long happy chain.
 */

import { mulberry32 } from '../../engine/rng.js';

const MAX_N = 2147483647;

/**
 * Sum of the squares of the decimal digits of n.
 * @param {number} n non-negative integer
 * @returns {number}
 */
export function digitSquareSum(n) {
  let sum = 0;
  while (n > 0) {
    const d = n % 10;
    sum += d * d;
    n = Math.floor(n / 10);
  }
  return sum;
}

/**
 * Reference: Floyd's cycle detection on the digit-square sequence. The fast pointer moves two
 * steps per round, the slow one one step; they meet inside the cycle, and the walk reaches 1
 * exactly when that cycle is the fixed point 1 -> 1.
 * @param {number} n integer in [1, 2^31 - 1]
 * @returns {boolean} true when the sequence reaches 1
 */
export function reference(n) {
  let slow = n;
  let fast = digitSquareSum(n);
  while (fast !== 1 && slow !== fast) {
    slow = digitSquareSum(slow);
    fast = digitSquareSum(digitSquareSum(fast));
  }
  return fast === 1;
}

/**
 * A seeded value in [lo, MAX_N] whose answer is `want`; deterministic for a given seed.
 * @param {number} seed
 * @param {number} lo
 * @param {boolean} want
 * @returns {number}
 */
function seededWith(seed, lo, want) {
  const rnd = mulberry32(seed);
  for (;;) {
    const n = lo + Math.floor(rnd() * (MAX_N - lo + 1));
    if (reference(n) === want) return n;
  }
}

const visible = [
  { args: [19], expected: true, note: '1 + 81 = 82, 64 + 4 = 68, 36 + 64 = 100, 1 + 0 + 0 = 1.' },
  { args: [2], expected: false, note: '2, 4, 16, 37, 58, 89, 145, 42, 20, 4: the walk returns to 4 and never meets 1.' },
  { args: [1], expected: true, note: 'n is already 1.' },
  { args: [7], expected: true, note: '7, 49, 97, 130, 10, 1: a one-digit start can still reach 1.' },
  { args: [116], expected: false, note: '1 + 1 + 36 = 38, then 73, 58, and 58 is on the cycle through 4.' },
];

// Hidden tests: the largest allowed value (unhappy), 1999999999 (one 1 and nine 9s, the largest
// first step: 1 + 9 * 81 = 730), 10^9 (happy in one step), a cycle member (89), 3 and 4, a repdigit
// whose first step is 7 (1111111, happy only through 7), and three seeded values of 6 to 10 digits
// on both sides.
const hiddenArgs = [
  [MAX_N],
  [1999999999],
  [1000000000],
  [89],
  [3],
  [4],
  [1111111],
  [seededWith(202, 1000000000, true)],
  [seededWith(2020, 1000000000, false)],
  [seededWith(22, 100000, true)],
];

export const problem = {
  id: 'digit-square-loop',
  title: 'Digit Square Loop',
  difficulty: 'Easy',
  topics: ['arrays-strings'],
  patterns: ['Math', 'Cycle Detection', 'Fast and Slow Pointers', 'Hash Set'],
  timeLimitMs: 1000,
  argNames: ['n'],

  // Statement is trusted, author-written HTML. Never interpolate user input into it.
  statementHtml: `
    <p>You are given a positive integer <code>n</code>. Repeat this step: replace <code>n</code> by the
    sum of the squares of its decimal digits. For example <code>82</code> becomes
    <code>8 * 8 + 2 * 2 = 68</code>.</p>
    <p>Either the walk eventually reaches <code>1</code> (and then stays there), or it loops forever
    through values that never include <code>1</code>. Return <code>true</code> in the first case and
    <code>false</code> in the second.</p>
  `,
  constraints: [
    '1 <= n <= 2^31 - 1',
    'Target complexity: O(log n) time, O(1) extra space with fast and slow pointers',
  ],
  examples: visible.slice(0, 3).map((t) => ({
    input: `n = ${t.args[0]}`,
    output: JSON.stringify(t.expected),
    explanation: t.note,
  })),

  // Socratic hint ladder, consumed by the AI Mentor (scripted provider today).
  hints: [
    'How large can the next value be for a 10-digit number? What does that say about the values after the first step?',
    'If every value stays in a small finite range, what must eventually happen to the walk when it never reaches 1?',
    'How could you notice that you have seen a value before?',
    'Can you detect a repeat without storing the values, the way you would find a loop in a linked list?',
  ],

  // Walkthrough prose, shown after a solve (docs/PROBLEM_FORMAT.md).
  explanationHtml: `
    <h4>Idea</h4>
    <p>Treat the walk <code>n, next(n), next(next(n)), ...</code> as a linked list where each value points
    to the sum of its squared digits. Reaching 1 means the list ends in the loop from 1 back to 1; any
    other loop means the answer is false. So this is cycle detection: keep a hash set of seen values and
    stop on a repeat, or run fast and slow pointers (Floyd) and check whether they meet at 1.</p>
    <h4>Why it works</h4>
    <p>A number with d digits maps to at most <code>81 * d</code>, so after one step every value is at most
    810 and the walk stays in a finite set. A walk in a finite set must revisit a value, and from then on it
    repeats. The fast pointer gains one step per round, so it catches the slow one inside the loop.</p>
    <h4>Complexity</h4>
    <p>Each step costs O(number of digits). The first step reads the 10 digits of n; the rest work on values
    of at most 3 digits, and the loop is reached within a few dozen steps. Floyd uses O(1) extra space; the
    hash set holds at most a few hundred values.</p>
    <h4>Pitfall</h4>
    <p>Stopping as soon as n has one digit and testing <code>n == 1</code> answers false for 7, which reaches
    1 through 49, 97, 130 and 10. A fixed iteration cap is a guess, not a proof.</p>
  `,

  // Neutral signature: starter code and harnesses for all 8 languages are generated from it
  // (src/js/engine/codegen.js). Solutions live in ./solutions, one file per language.
  signature: {
    name: 'isHappy',
    params: [{ name: 'n', type: 'int' }],
    returns: 'bool',
  },

  /** Exactly 5 visible tests (detailed feedback). */
  visibleTests: visible.map(({ args, expected }) => ({ args, expected })),

  /** Exactly 10 hidden tests (pass/fail only). Expected values come from the reference. */
  hiddenTests: hiddenArgs.map((args) => ({ args, expected: reference(...args) })),

  /**
   * Custom input: one positive integer, for example 19.
   * @param {string} raw
   * @returns {{ ok: true, args: unknown[] } | { ok: false, error: string }}
   */
  parseCustomInput(raw) {
    const text = raw.trim();
    if (!/^\d+$/.test(text)) return { ok: false, error: 'Enter n as a positive whole number, for example 19.' };
    const n = Number(text);
    if (n < 1 || n > MAX_N) return { ok: false, error: 'n must be between 1 and 2147483647.' };
    return { ok: true, args: [n] };
  },

  /** Custom inputs have no author-provided answer, so the reference supplies it. */
  solveReference: (args) => reference(args[0]),
};

export default problem;
