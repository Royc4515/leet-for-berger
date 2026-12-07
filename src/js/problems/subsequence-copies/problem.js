/**
 * Problem: Subsequence Copies
 *
 * Count the ways to pick t out of s as a subsequence (two picks differ when they use a different set
 * of positions in s). 2D DP over prefixes: ways[i][j] counts the picks of the first j letters of t
 * from the first i letters of s. Letter i of s is either skipped, or, when it equals letter j of t,
 * used as the last letter of the pick. One row over t is kept, swept right to left.
 *
 * LeetCode promises an answer that fits in 32 bits, which max-size seeded tests cannot respect, so
 * the count is returned modulo 1_000_000_007 instead. Exact counts here pass 2^64 (a run of 1000
 * equal letters gives C(1000, 500), about 2.7 * 10^299), so every addition must be reduced, and
 * plain recursion is exponential on those runs.
 */

import { mulberry32 } from '../../engine/rng.js';
import { charString } from '../../engine/growth-inputs.js';

const MOD = 1000000007;
const MAX_LEN = 1000;

/**
 * Reference: one row over t, swept from the right so each cell still holds the previous row's value.
 * @param {string} s
 * @param {string} t
 * @returns {number} number of picks modulo 1_000_000_007
 */
export function reference(s, t) {
  const n = t.length;
  if (n > s.length) return 0;
  const ways = new Array(n + 1).fill(0);
  ways[0] = 1; // the empty prefix of t is picked exactly one way: take nothing
  for (let i = 0; i < s.length; i++) {
    for (let j = n; j >= 1; j--) {
      if (s[i] === t[j - 1]) ways[j] = (ways[j] + ways[j - 1]) % MOD;
    }
  }
  return ways[n];
}

/**
 * Seeded word of `n` letters over `alphabet`.
 * @param {() => number} rnd
 * @param {number} n
 * @param {string} alphabet
 * @returns {string}
 */
function randomWord(rnd, n, alphabet) {
  return charString(n, rnd, { alphabet });
}

/**
 * Seeded subsequence of `s` with `k` letters: k distinct positions kept in order.
 * @param {() => number} rnd
 * @param {string} s
 * @param {number} k
 * @returns {string}
 */
function pickSubsequence(rnd, s, k) {
  const idx = Array.from({ length: s.length }, (_, i) => i);
  for (let i = idx.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [idx[i], idx[j]] = [idx[j], idx[i]];
  }
  return idx.slice(0, k).sort((a, b) => a - b).map((i) => s[i]).join('');
}

const sixty = 'a'.repeat(60);
const thirty = 'a'.repeat(30);

const visible = [
  { args: ['rabbbit', 'rabbit'], expected: 3, note: 'Leave out one of the three b letters: three choices, three copies.' },
  { args: ['babgbag', 'bag'], expected: 5, note: 'Five sets of positions spell "bag": 0 1 3, 0 1 6, 0 5 6, 2 5 6 and 4 5 6.' },
  { args: ['abc', 'abcd'], expected: 0, note: 't is longer than s, so it cannot be picked out of s.' },
  { args: ['aaaa', 'aa'], expected: 6, note: 'Any 2 of the 4 positions work: 4 * 3 / 2 = 6.' },
  { args: [sixty, thirty], expected: reference(sixty, thirty), note: 'Any 30 of the 60 positions work: 118264581564861424 ways, which is 737009364 after reducing modulo 1000000007.' },
];

// Hidden tests: single letters that match and differ, letters in the wrong order, a t one letter
// longer than s, then 1000-letter strings: a run of one letter against half of it (C(1000, 500)
// picks, exponential for plain recursion), two-letter and three-letter random strings, a repeating
// pattern, a planted subsequence over 26 letters, and a run spoiled by t's last letter.
const rnd = mulberry32(1151);
const wide = randomWord(rnd, MAX_LEN, 'abcdefghijklmnopqrstuvwxyz');
const hiddenArgs = [
  ['a', 'a'],
  ['a', 'b'],
  ['ab', 'ba'],
  ['x'.repeat(MAX_LEN - 1), 'x'.repeat(MAX_LEN)],
  ['a'.repeat(MAX_LEN), 'a'.repeat(MAX_LEN / 2)],
  [randomWord(rnd, MAX_LEN, 'ab'), randomWord(rnd, 300, 'ab')],
  ['ab'.repeat(MAX_LEN / 2), 'ab'.repeat(MAX_LEN / 4)],
  [wide, pickSubsequence(rnd, wide, 300)],
  [randomWord(rnd, MAX_LEN, 'abc'), randomWord(rnd, 120, 'abc')],
  ['a'.repeat(MAX_LEN), 'a'.repeat(MAX_LEN / 2 - 1) + 'b'],
];

const isText = (s) => typeof s === 'string' && s.length >= 1 && s.length <= MAX_LEN && /^[a-z]+$/.test(s);

export const problem = {
  id: 'subsequence-copies',
  title: 'Subsequence Copies',
  difficulty: 'Hard',
  topics: ['dp'],
  patterns: ['Dynamic Programming', '2D DP', 'Strings', 'Modular Arithmetic'],
  timeLimitMs: 2000,
  argNames: ['s', 't'],

  // Statement is trusted, author-written HTML. Never interpolate user input into it.
  statementHtml: `
    <p>Given two strings <code>s</code> and <code>t</code>, count the number of ways to pick
    <code>t</code> out of <code>s</code>: choose some positions of <code>s</code>, keep their letters
    in their original order, and the result must read exactly <code>t</code>. Two ways are different
    when they use a different set of positions, even if the letters are the same.</p>
    <p>For example, <code>"rabbbit"</code> contains <code>"rabbit"</code> in 3 ways, one for each
    <code>b</code> that is left out. If <code>t</code> cannot be picked out of <code>s</code>, return
    <code>0</code>.</p>
    <p>The count grows very fast, so return it <strong>modulo</strong> <code>1000000007</code>.</p>
  `,
  constraints: [
    '1 <= s.length, t.length <= 1000',
    's and t contain only lowercase English letters',
    'Return the count modulo 10^9 + 7',
    'Target complexity: O(m * n) time, O(n) extra space (m = s.length, n = t.length)',
  ],
  examples: visible.slice(0, 3).map((x) => ({
    input: `s = ${JSON.stringify(x.args[0])}, t = ${JSON.stringify(x.args[1])}`,
    output: String(x.expected),
    explanation: x.note,
  })),

  // Socratic hint ladder, consumed by the AI Mentor (scripted provider today).
  hints: [
    'Look at the last letter of s. In a given pick, is it used or not? What is left to count in each case?',
    'When may the last letter of s be used, and which letter of t must it then stand for?',
    'Each choice leaves a prefix of s and a prefix of t. How many such pairs are there, and what are the counts when t\'s prefix is empty?',
    'Filling one row reads only the row above. In which direction should you sweep a single row so you never read a value you already overwrote?',
    'Two counts below 10^9 + 7 can add up to about 2 * 10^9, and exact counts here have hundreds of digits. When must you reduce?',
  ],

  // Walkthrough prose, shown after a solve (docs/PROBLEM_FORMAT.md).
  explanationHtml: `
    <h4>Idea</h4>
    <p>Let <code>ways[i][j]</code> count the picks of the first <code>j</code> letters of
    <code>t</code> from the first <code>i</code> letters of <code>s</code>, with
    <code>ways[i][0] = 1</code>. Letter <code>i</code> of <code>s</code> is either skipped,
    giving <code>ways[i-1][j]</code>, or, when it equals letter <code>j</code> of <code>t</code>,
    used as the last letter, adding <code>ways[i-1][j-1]</code>. Reduce modulo
    <code>1000000007</code> after every addition.</p>
    <h4>Why it works</h4>
    <p>Every pick either uses the last position of <code>s</code> or does not, so the two groups never
    overlap and their counts add. If it is used, it must match the last letter of <code>t</code>, and
    the rest is a pick of the shorter prefixes.</p>
    <h4>Complexity</h4>
    <p>O(m * n) time, one cell per prefix pair. Each row reads only the row above, so one row of
    <code>n + 1</code> counts swept right to left is enough: O(n) space. Plain recursion over the two
    choices is exponential on a run of equal letters.</p>
    <h4>Pitfall</h4>
    <p>Sweeping the single row left to right reads a value already updated for this letter, so one
    letter of <code>s</code> gets used twice. And reduce inside the loop: exact counts overflow 64-bit
    integers long before 1000 letters.</p>
  `,

  // Neutral signature: starter code and harnesses for all 8 languages are generated from it.
  signature: {
    name: 'numDistinct',
    params: [
      { name: 's', type: 'string' },
      { name: 't', type: 'string' },
    ],
    returns: 'int',
  },

  /** Exactly 5 visible tests (detailed feedback). */
  visibleTests: visible.map(({ args, expected }) => ({ args, expected })),

  /** Exactly 10 hidden tests (pass/fail only). Expected values come from the reference. */
  hiddenTests: hiddenArgs.map((args) => ({ args, expected: reference(...args) })),

  /**
   * Custom input: two lines, each string as a JSON string.
   * @param {string} raw
   * @returns {{ ok: true, args: unknown[] } | { ok: false, error: string }}
   */
  parseCustomInput(raw) {
    const lines = raw.trim().split('\n').map((l) => l.trim()).filter(Boolean);
    if (lines.length !== 2) return { ok: false, error: 'Enter two lines, each string in JSON, for example "rabbbit" and "rabbit".' };
    let s;
    let t;
    try {
      s = JSON.parse(lines[0]);
      t = JSON.parse(lines[1]);
    } catch {
      return { ok: false, error: 'Both lines must be JSON strings in double quotes.' };
    }
    if (!isText(s) || !isText(t)) return { ok: false, error: 'Each string must have 1 to 1000 lowercase English letters.' };
    return { ok: true, args: [s, t] };
  },

  /** Custom inputs have no author-provided answer, so the reference supplies it. */
  solveReference: (args) => reference(args[0], args[1]),

  // Growth estimate after Accepted (docs/adr/0004-complexity-feedback.md). A run of n equal letters
  // against a run of n / 2: every cell of the table matches, so each does the same addition and
  // reduction (random letters make the branch unpredictable and the timings noisy), there are
  // n^2 / 2 cells, and plain recursion is exponential. The input needs no randomness.
  growth: {
    target: 'n^2',
    n: 's.length = 2 * t.length',
    sizes: [250, 500, 1000, 2000, 4000, 8000],
    input: (n) => ['a'.repeat(n), 'a'.repeat(n / 2)],
  },
};

export default problem;
