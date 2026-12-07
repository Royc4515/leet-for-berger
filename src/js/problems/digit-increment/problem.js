/**
 * Problem: Digit Increment
 *
 * Equivalent to LeetCode 66 with a larger length limit; statement and tests are written for this
 * project. A non-negative number is stored as an array of decimal digits, most significant
 * first; add one and return the new digit array. Schoolbook addition from the right: trailing
 * 9s turn into 0s and the carry stops at the first digit below 9. Only when every digit is 9
 * does the answer grow by one digit, a 1 followed by zeros.
 *
 * The length limit is 10^5 (100 on LeetCode) so a solution that turns the digits into a
 * built-in integer overflows (or, in Python, hits the 4300-digit string conversion limit).
 * Classic wrong answers: adding one to the last digit without carrying (a "digit" of 10),
 * and forgetting the extra leading 1 when every digit is 9.
 */

import { mulberry32 } from '../../engine/rng.js';

const MAX_N = 100000;

/**
 * Reference: carry from the least significant digit until a digit below 9 absorbs it.
 * @param {number[]} digits big-endian decimal digits, no leading zeros
 * @returns {number[]} the digits of the number plus one
 */
export function reference(digits) {
  const out = digits.slice();
  for (let i = out.length - 1; i >= 0; i--) {
    if (out[i] < 9) {
      out[i] += 1;
      return out;
    }
    out[i] = 0;
  }
  // don't touch / reaching here means every digit was 9: the number was 10^n - 1, so the answer is 10^n.
  out.unshift(1);
  return out;
}

/** n seeded digits with a non-zero leading digit (a valid number for n > 1). */
function randomDigits(seed, n) {
  const rnd = mulberry32(seed);
  return Array.from({ length: n }, (_, i) => (i === 0 ? 1 + Math.floor(rnd() * 9) : Math.floor(rnd() * 10)));
}

/** n digits, all 9 except an 8 at position at: the carry runs from the end back to that 8. */
function ninesWithEight(n, at) {
  const d = Array(n).fill(9);
  d[at] = 8;
  return d;
}

const visible = [
  { args: [[1, 2, 3]], expected: [1, 2, 4], note: 'The number is 123, and 123 + 1 = 124.' },
  { args: [[1, 9, 9]], expected: [2, 0, 0], note: '199 + 1 = 200: both trailing 9s become 0 and the carry lands on the 1.' },
  { args: [[9]], expected: [1, 0], note: '9 + 1 = 10, one digit longer than the input.' },
  { args: [[4, 3, 2, 1]], expected: [4, 3, 2, 2], note: 'No carry: only the last digit changes.' },
  { args: [[9, 9, 9]], expected: [1, 0, 0, 0], note: 'Every digit is 9, so the answer gains a leading 1.' },
];

// Hidden tests: zero, a 9 in front of a non-9 (the carry must stop at the 0), a short random number,
// and seven numbers at or near the maximum 10^5 digits: all 9s (twice, so the carry runs the whole
// length and the answer grows), all 9s behind a leading 8, an 8 in the middle, random digits, and a
// 1 followed by zeros. None of them fits a 64-bit integer.
const hiddenArgs = [
  [[0]],
  [[9, 0, 9, 9]],
  [randomDigits(7, 20)],
  [randomDigits(11, 300).map((v, i, a) => (i >= a.length - 40 ? 9 : v))],
  [Array(MAX_N).fill(9)],
  [Array(MAX_N - 1).fill(9)],
  [ninesWithEight(MAX_N, 0)],
  [ninesWithEight(MAX_N, MAX_N / 2)],
  [randomDigits(13, MAX_N)],
  [Array.from({ length: MAX_N }, (_, i) => (i === 0 ? 1 : 0))],
];

export const problem = {
  id: 'digit-increment',
  title: 'Digit Increment',
  difficulty: 'Easy',
  topics: ['arrays-strings'],
  patterns: ['Array', 'Math', 'Carry'],
  timeLimitMs: 2000,
  argNames: ['digits'],

  // Statement is trusted, author-written HTML. Never interpolate user input into it.
  statementHtml: `
    <p>A non-negative integer is stored as an array <code>digits</code> of its decimal digits, most
    significant digit first. The array has no leading zeros, except for the number 0 itself, which
    is <code>[0]</code>.</p>
    <p>Add one to the number and return its digits in the same form. You may build a new array or
    change <code>digits</code> and return it.</p>
    <p>The number can have up to 10^5 digits, far beyond any built-in integer type.</p>
  `,
  constraints: [
    "1 <= digits.length <= 10^5 (raised from LeetCode's 100)",
    '0 <= digits[i] <= 9',
    'digits has no leading zeros, except the number 0 itself ([0])',
    'Target complexity: O(n) time',
  ],
  examples: visible.slice(0, 3).map((t) => ({
    input: `digits = ${JSON.stringify(t.args[0])}`,
    output: JSON.stringify(t.expected),
    explanation: t.note,
  })),

  // Socratic hint ladder, consumed by the AI Mentor (scripted provider today).
  hints: [
    'How did you add 1 to a number on paper? Which digit did you start with?',
    'When does adding 1 to a digit change the digit to its left?',
    'Once a digit absorbs the carry without overflowing, do any digits to its left change?',
    'Which numbers make the answer longer than the input, and what do their answers look like?',
    'Could you convert the array to an integer type? How many digits fit in 64 bits?',
  ],

  // Walkthrough prose, shown after a solve (docs/PROBLEM_FORMAT.md).
  explanationHtml: `
    <h4>Idea</h4>
    <p>Add the way you would on paper. Walk from the last digit to the first. A 9 plus the carry
    becomes 0 and passes the carry on; any other digit just goes up by one and the work is done.
    If the walk falls off the front, every digit was 9, so the answer is a 1 followed by zeros,
    one digit longer.</p>
    <h4>Why it works</h4>
    <p>Adding 1 only changes the run of trailing 9s and the digit just before it. Everything to the
    left of the first digit below 9 is untouched, so stopping there is safe. The only number whose
    length grows is <code>99...9</code>, which is <code>10^n - 1</code>, and its successor is
    <code>10^n</code>.</p>
    <h4>Complexity</h4>
    <p>O(n) time in the worst case (all 9s) and O(1) extra space besides the output.</p>
    <h4>Pitfall</h4>
    <p>Turning the digits into one integer, adding 1 and splitting it again overflows at 10^5
    digits: a 64-bit integer holds 19. Adding 1 to the last digit without carrying leaves a digit
    of 10, and forgetting the extra leading 1 turns <code>[9, 9]</code> into <code>[0, 0]</code>.</p>
  `,

  // Neutral signature: starter code and harnesses for all 8 languages are generated from it
  // (src/js/engine/codegen.js). Solutions live in ./solutions, one file per language.
  signature: {
    name: 'digitIncrement',
    params: [{ name: 'digits', type: 'int[]' }],
    returns: 'int[]',
  },

  /** Exactly 5 visible tests (detailed feedback). */
  visibleTests: visible.map(({ args, expected }) => ({ args, expected })),

  /** Exactly 10 hidden tests (pass/fail only). Expected values come from the reference. */
  hiddenTests: hiddenArgs.map((args) => ({ args, expected: reference(...args) })),

  /**
   * Custom input: digits as a JSON array, for example [1,2,9].
   * @param {string} raw
   * @returns {{ ok: true, args: unknown[] } | { ok: false, error: string }}
   */
  parseCustomInput(raw) {
    let digits;
    try {
      digits = JSON.parse(raw.trim());
    } catch {
      return { ok: false, error: 'Enter digits as a JSON array, for example [1,2,9].' };
    }
    if (!Array.isArray(digits) || digits.length < 1 || digits.length > MAX_N) return { ok: false, error: 'digits must have 1 to 10^5 values.' };
    if (!digits.every((v) => Number.isInteger(v) && v >= 0 && v <= 9)) return { ok: false, error: 'Each digit must be an integer from 0 to 9.' };
    if (digits.length > 1 && digits[0] === 0) return { ok: false, error: 'No leading zeros: only the number 0 starts with 0, as [0].' };
    return { ok: true, args: [digits] };
  },

  /** Custom inputs have no author-provided answer, so the reference supplies it. */
  solveReference: (args) => reference(args[0]),

  // Growth estimate after Accepted (docs/adr/0004-complexity-feedback.md). All 9s is the worst
  // case: the carry runs the whole length and the answer grows by one digit, so no solution can
  // stop early. Lengths pass the 10^5 limit so a linear pass takes measurable time.
  growth: {
    target: 'n',
    n: 'digits.length',
    sizes: [32000, 64000, 128000, 256000, 512000, 1024000, 2048000, 4096000],
    input: (n) => [Array(n).fill(9)],
  },
};

export default problem;
