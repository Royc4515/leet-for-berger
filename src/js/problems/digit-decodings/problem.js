/**
 * Problem: Digit Decodings
 *
 * Count the ways to split a digit string into codes 1 to 26 (A to Z). The last code is one digit
 * or two, so ways(i) = ways(i - 1) when digit i is not 0, plus ways(i - 2) when the last two digits
 * read 10 to 26. LeetCode stops at 100 characters so the answer fits in an int; here the string
 * goes up to 10^5 and the count is returned modulo 1_000_000_007. That rules out plain recursion
 * (exponential on a run of 1s), and the sum must be reduced before it overflows.
 */

import { mulberry32 } from '../../engine/rng.js';
import { charString } from '../../engine/growth-inputs.js';

const MOD = 1000000007;
const MAX_LEN = 100000;

/**
 * Reference: roll the two previous counts forward, reducing every step.
 * @param {string} s
 * @returns {number} number of decodings modulo 1_000_000_007
 */
export function reference(s) {
  let before = 0; // ways(i - 2); unused until i = 2
  let last = 1; // ways(i - 1), starting from ways(0) = 1 for the empty prefix
  for (let i = 1; i <= s.length; i++) {
    let cur = s[i - 1] !== '0' ? last : 0;
    if (i > 1 && (s[i - 2] === '1' || (s[i - 2] === '2' && s[i - 1] <= '6'))) cur += before;
    before = last;
    last = cur % MOD;
  }
  return last;
}

/**
 * Seeded digit string of `n` characters with no 0: every prefix decodes.
 * @param {number} n
 * @param {number} seed
 * @returns {string}
 */
function zeroFree(n, seed) {
  return charString(n, mulberry32(seed), { alphabet: '123456789' });
}

/**
 * Seeded digit string of `n` characters (n even) with zeros, each one right after a 1 or a 2, so
 * the string still decodes: blocks of two from 11..26 or 10 / 20.
 * @param {number} n
 * @param {number} seed
 * @returns {string}
 */
function withZeros(n, seed) {
  const rnd = mulberry32(seed);
  const blocks = ['10', '20', '11', '12', '21', '26', '1', '2', '7', '9'];
  const out = [];
  let len = 0;
  while (len < n) {
    let b = blocks[Math.floor(rnd() * blocks.length)];
    if (len + b.length > n) b = '1';
    out.push(b);
    len += b.length;
  }
  return out.join('');
}

const fifty = '1'.repeat(50);

const visible = [
  { args: ['12'], expected: 2, note: '"AB" (1 2) or "L" (12).' },
  { args: ['226'], expected: 3, note: '"BZ" (2 26), "VF" (22 6) or "BBF" (2 2 6).' },
  { args: ['11106'], expected: 2, note: 'The 0 must join the 1 before it as 10, leaving "AAJF" (1 1 10 6) or "KJF" (11 10 6).' },
  { args: ['1'], expected: 1, note: 'A single code.' },
  { args: [fifty], expected: reference(fifty), note: 'Fifty 1s decode in 20365011074 ways, which is 365010934 after reducing modulo 1000000007.' },
];

// Hidden tests: zeros that cannot be read alone ("06", "100", "30"), zeros that can ("10",
// "2101"), a pair just past 26 ("27"), then three max-length strings where only a linear loop with
// a reduction at every step works, and one max-length string spoiled by its last code.
const hiddenArgs = [
  ['06'],
  ['10'],
  ['100'],
  ['2101'],
  ['27'],
  ['30'],
  ['1'.repeat(MAX_LEN)],
  [zeroFree(MAX_LEN, 9101)],
  [withZeros(MAX_LEN, 9102)],
  [withZeros(MAX_LEN - 2, 9103) + '30'],
];

export const problem = {
  id: 'digit-decodings',
  title: 'Digit Decodings',
  difficulty: 'Medium',
  topics: ['dp'],
  patterns: ['Dynamic Programming', 'String', 'Modular Arithmetic'],
  timeLimitMs: 2000,
  argNames: ['s'],

  // Statement is trusted, author-written HTML. Never interpolate user input into it.
  statementHtml: `
    <p>A message of capital letters was encoded by replacing each letter with its position in the
    alphabet: <code>A</code> becomes <code>1</code>, <code>B</code> becomes <code>2</code>, and so on
    up to <code>Z</code>, which becomes <code>26</code>. The numbers were then written next to each
    other with no separators.</p>
    <p>Given the digit string <code>s</code>, return the number of different letter messages it
    could have come from. Every code must be a number from <code>1</code> to <code>26</code> written
    without a leading zero, so <code>"06"</code> is not a code and a lone <code>"0"</code> never
    decodes. If <code>s</code> cannot be decoded at all, return <code>0</code>.</p>
    <p>The count grows very fast, so return it <strong>modulo</strong> <code>1000000007</code>.</p>
  `,
  constraints: [
    '1 <= s.length <= 10^5 (raised from LeetCode\'s 100)',
    's contains only digits and may start with 0',
    'Return the count modulo 10^9 + 7',
    'Target complexity: O(n) time, O(1) extra space',
  ],
  examples: visible.slice(0, 3).map((t) => ({
    input: `s = ${JSON.stringify(t.args[0])}`,
    output: String(t.expected),
    explanation: t.note,
  })),

  // Socratic hint ladder, consumed by the AI Mentor (scripted provider today).
  hints: [
    'Look at the last code of a decoding. How many digits can it use, and what is left before it?',
    'When can the last digit stand alone, and when can the last two digits form one code?',
    'So how does the count for a prefix relate to the counts for the two shorter prefixes?',
    'Plain recursion re-solves the same suffixes many times. How many distinct prefixes are there, and how many counts do you really need to keep?',
    'Two counts below 10^9 + 7 can add up to about 2 * 10^9. Does that fit in a 32-bit int, and when should you reduce?',
  ],

  // Walkthrough prose, shown after a solve (docs/PROBLEM_FORMAT.md).
  explanationHtml: `
    <h4>Idea</h4>
    <p>Let <code>ways(i)</code> count the decodings of the first <code>i</code> digits, with
    <code>ways(0) = 1</code>. The last code is one digit or two: add <code>ways(i - 1)</code> when
    digit <code>i</code> is not <code>0</code>, and add <code>ways(i - 2)</code> when the last two
    digits read <code>10</code> to <code>26</code>. Keep only the two previous counts and reduce
    modulo <code>1000000007</code> at every step.</p>
    <h4>Why it works</h4>
    <p>Every decoding ends with exactly one code, of length one or two, and removing it leaves a
    decoding of a shorter prefix. The two groups never overlap, so their counts add, and a code that
    is not valid contributes nothing. A zero that follows neither 1 nor 2 makes the count 0, and it
    stays 0 from there on.</p>
    <h4>Complexity</h4>
    <p>O(n) time and O(1) space: two checks per digit. Plain recursion is exponential on a run of
    1s, and memoized recursion needs 10^5 stack frames here.</p>
    <h4>Pitfall</h4>
    <p>Zeros. <code>"0"</code> alone is not a letter and <code>"06"</code> is not a code, so test
    the first digit of a pair for 1 or 2, not just the pair's value. Also reduce inside the loop:
    the counts overflow 64-bit integers within about 90 digits.</p>
  `,

  // Neutral signature: starter code and harnesses for all 8 languages are generated from it.
  signature: {
    name: 'numDecodings',
    params: [{ name: 's', type: 'string' }],
    returns: 'int',
  },

  /** Exactly 5 visible tests (detailed feedback). */
  visibleTests: visible.map(({ args, expected }) => ({ args, expected })),

  /** Exactly 10 hidden tests (pass/fail only). Expected values come from the reference. */
  hiddenTests: hiddenArgs.map((args) => ({ args, expected: reference(...args) })),

  /**
   * Custom input: s as digits, bare (226) or as a JSON string ("06").
   * @param {string} raw
   * @returns {{ ok: true, args: unknown[] } | { ok: false, error: string }}
   */
  parseCustomInput(raw) {
    let s = raw.trim();
    if (s.startsWith('"')) {
      try {
        s = JSON.parse(s);
      } catch {
        return { ok: false, error: 'A quoted string must be valid JSON.' };
      }
    }
    if (typeof s !== 'string' || s.length < 1 || s.length > MAX_LEN) return { ok: false, error: 's must have 1 to 10^5 characters.' };
    if (!/^\d+$/.test(s)) return { ok: false, error: 's may contain only the digits 0 to 9.' };
    return { ok: true, args: [s] };
  },

  /** Custom inputs have no author-provided answer, so the reference supplies it. */
  solveReference: (args) => reference(args[0]),

  // Growth estimate after Accepted (docs/adr/0004-complexity-feedback.md). Only 1s and 2s: every
  // adjacent pair is 11, 12, 21 or 22, a valid code, so every position branches and nothing hits
  // a dead zero early. Plain recursion is exponential on it.
  growth: {
    target: 'n',
    n: 's.length',
    sizes: [125000, 250000, 500000, 1000000, 2000000, 4000000],
    input: (n, seed) => [charString(n, mulberry32(seed), { alphabet: '12' })],
  },
};

export default problem;
