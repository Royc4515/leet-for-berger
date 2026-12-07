/**
 * Problem: Label Blocks
 *
 * Cut a lowercase string into as many contiguous blocks as possible so that every letter lives in
 * exactly one block, and return the block sizes left to right. Greedy: record the last index of
 * every letter, then walk the string stretching the current block's end to the furthest last index
 * seen so far; when the walk reaches that end, the block closes. Two passes, O(n).
 *
 * The classic bugs are closing a block at the first letter's last index without stretching for the
 * letters inside it ("abacb"), and looking up each letter's last index by rescanning the string,
 * which is quadratic at 10^5 characters when a letter's last copy sits far from the end.
 */

import { mulberry32 } from '../../engine/rng.js';

const MAX_N = 100000;
const LETTERS = 'abcdefghijklmnopqrstuvwxyz';

/**
 * Reference: last index per letter, then one greedy pass that stretches the block end.
 * @param {string} s
 * @returns {number[]}
 */
export function reference(s) {
  const last = new Array(26).fill(-1);
  for (let i = 0; i < s.length; i++) last[s.charCodeAt(i) - 97] = i;
  const sizes = [];
  let start = 0;
  let end = 0;
  for (let i = 0; i < s.length; i++) {
    end = Math.max(end, last[s.charCodeAt(i) - 97]);
    if (i === end) {
      sizes.push(end - start + 1);
      start = i + 1;
    }
  }
  return sizes;
}

/** Seeded string of n characters drawn from `alphabet`. */
function randomString(seed, n, alphabet) {
  const rnd = mulberry32(seed);
  let out = '';
  for (let i = 0; i < n; i++) out += alphabet[Math.floor(rnd() * alphabet.length)];
  return out;
}

/**
 * Seeded string of n characters in `groups` consecutive segments, each drawn from its own disjoint
 * slice of the alphabet, so the answer has one block per segment (or more, when a segment's
 * letters happen to separate). Every letter's last copy sits far from the end of the string, which
 * is what makes a per-index rescan for the last occurrence quadratic.
 */
function segmented(seed, n, groups) {
  const rnd = mulberry32(seed);
  const width = Math.floor(26 / groups);
  const parts = [];
  for (let g = 0; g < groups; g++) {
    const len = g === groups - 1 ? n - Math.floor(n / groups) * (groups - 1) : Math.floor(n / groups);
    const alphabet = LETTERS.slice(g * width, g * width + width);
    let seg = '';
    for (let i = 0; i < len; i++) seg += alphabet[Math.floor(rnd() * alphabet.length)];
    parts.push(seg);
  }
  return parts.join('');
}

/** Each letter in one solid run, a to z, run lengths as equal as n allows: 26 blocks. */
function sortedRuns(n) {
  let out = '';
  for (let k = 0; k < 26; k++) {
    const len = Math.floor(n / 26) + (k < n % 26 ? 1 : 0);
    out += LETTERS[k].repeat(len);
  }
  return out;
}

const visible = [
  { args: ['ababcbacadefegdehijhklij'], expected: [9, 7, 8], note: 'Blocks "ababcbaca", "defegde" and "hijhklij": no letter appears in two of them.' },
  { args: ['eccbbbbdec'], expected: [10], note: 'The final "e" and "c" reach back to the start, so nothing can be cut.' },
  { args: ['abc'], expected: [1, 1, 1], note: 'Every letter appears once, so every letter is its own block.' },
  { args: ['zzzz'], expected: [4], note: 'All copies of "z" must share one block.' },
  { args: ['abacbdd'], expected: [5, 2], note: 'The block starting at "a" must stretch past the second "a" to cover the last "b".' },
];

// Hidden tests: one letter; 26 singletons; a last letter that glues everything into one block; a
// block whose end comes from an inner letter, not the first one; a seeded mid-size string; then four
// strings of 10^5 characters. In those, letters have their last copy far from the end (a half-length
// run of "a", solid sorted runs, disjoint-alphabet segments), so finding each index's last
// occurrence by rescanning the string costs about n^2 / 2 steps.
const hiddenArgs = [
  ['a'],
  [LETTERS],
  [`${LETTERS}a`],
  ['caedbdedda'],
  [segmented(17, 2000, 6)],
  ['a'.repeat(MAX_N / 2) + randomString(19, MAX_N / 2, LETTERS.slice(1))],
  [sortedRuns(MAX_N)],
  [segmented(23, MAX_N, 13)],
  [segmented(29, MAX_N, 4)],
  [randomString(31, MAX_N, LETTERS)],
];

export const problem = {
  id: 'label-blocks',
  title: 'Label Blocks',
  difficulty: 'Medium',
  topics: ['greedy'],
  patterns: ['Greedy', 'Last Occurrence', 'Interval Merging'],
  // 1 s, not 3: a JS rescan with the native lastIndexOf takes 1 to 1.6 s on the sorted-runs and
  // segmented cases in Node, while every shipped solution runs all 15 cases in under 0.2 s.
  timeLimitMs: 1000,
  argNames: ['s'],

  // Statement is trusted, author-written HTML. Never interpolate user input into it.
  statementHtml: `
    <p>You are given a string <code>s</code> of lowercase letters. Cut it into as many
    <strong>blocks</strong> (contiguous, non-empty pieces that together make up <code>s</code> in
    order) as possible, so that every letter appears in at most one block.</p>
    <p>Return the sizes of the blocks, from left to right.</p>
  `,
  constraints: [
    '1 <= s.length <= 10^5 (raised from LeetCode\'s 500)',
    's consists of lowercase English letters',
    'Target complexity: O(n) time',
  ],
  examples: visible.slice(0, 3).map((t) => ({
    input: `s = ${JSON.stringify(t.args[0])}`,
    output: JSON.stringify(t.expected),
    explanation: t.note,
  })),

  // Socratic hint ladder, consumed by the AI Mentor (scripted provider today).
  hints: [
    'The block that holds the first letter of s: how far to the right must it reach at least?',
    'While you walk inside that block, can a letter you meet force it to reach even further?',
    'What one number per letter would let you answer "how far must this block reach" in O(1)?',
    'When your walk index catches up with the furthest reach so far, what do you know about cutting there?',
  ],

  // Walkthrough prose, shown after a solve (docs/PROBLEM_FORMAT.md).
  explanationHtml: `
    <h4>Idea</h4>
    <p>First record <code>last[c]</code>, the index of the final copy of every letter. Then walk the
    string with a running <code>end</code>: at index <code>i</code> set
    <code>end = max(end, last[s[i]])</code>. When <code>i == end</code>, close the block, record its
    size and start the next one at <code>i + 1</code>.</p>
    <h4>Why it works</h4>
    <p>A block containing <code>s[i]</code> must reach <code>last[s[i]]</code>, so no cut is possible
    before the furthest last index of the letters seen so far. When <code>i</code> reaches that
    <code>end</code>, every letter in the block has all its copies inside it, so cutting there is legal.
    Cutting at the earliest legal point leaves the most room for the rest, so the number of blocks is
    as large as possible.</p>
    <h4>Complexity</h4>
    <p>O(n) time: one pass to fill <code>last</code> and one pass to cut. O(1) extra space, a table of
    26 indexes, plus the output, which has at most 26 sizes.</p>
    <h4>Pitfall</h4>
    <p>Closing the block at the first letter's last index without stretching it for the letters
    inside: in <code>"abacbdd"</code> the block must grow past the second <code>a</code> to cover the
    last <code>b</code>. And do not look up a last index by rescanning the string at every step; at
    10^5 characters that is quadratic.</p>
  `,

  // Neutral signature: starter code and harnesses for all 8 languages are generated from it.
  signature: {
    name: 'partitionLabels',
    params: [{ name: 's', type: 'string' }],
    returns: 'int[]',
  },

  /** Exactly 5 visible tests (detailed feedback). */
  visibleTests: visible.map(({ args, expected }) => ({ args, expected })),

  /** Exactly 10 hidden tests (pass/fail only). Expected values come from the reference. */
  hiddenTests: hiddenArgs.map((args) => ({ args, expected: reference(...args) })),

  /**
   * Custom input: s as a JSON string.
   * @param {string} raw
   * @returns {{ ok: true, args: unknown[] } | { ok: false, error: string }}
   */
  parseCustomInput(raw) {
    let s;
    try {
      s = JSON.parse(raw.trim());
    } catch {
      return { ok: false, error: 'Enter s as a JSON string, for example "ababcbacadefegdehijhklij".' };
    }
    if (typeof s !== 'string') return { ok: false, error: 's must be a JSON string.' };
    if (s.length < 1 || s.length > MAX_N) return { ok: false, error: 's must have 1 to 10^5 characters.' };
    if (!/^[a-z]+$/.test(s)) return { ok: false, error: 's may only contain lowercase English letters.' };
    return { ok: true, args: [s] };
  },

  /** Custom inputs have no author-provided answer, so the reference supplies it. */
  solveReference: (args) => reference(args[0]),
  // Growth estimate after Accepted (docs/adr/0004-complexity-feedback.md). Disjoint-alphabet
  // segments: every letter's last copy is far from the end and inside the string, so a solution that
  // rescans for each index's last occurrence does about n^2 / 2 work, while the output stays at most
  // 26 sizes.
  growth: {
    target: 'n',
    n: 's.length',
    sizes: [256000, 512000, 1024000, 2048000, 4096000, 8192000],
    input: (n, seed) => [segmented(seed, n, 13)],
  },
};

export default problem;
