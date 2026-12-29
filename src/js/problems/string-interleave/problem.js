/**
 * Problem: String Interleave
 *
 * Is s3 made by weaving s1 and s2 together, each keeping its own letter order? 2D DP over
 * prefixes: dp[i][j] says whether the first i letters of s1 and the first j of s2 can form the
 * first i + j letters of s3. Each cell reads the cell above and the cell to its left, so one row of
 * n + 1 booleans is enough.
 *
 * Classic wrong answers: greedily taking the next letter from s1 whenever it matches (fails on
 * "ab", "ac", "acab"), comparing letter counts (ignores order), forgetting that the lengths must add
 * up, and plain recursion, which is exponential on long runs of one repeated letter (and memoized
 * recursion goes 2000 calls deep at the limits).
 */

import { mulberry32 } from '../../engine/rng.js';
import { charString } from '../../engine/growth-inputs.js';

const MAX_LEN = 1000;

/**
 * Reference: one-row DP over prefixes of s2.
 * @param {string} s1
 * @param {string} s2
 * @param {string} s3
 * @returns {boolean}
 */
export function reference(s1, s2, s3) {
  const m = s1.length;
  const n = s2.length;
  if (m + n !== s3.length) return false;
  const dp = new Array(n + 1).fill(false);
  dp[0] = true;
  for (let j = 1; j <= n; j++) dp[j] = dp[j - 1] && s2[j - 1] === s3[j - 1];
  for (let i = 1; i <= m; i++) {
    dp[0] = dp[0] && s1[i - 1] === s3[i - 1];
    for (let j = 1; j <= n; j++) {
      const c = s3[i + j - 1];
      dp[j] = (dp[j] && s1[i - 1] === c) || (dp[j - 1] && s2[j - 1] === c);
    }
  }
  return dp[n];
}

function randomWord(rnd, n, alphabet) {
  return Array.from({ length: n }, () => alphabet[Math.floor(rnd() * alphabet.length)]).join('');
}

/** A random weave of a and b: at each step take the next letter of one word, chosen at random. */
function weave(rnd, a, b) {
  let i = 0;
  let j = 0;
  let out = '';
  while (i < a.length || j < b.length) {
    if (j >= b.length || (i < a.length && rnd() < a.length / (a.length + b.length))) out += a[i++];
    else out += b[j++];
  }
  return out;
}

/** Swaps the last pair of neighbouring letters that differ, so the counts still match. */
function swapNearEnd(s) {
  for (let k = s.length - 1; k > 0; k--) {
    if (s[k] !== s[k - 1]) return s.slice(0, k - 1) + s[k] + s[k - 1] + s.slice(k + 1);
  }
  return s;
}

const visible = [
  { args: ['aabcc', 'dbbca', 'aadbbcbcac'], expected: true, note: 'Take "aa" from s1, "dbbc" from s2, "bc" from s1, "a" from s2, "c" from s1.' },
  { args: ['aabcc', 'dbbca', 'aadbbbaccc'], expected: false, note: 'Same letters, but no weave keeps both orders.' },
  { args: ['', '', ''], expected: true, note: 'Two empty strings weave into the empty string.' },
  { args: ['ab', 'cd', 'abc'], expected: false, note: 's3 must use every letter of both strings, so its length must be 4.' },
  { args: ['ab', 'ac', 'acab'], expected: true, note: 'Take "ac" from s2, then "ab" from s1. Taking the first a from s1 gets stuck at c.' },
];

// Hidden tests: one empty input, a last-letter mismatch, equal letter counts in the wrong order, a
// near miss with two neighbouring letters swapped, then 1000 x 1000 runs of a with one or two b
// letters, where plain recursion tries about 2^1000 orders whichever word it tries first, and
// 1000 x 1000 random weaves over two letters, one kept and one broken by a swap.
const rndA = mulberry32(9701);
const rndB = mulberry32(9719);
const midA = randomWord(rndA, 60, 'ab');
const midB = randomWord(rndA, 50, 'ab');
const bigA = randomWord(rndB, MAX_LEN, 'ab');
const bigB = randomWord(rndB, MAX_LEN, 'ab');
const bigC = randomWord(rndB, MAX_LEN, 'ab');
const bigD = randomWord(rndB, MAX_LEN, 'ab');
const a = (k) => 'a'.repeat(k);
const hiddenArgs = [
  ['', 'abc', 'abc'],
  ['abc', '', 'abd'],
  ['abc', 'def', 'adfbec'],
  [midA, midB, swapNearEnd(weave(rndA, midA, midB))],
  [a(MAX_LEN), a(500) + 'b' + a(499), a(500) + 'b' + a(1499)],
  [a(500) + 'b' + a(499), a(MAX_LEN), a(500) + 'b' + a(1499)],
  [a(MAX_LEN), a(999) + 'b', a(998) + 'b' + a(1001)],
  [a(999) + 'b', a(999) + 'b', a(997) + 'b' + a(1001) + 'b'],
  [bigA, bigB, weave(rndB, bigA, bigB)],
  [bigC, bigD, swapNearEnd(weave(rndB, bigC, bigD))],
];

const isWord = (s, max) => typeof s === 'string' && s.length <= max && /^[a-z]*$/.test(s);

export const problem = {
  id: 'string-interleave',
  title: 'String Interleave',
  difficulty: 'Medium',
  topics: ['dp'],
  patterns: ['Dynamic Programming', '2D DP', 'Strings'],
  timeLimitMs: 2000,
  argNames: ['s1', 's2', 's3'],

  // Statement is trusted, author-written HTML. Never interpolate user input into it.
  statementHtml: `
    <p>Given three strings <code>s1</code>, <code>s2</code> and <code>s3</code>, return
    <code>true</code> if <code>s3</code> can be built by weaving <code>s1</code> and <code>s2</code>
    together, and <code>false</code> otherwise.</p>
    <p>A weave uses every letter of <code>s1</code> and every letter of <code>s2</code> exactly once.
    The letters of <code>s1</code> appear in <code>s3</code> in their original order, and so do the
    letters of <code>s2</code>, but the two strings may be cut into pieces of any length that
    alternate. For example, <code>"abc"</code> and <code>"xy"</code> can weave into
    <code>"axbyc"</code> or <code>"abxyc"</code>, but not into <code>"bacxy"</code>.</p>
  `,
  constraints: [
    '0 <= s1.length, s2.length <= 1000 (raised from LeetCode\'s 100)',
    '0 <= s3.length <= 2000 (raised from LeetCode\'s 200)',
    'All three strings contain only lowercase English letters',
    'Target complexity: O(m * n) time, O(n) extra space',
  ],
  examples: visible.slice(0, 3).map((t) => ({
    input: `s1 = ${JSON.stringify(t.args[0])}, s2 = ${JSON.stringify(t.args[1])}, s3 = ${JSON.stringify(t.args[2])}`,
    output: String(t.expected),
    explanation: t.note,
  })),

  // Socratic hint ladder, consumed by the AI Mentor (scripted provider today).
  hints: [
    'Does taking the next letter from s1 whenever it matches work? Try s1 = "ab", s2 = "ac", s3 = "acab".',
    'If you have used i letters of s1 and j letters of s2, which letter of s3 comes next?',
    'So the whole state is the pair (i, j). How many such pairs are there, and how many can a plain recursion visit?',
    'Which pairs can lead into (i, j) in one step, and what must be true about the letter you just placed?',
    'When you fill row i of that table, which rows do you actually read?',
  ],

  // Walkthrough prose, shown after a solve (docs/PROBLEM_FORMAT.md).
  explanationHtml: `
    <h4>Idea</h4>
    <p>Let <code>dp[i][j]</code> say whether the first <code>i</code> letters of <code>s1</code> and
    the first <code>j</code> letters of <code>s2</code> weave into the first <code>i + j</code>
    letters of <code>s3</code>. Then <code>dp[i][j]</code> is true when <code>dp[i-1][j]</code> is
    true and <code>s1[i-1]</code> equals <code>s3[i+j-1]</code>, or <code>dp[i][j-1]</code> is true
    and <code>s2[j-1]</code> equals <code>s3[i+j-1]</code>.</p>
    <h4>Why it works</h4>
    <p>The last letter of a weave of those prefixes is either the last letter of the <code>s1</code>
    prefix or of the <code>s2</code> prefix. Removing it leaves a weave of a smaller prefix pair, so
    the two cases above cover every weave. <code>dp[0][0]</code> is true, and the answer is
    <code>dp[m][n]</code>, after checking that <code>m + n</code> equals the length of
    <code>s3</code>.</p>
    <h4>Complexity</h4>
    <p>O(m * n) time, one cell per prefix pair. A cell reads the cell above and the one to its left,
    so a single row of <code>n + 1</code> booleans, updated in place, is enough: O(n) space.</p>
    <h4>Pitfall</h4>
    <p>Greedy choices fail when both strings offer the same letter: on <code>"ab"</code>,
    <code>"ac"</code>, <code>"acab"</code>, taking the first <code>a</code> from <code>s1</code>
    gets stuck. Plain recursion that tries both is exponential on long runs of one letter, and
    matching letter counts says nothing about order.</p>
  `,

  // Neutral signature: starter code and harnesses for all 8 languages are generated from it.
  signature: {
    name: 'isInterleave',
    params: [
      { name: 's1', type: 'string' },
      { name: 's2', type: 'string' },
      { name: 's3', type: 'string' },
    ],
    returns: 'bool',
  },

  /** Exactly 5 visible tests (detailed feedback). */
  visibleTests: visible.map(({ args, expected }) => ({ args, expected })),

  /** Exactly 10 hidden tests (pass/fail only). Expected values come from the reference. */
  hiddenTests: hiddenArgs.map((args) => ({ args, expected: reference(...args) })),

  /**
   * Custom input: three lines, each string as a JSON string.
   * @param {string} raw
   * @returns {{ ok: true, args: unknown[] } | { ok: false, error: string }}
   */
  parseCustomInput(raw) {
    const lines = raw.trim().split('\n').map((l) => l.trim()).filter(Boolean);
    if (lines.length !== 3) return { ok: false, error: 'Enter three lines, each string in JSON, for example "aabcc", "dbbca" and "aadbbcbcac".' };
    let args;
    try {
      args = lines.map((l) => JSON.parse(l));
    } catch {
      return { ok: false, error: 'Every line must be a JSON string in double quotes.' };
    }
    if (!isWord(args[0], MAX_LEN) || !isWord(args[1], MAX_LEN)) return { ok: false, error: 's1 and s2 must each have at most 1000 lowercase English letters.' };
    if (!isWord(args[2], 2 * MAX_LEN)) return { ok: false, error: 's3 must have at most 2000 lowercase English letters.' };
    return { ok: true, args };
  },

  /** Custom inputs have no author-provided answer, so the reference supplies it. */
  solveReference: (args) => reference(args[0], args[1], args[2]),

  // Growth estimate after Accepted (docs/adr/0004-complexity-feedback.md). Two random strings of
  // length n over two letters and a random weave of them: the answer is true, so no row of the
  // table goes all false and lets a solution stop early, and the shared letters keep both moves
  // open at most cells, where plain recursion without memoization is exponential.
  growth: {
    target: 'n^2',
    n: 's1.length = s2.length',
    sizes: [125, 250, 500, 1000, 2000, 4000],
    input: (n, seed) => {
      const rnd = mulberry32(seed);
      const s1 = charString(n, rnd, { alphabet: 'ab' });
      const s2 = charString(n, rnd, { alphabet: 'ab' });
      return [s1, s2, weave(rnd, s1, s2)];
    },
  },
};

export default problem;
