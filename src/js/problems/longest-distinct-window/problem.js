/**
 * Problem: Longest Distinct Window
 *
 * Length of the longest substring with no repeated character. The canonical variable-size
 * sliding window: grow the right edge, and when the new character is already inside the window,
 * move the left edge just past its previous occurrence. Each index enters and leaves the window
 * once, so the scan is O(n).
 *
 * The classic bug is moving the left edge backwards ("abba": the last 'a' was seen before the
 * current left edge), which the hidden tests target.
 */

import { mulberry32 } from '../../engine/rng.js';
import { charString } from '../../engine/growth-inputs.js';

const MAX_N = 100000;

/**
 * Reference: remember the last index of every character; the left edge only moves forward.
 * @param {string} s
 * @returns {number}
 */
export function reference(s) {
  const last = new Map();
  let left = 0;
  let best = 0;
  for (let r = 0; r < s.length; r++) {
    const prev = last.get(s[r]);
    if (prev !== undefined && prev >= left) left = prev + 1;
    last.set(s[r], r);
    best = Math.max(best, r - left + 1);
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

/** Every printable ASCII character, space (32) to tilde (126). */
const PRINTABLE = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join('');

const visible = [
  { args: ['abcabcbb'], expected: 3, note: '"abc" is the longest run without a repeat.' },
  { args: ['bbbbb'], expected: 1, note: 'Every window longer than one character repeats "b".' },
  { args: ['pwwkew'], expected: 3, note: '"wke". "pwke" is not a substring, so it does not count.' },
  { args: [''], expected: 0, note: 'The empty string has only the empty substring.' },
  { args: ['dvdf'], expected: 3, note: '"vdf": after the second "d" the window restarts just past the first one, not at it.' },
];

// Hidden tests: the left edge must never move backwards ("abba", "tmmzuxt"), spaces and symbols
// count as characters, the whole string distinct, and 10^5 characters. With 95 printable characters
// no window passes 95, so "restart from every index" is O(95 * n) and passes too; these tests catch
// the O(n^3) check-every-substring approach, not that one (the walkthrough says so).
const hiddenArgs = [
  ['a'],
  ['abba'],
  ['tmmzuxt'],
  [' a b!'],
  ['abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'],
  [randomString(7, 2000, 'abcdef')],
  ['x'.repeat(MAX_N)],
  [PRINTABLE.repeat(Math.ceil(MAX_N / 95)).slice(0, MAX_N)],
  [randomString(11, MAX_N, PRINTABLE)],
  [randomString(13, MAX_N, 'abcdefghijklmnopqrstuvwxyz')],
];

export const problem = {
  id: 'longest-distinct-window',
  title: 'Longest Distinct Window',
  difficulty: 'Medium',
  topics: ['arrays-strings'],
  patterns: ['Sliding Window', 'Hash Map'],
  timeLimitMs: 3000,
  argNames: ['s'],

  // Statement is trusted, author-written HTML. Never interpolate user input into it.
  statementHtml: `
    <p>Given a string <code>s</code>, return the length of its longest <strong>substring</strong>
    (a contiguous run of characters) in which no character appears more than once.</p>
    <p>Every character counts, including spaces, digits and punctuation, and uppercase and
    lowercase letters are different characters.</p>
  `,
  constraints: [
    '0 <= s.length <= 10^5 (raised from LeetCode\'s 5 * 10^4)',
    's consists of printable ASCII characters (space to ~)',
    'Target complexity: O(n) time',
  ],
  examples: visible.slice(0, 3).map((t) => ({
    input: `s = ${JSON.stringify(t.args[0])}`,
    output: JSON.stringify(t.expected),
    explanation: t.note,
  })),

  // Socratic hint ladder, consumed by the AI Mentor (scripted provider today).
  hints: [
    'If s[l..r] has no repeats, what do you know about s[l+1..r]?',
    'When the next character is already in your window, which characters must leave before it can join?',
    'What would you need to remember about each character to jump the left edge in one step?',
    'In "abba", where is the left edge when you reach the last "a", and where was the first "a"?',
  ],

  // Walkthrough prose, shown after a solve (docs/PROBLEM_FORMAT.md).
  explanationHtml: `
    <h4>Idea</h4>
    <p>Keep a window <code>s[l..r]</code> with no repeated character. Extend <code>r</code> one character
    at a time, and whenever the new character now appears twice, move <code>l</code> right, dropping
    characters, until it appears once. Record the window length after each step.</p>
    <h4>Why it works</h4>
    <p>If <code>s[l..r]</code> has no repeats, neither does any window inside it, so the best window ending
    at <code>r</code> starts at the smallest valid <code>l</code>. That smallest <code>l</code> never
    moves left as <code>r</code> grows, so shrinking only from the left finds it for every
    <code>r</code>, and the longest of those windows is the answer.</p>
    <h4>Complexity</h4>
    <p>O(n) time: each character enters the window once and leaves at most once. O(1) extra space, a fixed count
    table indexed by ASCII code. Checking every substring would be O(n^2) or worse.</p>
    <h4>Pitfall</h4>
    <p>The common faster variant jumps <code>l</code> to one past the last index of the repeated
    character. That index may already be left of the window, as with the second <code>a</code> in
    <code>"abba"</code>, so take <code>max(l, last + 1)</code> or the window moves backwards. Also return
    <code>0</code> for the empty string.</p>
    <h4>Brute force first</h4>
    <p>Check every substring for repeats: O(n^2) substrings, each checked in up to O(n), so O(n^3), on
    the order of 10^15 steps at <code>n = 10^5</code>. The better naive version starts at every index
    and extends with a set until the first repeat. With an unbounded alphabet that is O(n^2), about
    5 * 10^9 steps. Here no window can exceed 95 characters, so it is O(95 * n) and actually runs,
    but it still re-reads the same characters up to 95 times and breaks as soon as the alphabet grows.</p>
    <h4>Trace</h4>
    <p>On <code>s = "dvdf"</code>, with <code>last</code> holding each character's latest index:</p>
    <table class="trace" data-case="5">
      <thead><tr><th>r</th><th>s[r]</th><th>last seen</th><th>left</th><th>window</th><th>best</th></tr></thead>
      <tbody>
        <tr><td>0</td><td>d</td><td>none</td><td>0</td><td>d</td><td>1</td></tr>
        <tr><td>1</td><td>v</td><td>none</td><td>0</td><td>dv</td><td>2</td></tr>
        <tr><td>2</td><td>d</td><td>0 (inside), left = 1</td><td>1</td><td>vd</td><td>2</td></tr>
        <tr><td>3</td><td>f</td><td>none</td><td>1</td><td>vdf</td><td>3: return <code>3</code></td></tr>
      </tbody>
    </table>
    <h4>Follow-ups</h4>
    <ul>
      <li>Return the substring itself: remember <code>left</code> whenever <code>best</code> improves.</li>
      <li>At most <code>m</code> distinct characters instead of none repeated: keep counts per character
      and shrink while the number of distinct ones exceeds <code>m</code>, O(n).</li>
      <li>Full Unicode input: swap the 128-slot table for a hash map keyed by code point; the scan stays O(n).</li>
    </ul>
    <h4>What interviewers look for</h4>
    <p>Arriving at the window invariant (no repeats in <code>s[l..r]</code>) and stating it, then the
    jump with <code>max(l, last + 1)</code>. Walking through <code>"abba"</code> out loud is the clearest
    proof that you saw the backward-moving edge.</p>
  `,

  // Neutral signature: starter code and harnesses for all 8 languages are generated from it.
  signature: {
    name: 'lengthOfLongestSubstring',
    params: [{ name: 's', type: 'string' }],
    returns: 'int',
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
      return { ok: false, error: 'Enter s as a JSON string, for example "abcabcbb".' };
    }
    if (typeof s !== 'string') return { ok: false, error: 's must be a JSON string.' };
    if (s.length > MAX_N) return { ok: false, error: 's must have at most 10^5 characters.' };
    if (!/^[\x20-\x7e]*$/.test(s)) return { ok: false, error: 's may only contain printable ASCII characters.' };
    return { ok: true, args: [s] };
  },

  /** Custom inputs have no author-provided answer, so the reference supplies it. */
  solveReference: (args) => reference(args[0]),
  // Growth estimate after Accepted (docs/adr/0004-complexity-feedback.md). Random printable ASCII:
  // repeats are frequent, so the left edge keeps moving and every character enters and leaves.
  growth: {
    target: 'n',
    n: 's.length',
    sizes: [32000, 64000, 128000, 256000, 512000, 1024000, 2048000],
    input: (n, seed) => [charString(n, mulberry32(seed), { alphabet: Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join('') })],
  },
};

export default problem;
