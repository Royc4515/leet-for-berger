/**
 * Problem: Shared Subsequence
 *
 * The length of the longest string that is a subsequence of both inputs (longest common
 * subsequence). 2D DP over prefixes: dp[i][j] is the answer for the first i letters of text1 and the
 * first j of text2, from three neighbours, with one row over the shorter string kept at a time.
 *
 * Classic wrong answers: greedily matching each letter of text1 at its first occurrence in text2
 * (fails on "zabc" vs "abcz"), counting shared letters while ignoring order, and plain recursion,
 * which is exponential (and memoized recursion goes 2000 calls deep at the limits).
 */

import { mulberry32 } from '../../engine/rng.js';
import { charString } from '../../engine/growth-inputs.js';

const MAX_LEN = 1000;

/**
 * Reference: one-row DP over prefixes of the shorter string.
 * @param {string} text1
 * @param {string} text2
 * @returns {number}
 */
export function reference(text1, text2) {
  const [a, b] = text1.length >= text2.length ? [text1, text2] : [text2, text1];
  const n = b.length;
  let prev = new Array(n + 1).fill(0);
  for (let i = 1; i <= a.length; i++) {
    const cur = [0];
    for (let j = 1; j <= n; j++) {
      cur[j] = a[i - 1] === b[j - 1] ? prev[j - 1] + 1 : Math.max(prev[j], cur[j - 1]);
    }
    prev = cur;
  }
  return prev[n];
}

function randomWord(rnd, n, alphabet) {
  return Array.from({ length: n }, () => alphabet[Math.floor(rnd() * alphabet.length)]).join('');
}

const visible = [
  { args: ['abcde', 'ace'], expected: 3, note: '"ace" appears in both, in order.' },
  { args: ['abc', 'abc'], expected: 3, note: 'A string is a subsequence of itself.' },
  { args: ['abc', 'def'], expected: 0, note: 'No letter is shared, so only the empty subsequence is common.' },
  { args: ['zabc', 'abcz'], expected: 3, note: 'Matching z first leaves nothing after it in "abcz". Skipping z keeps "abc".' },
  { args: ['abcba', 'abcbcba'], expected: 5, note: 'All of "abcba" can be picked out of "abcbcba".' },
];

// Hidden tests: single letters that match and differ, one letter against a long string, a shift
// that defeats greedy matching, then 1000 x 1000 identical strings, disjoint alphabets, repeated
// letters and random strings, where plain recursion is exponential.
const rndA = mulberry32(1143);
const rndB = mulberry32(1151);
const same = randomWord(rndA, MAX_LEN, 'abcdefghijklmnopqrstuvwxyz');
const hiddenArgs = [
  ['a', 'a'],
  ['q', 'r'],
  ['k', 'x'.repeat(MAX_LEN - 1) + 'k'],
  ['x' + 'pqrstuvw'.repeat(10), 'pqrstuvw'.repeat(10) + 'x'],
  [same, same],
  [randomWord(rndA, MAX_LEN, 'abcdefghijklm'), randomWord(rndA, MAX_LEN, 'nopqrstuvwxyz')],
  ['a'.repeat(MAX_LEN), 'ab'.repeat(MAX_LEN / 2)],
  [randomWord(rndB, 300, 'ab'), randomWord(rndB, 700, 'ab')],
  [randomWord(rndB, MAX_LEN, 'abcdefghijklmnopqrstuvwxyz'), randomWord(rndB, MAX_LEN, 'abcdefghijklmnopqrstuvwxyz')],
  [randomWord(rndB, MAX_LEN, 'abc'), randomWord(rndB, MAX_LEN - 7, 'abc')],
];

const isText = (s) => typeof s === 'string' && s.length >= 1 && s.length <= MAX_LEN && /^[a-z]+$/.test(s);

export const problem = {
  id: 'shared-subsequence',
  title: 'Shared Subsequence',
  difficulty: 'Medium',
  topics: ['dp'],
  patterns: ['Dynamic Programming', '2D DP', 'Strings'],
  timeLimitMs: 2000,
  argNames: ['text1', 'text2'],

  // Statement is trusted, author-written HTML. Never interpolate user input into it.
  statementHtml: `
    <p>Given two strings <code>text1</code> and <code>text2</code>, return the length of the longest
    string that is a subsequence of both. If they share no letter, return <code>0</code>.</p>
    <p>A <strong>subsequence</strong> keeps some of the characters of a string, possibly none, in their
    original order. For example, <code>"ace"</code> is a subsequence of <code>"abcde"</code>, but
    <code>"aec"</code> is not.</p>
  `,
  constraints: [
    '1 <= text1.length, text2.length <= 1000',
    'Both strings contain only lowercase English letters',
    'Target complexity: O(m * n) time, O(min(m, n)) extra space',
  ],
  examples: visible.slice(0, 3).map((t) => ({
    input: `text1 = ${JSON.stringify(t.args[0])}, text2 = ${JSON.stringify(t.args[1])}`,
    output: String(t.expected),
    explanation: t.note,
  })),

  // Socratic hint ladder, consumed by the AI Mentor (scripted provider today).
  hints: [
    'Does matching each letter of text1 at its first place in text2 work? Try "zabc" and "abcz".',
    'Look only at the last letter of each string. If they are equal, what is left to solve? If not, which letter can you safely drop?',
    'Every choice leaves a pair of prefixes. How many different prefix pairs are there?',
    'What is the answer when one of the prefixes is empty?',
    'To fill one row of the table, which earlier rows do you actually read?',
  ],

  // Walkthrough prose, shown after a solve (docs/PROBLEM_FORMAT.md).
  explanationHtml: `
    <h4>Idea</h4>
    <p>Let <code>dp[i][j]</code> be the answer for the first <code>i</code> letters of
    <code>text1</code> and the first <code>j</code> letters of <code>text2</code>. Compare the last
    letter of each prefix: if they are equal, take <code>dp[i-1][j-1] + 1</code>; otherwise take the
    larger of <code>dp[i-1][j]</code> and <code>dp[i][j-1]</code>.</p>
    <h4>Why it works</h4>
    <p>When the last letters match, some longest common subsequence ends with that pair, so pairing
    them loses nothing. When they differ, at least one of them is not the final letter of any common
    subsequence, so dropping it from its string leaves the answer unchanged; trying both drops covers
    both cases. An empty prefix shares nothing, so row and column 0 are zeros.</p>
    <h4>Complexity</h4>
    <p>O(m * n) time, one cell per prefix pair. Each row reads only the row above, so the solution
    keeps two rows sized by the shorter string: O(min(m, n)) space. Plain recursion over the two drops
    is exponential.</p>
    <h4>Pitfall</h4>
    <p>Greedy matching is wrong: in <code>"zabc"</code> and <code>"abcz"</code>, pairing the two
    <code>z</code> letters blocks the three others. Counting shared letters ignores order. And with a
    single row, save the diagonal value <code>dp[i-1][j-1]</code> before overwriting it.</p>
  `,

  // Neutral signature: starter code and harnesses for all 8 languages are generated from it.
  signature: {
    name: 'longestCommonSubsequence',
    params: [
      { name: 'text1', type: 'string' },
      { name: 'text2', type: 'string' },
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
    if (lines.length !== 2) return { ok: false, error: 'Enter two lines, each string in JSON, for example "abcde" and "ace".' };
    let text1;
    let text2;
    try {
      text1 = JSON.parse(lines[0]);
      text2 = JSON.parse(lines[1]);
    } catch {
      return { ok: false, error: 'Both lines must be JSON strings in double quotes.' };
    }
    if (!isText(text1) || !isText(text2)) return { ok: false, error: 'Each string must have 1 to 1000 lowercase English letters.' };
    return { ok: true, args: [text1, text2] };
  },

  /** Custom inputs have no author-provided answer, so the reference supplies it. */
  solveReference: (args) => reference(args[0], args[1]),

  // Growth estimate after Accepted (docs/adr/0004-complexity-feedback.md). Two random strings of
  // length n over 4 letters: the table has n^2 cells whatever the strings are, and plain recursion
  // without memoization is exponential.
  growth: {
    target: 'n^2',
    n: 'text1.length = text2.length',
    sizes: [125, 250, 500, 1000, 2000, 4000, 8000],
    input: (n, seed) => {
      const rnd = mulberry32(seed);
      return [charString(n, rnd, { alphabet: 'abcd' }), charString(n, rnd, { alphabet: 'abcd' })];
    },
  },
};

export default problem;
