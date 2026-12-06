/**
 * Problem: Repaint Window
 *
 * Longest substring that can be made one repeated letter by changing at most k characters.
 * A window s[l..r] works exactly when its length minus the count of its most frequent letter is
 * at most k. The shipped solutions slide a window that never shrinks: the right edge grows every
 * step and the left edge moves one step only when the window breaks the rule, so the final window
 * length is the answer. O(n) time with a 26-slot count table.
 *
 * Limits are raised to 2 * 10^5 so the "start at every index and extend" approach, O(n * answer),
 * times out on the max-size tests where the answer is large (all one letter, alternating with a
 * big k, random letters with k = n / 2).
 */

import { mulberry32 } from '../../engine/rng.js';
import { charString } from '../../engine/growth-inputs.js';

const MAX_N = 200000;

/**
 * Reference: one window per target letter. For letter c, the longest window holding at most k
 * letters other than c; the best over all 26 letters is the answer. O(26 * n).
 * @param {string} s uppercase letters
 * @param {number} k changes allowed
 * @returns {number}
 */
export function reference(s, k) {
  let best = 0;
  for (let c = 65; c <= 90; c++) {
    let left = 0;
    let others = 0;
    for (let r = 0; r < s.length; r++) {
      if (s.charCodeAt(r) !== c) others++;
      while (others > k) {
        if (s.charCodeAt(left) !== c) others--;
        left++;
      }
      best = Math.max(best, r - left + 1);
    }
  }
  return best;
}

/** Seeded string of n characters drawn from `alphabet`. */
function randomString(seed, n, alphabet) {
  const rnd = mulberry32(seed);
  let out = '';
  for (let i = 0; i < n; i++) out += alphabet[Math.floor(rnd() * alphabet.length)];
  return out;
}

const UPPER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/** Seeded string of n letters that is mostly `letter`, with about one other letter in `gap`. */
function mostlyLetter(seed, n, letter, gap) {
  const rnd = mulberry32(seed);
  let out = '';
  for (let i = 0; i < n; i++) out += rnd() < 1 / gap ? UPPER[Math.floor(rnd() * 26)] : letter;
  return out;
}

const visible = [
  { args: ['ABAB', 2], expected: 4, note: 'Change both "A"s to "B" (or both "B"s to "A"): the whole string becomes one letter.' },
  { args: ['AABABBA', 1], expected: 4, note: 'Repaint the "A" in "BABB" to get "BBBB". Repainting the "B" in "AABA" works too.' },
  { args: ['ABCDE', 0], expected: 1, note: 'No changes allowed and no letter repeats, so the best run is a single letter.' },
  { args: ['AAAA', 2], expected: 4, note: 'Already one letter: the changes are not needed and the answer cannot exceed the length.' },
  { args: ['ABBBCA', 1], expected: 4, note: '"ABBB" or "BBBC": one change makes four "B"s in a row.' },
];

// Hidden tests: n = 1; k = 0 (the longest existing run); k >= n (the whole string); alternating
// letters, where the best window is 2k + 1 long; the best window at the very end, so a scan that
// stops early or reads the window before the last step fails. The five max-size cases have large
// answers, so extending a window from every start, O(n * answer), times out at 2 * 10^5.
const hiddenArgs = [
  ['Z', 0],
  ['AABBBCCCCDDA', 0],
  ['QWER', 4],
  ['AB'.repeat(500), 3],
  ['ABCDEFGHIJKLMNOP' + 'KKKXKKKKYKK', 2],
  ['M'.repeat(MAX_N), 0],
  ['AB'.repeat(MAX_N / 2), 50000],
  [randomString(17, MAX_N, UPPER), 100000],
  [randomString(23, MAX_N - 60000, UPPER) + mostlyLetter(29, 60000, 'Z', 40), 1500],
  [randomString(31, MAX_N, 'ABC'), MAX_N],
];

export const problem = {
  id: 'repaint-window',
  title: 'Repaint Window',
  difficulty: 'Medium',
  topics: ['arrays-strings'],
  patterns: ['Sliding Window', 'Counting'],
  timeLimitMs: 3000,
  argNames: ['s', 'k'],

  // Statement is trusted, author-written HTML. Never interpolate user input into it.
  statementHtml: `
    <p>You are given a string <code>s</code> of uppercase English letters and an integer
    <code>k</code>. You may repaint at most <code>k</code> characters of <code>s</code>, each into
    any uppercase letter.</p>
    <p>Return the length of the longest <strong>substring</strong> (a contiguous run of characters)
    that can consist of a single repeated letter after your repaints.</p>
  `,
  constraints: [
    '1 <= s.length <= 2 * 10^5 (raised from LeetCode\'s 10^5)',
    's consists of uppercase English letters A-Z',
    '0 <= k <= s.length',
    'Target complexity: O(n) time (O(26 * n) also passes)',
  ],
  examples: visible.slice(0, 3).map((t) => ({
    input: `s = ${JSON.stringify(t.args[0])}, k = ${t.args[1]}`,
    output: JSON.stringify(t.expected),
    explanation: t.note,
  })),

  // Socratic hint ladder, consumed by the AI Mentor (scripted provider today).
  hints: [
    'For one fixed substring, which letter should you keep, and how many repaints does that cost?',
    'If a window costs more than k repaints, can a longer window with the same left edge cost fewer?',
    'What do you need to track about the window to know its cost in O(1) as the edges move?',
    'Does the answer ever need the window to shrink, or is it enough that it never grows when it should not?',
  ],

  // Walkthrough prose, shown after a solve (docs/PROBLEM_FORMAT.md).
  explanationHtml: `
    <h4>Idea</h4>
    <p>A window <code>s[l..r]</code> can become one letter by keeping its most frequent letter and
    repainting the rest, so it costs <code>(r - l + 1) - maxCount</code> repaints. Slide a window
    with a count per letter: add <code>s[r]</code>, update <code>maxCount</code>, and if the cost
    exceeds <code>k</code>, drop <code>s[l]</code> and move <code>l</code> one step. The window never
    shrinks, and its final length is the answer.</p>
    <h4>Why it works</h4>
    <p>The window length only grows when some window of that new length is valid, because growth
    needs a letter count above every earlier <code>maxCount</code>. Otherwise it slides at the same
    length, which is fine: we only care about the longest valid length seen so far.</p>
    <h4>Complexity</h4>
    <p>O(n) time, one pass with O(1) work per step. O(1) extra space, a 26-slot count table. Trying
    each of the 26 letters as the target with its own window is O(26 * n) and also passes.</p>
    <h4>Pitfall</h4>
    <p><code>maxCount</code> is never decreased when <code>s[l]</code> leaves, so it can be stale.
    That is safe only because a stale value never lets the window grow; recomputing it by scanning
    the window instead of the 26 counts turns the pass quadratic.</p>
  `,

  // Neutral signature: starter code and harnesses for all 8 languages are generated from it.
  signature: {
    name: 'characterReplacement',
    params: [
      { name: 's', type: 'string' },
      { name: 'k', type: 'int' },
    ],
    returns: 'int',
  },

  /** Exactly 5 visible tests (detailed feedback). */
  visibleTests: visible.map(({ args, expected }) => ({ args, expected })),

  /** Exactly 10 hidden tests (pass/fail only). Expected values come from the reference. */
  hiddenTests: hiddenArgs.map((args) => ({ args, expected: reference(...args) })),

  /**
   * Custom input: s as a JSON string on the first line, k on the second.
   * @param {string} raw
   * @returns {{ ok: true, args: unknown[] } | { ok: false, error: string }}
   */
  parseCustomInput(raw) {
    const lines = raw.trim().split('\n').map((l) => l.trim()).filter(Boolean);
    if (lines.length !== 2) return { ok: false, error: 'Enter two lines: s as a JSON string, then k.' };
    let s;
    let k;
    try {
      s = JSON.parse(lines[0]);
      k = JSON.parse(lines[1]);
    } catch {
      return { ok: false, error: 'Enter s as a JSON string, for example "ABAB", and k as an integer.' };
    }
    if (typeof s !== 'string' || s.length < 1 || s.length > MAX_N) return { ok: false, error: 's must have 1 to 2 * 10^5 letters.' };
    if (!/^[A-Z]+$/.test(s)) return { ok: false, error: 's may only contain uppercase letters A-Z.' };
    if (!Number.isInteger(k) || k < 0 || k > s.length) return { ok: false, error: 'k must be an integer from 0 to the length of s.' };
    return { ok: true, args: [s, k] };
  },

  /** Custom inputs have no author-provided answer, so the reference supplies it. */
  solveReference: (args) => reference(args[0], args[1]),
  // Growth estimate after Accepted (docs/adr/0004-complexity-feedback.md). Two letters with k = n / 4:
  // the answer is about half the string, so extending a window from every start is quadratic, while
  // the sliding window keeps moving both edges to the end.
  growth: {
    target: 'n',
    n: 's.length',
    sizes: [32000, 64000, 128000, 256000, 512000, 1024000, 2048000],
    input: (n, seed) => [charString(n, mulberry32(seed), { alphabet: 'AB' }), Math.floor(n / 4)],
  },
};

export default problem;
