/**
 * Problem: String GCD
 *
 * Find the longest string that both inputs are whole repetitions of. Trying every prefix works but
 * repeats a lot of comparisons; the clean insight is that a common divisor exists exactly when
 * a + b equals b + a, and then its length must be gcd(|a|, |b|).
 */

import { mulberry32 } from '../../engine/rng.js';
import { charString } from '../../engine/growth-inputs.js';

/**
 * Greatest common divisor of two non-negative integers.
 * @param {number} a
 * @param {number} b
 * @returns {number}
 */
function gcd(a, b) {
  while (b) [a, b] = [b, a % b];
  return a;
}

/**
 * Reference: the concatenation test, then the prefix of length gcd(|str1|, |str2|).
 * @param {string} str1
 * @param {string} str2
 * @returns {string}
 */
export function reference(str1, str2) {
  if (str1 + str2 !== str2 + str1) return '';
  return str1.slice(0, gcd(str1.length, str2.length));
}

const MAX_LEN = 100000;
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/** A random uppercase string of length `len`. */
function randomWord(rnd, len) {
  return Array.from({ length: len }, () => LETTERS[Math.floor(rnd() * 26)]).join('');
}

/**
 * Two long repetitions of one random unit: str1 = unit^r1, str2 = unit^r2. With `breakLast`, the
 * last character of str2 is changed so no common divisor remains.
 */
function repeatedPair(seed, unitLen, r1, r2, breakLast = false) {
  const rnd = mulberry32(seed);
  const unit = randomWord(rnd, unitLen);
  const str1 = unit.repeat(r1);
  let str2 = unit.repeat(r2);
  if (breakLast) {
    const last = str2[str2.length - 1];
    str2 = str2.slice(0, -1) + (last === 'Z' ? 'A' : String.fromCharCode(last.charCodeAt(0) + 1));
  }
  return [str1, str2];
}

const visible = [
  { args: ['ABCABC', 'ABC'], expected: 'ABC', note: '"ABCABC" is "ABC" twice and "ABC" is itself once.' },
  { args: ['ABABAB', 'ABAB'], expected: 'AB', note: '"AB" divides both; "ABAB" does not divide "ABABAB".' },
  { args: ['LEET', 'CODE'], expected: '', note: 'No string divides both.' },
  { args: ['AAAA', 'AA'], expected: 'AA', note: '"A" divides both, but "AA" is longer and also does.' },
  { args: ['ABCDEF', 'ABC'], expected: '', note: '"ABC" is a prefix of "ABCDEF" but does not divide it.' },
];

// Hidden tests: one character each way, coprime lengths over one letter, the shorter string
// first, an answer longer than the smallest repeating unit, a prefix that matches until the very
// end, and 10^5-character inputs (one with a 6-letter unit, one broken at the last character, and
// gcd 1 over a single letter).
const hiddenArgs = [
  ['A', 'A'],
  ['A', 'B'],
  ['AAAAA', 'AAA'],
  ['ABAB', 'ABABAB'],
  ['ABABABAB', 'ABAB'],
  ['ABCABCABD', 'ABC'],
  repeatedPair(91, 6, 16000, 10000),
  repeatedPair(93, 5, 20000, 12000, true),
  ['Q'.repeat(MAX_LEN), 'Q'.repeat(MAX_LEN - 1)],
  repeatedPair(97, 7, 14285, 5000),
];

export const problem = {
  id: 'string-gcd',
  title: 'String GCD',
  difficulty: 'Easy',
  topics: ['arrays-strings'],
  patterns: ['Math', 'String'],
  timeLimitMs: 2000,
  argNames: ['str1', 'str2'],

  // Statement is trusted, author-written HTML. Never interpolate user input into it.
  statementHtml: `
    <p>A string <code>x</code> <strong>divides</strong> a string <code>s</code> when
    <code>s</code> is <code>x</code> written one or more times in a row, so <code>"AB"</code>
    divides <code>"ABABAB"</code> but not <code>"ABA"</code>.</p>
    <p>Given two strings <code>str1</code> and <code>str2</code>, return the longest string that
    divides both of them. If no string divides both, return the empty string
    <code>""</code>.</p>
  `,
  constraints: [
    '1 <= str1.length, str2.length <= 10^5',
    'str1 and str2 contain only uppercase English letters',
    'Target complexity: O(m + n) time',
  ],
  examples: visible.slice(0, 3).map((t) => ({
    input: `str1 = ${JSON.stringify(t.args[0])}, str2 = ${JSON.stringify(t.args[1])}`,
    output: JSON.stringify(t.expected),
    explanation: t.note,
  })),

  // Socratic hint ladder, consumed by the AI Mentor (scripted provider today).
  hints: [
    'If x divides both strings, what can you say about the length of x?',
    'Which candidate lengths are even worth checking?',
    'If both strings are repetitions of the same x, what do str1 + str2 and str2 + str1 look like?',
    'Once you know a common divisor exists, which one is the longest?',
  ],

  // Walkthrough prose, shown after a solve (docs/PROBLEM_FORMAT.md).
  explanationHtml: `
    <h4>Idea</h4>
    <p>First check whether any common divisor exists at all: it does exactly when
    <code>str1 + str2 == str2 + str1</code>. If so, the answer is the prefix of <code>str1</code> whose
    length is <code>gcd(len(str1), len(str2))</code>; if not, return <code>""</code>.</p>
    <h4>Why it works</h4>
    <p>If both strings are repetitions of some <code>x</code>, gluing them in either order gives the
    same repetition of <code>x</code>, so the two concatenations match. Conversely, when they match,
    both strings are repetitions of the prefix of gcd length. Any divisor's length must divide both
    lengths, so it cannot be longer than their gcd, and that prefix is therefore the longest.</p>
    <h4>Complexity</h4>
    <p>O(m + n) time to build and compare the two concatenations, plus O(log min(m, n)) for the gcd.
    O(m + n) space for the concatenations. Trying every candidate prefix length costs much more.</p>
    <h4>Pitfall</h4>
    <p>Returning the gcd prefix without the concatenation check. For <code>"AB"</code> and
    <code>"CD"</code> the gcd of the lengths is 2, yet no string divides both, so the answer must be
    <code>""</code>.</p>
    <h4>Brute force first</h4>
    <p>Try every length <code>k</code> from <code>min(m, n)</code> down to 1, and check whether the
    prefix of length <code>k</code> repeated fills both strings. The first length that works is the
    longest divisor, so it is correct. Each check reads both strings, so it is
    O(min(m, n) * (m + n)) time: at 10^5 characters each, about 2 * 10^10 character comparisons.
    Skipping lengths that do not divide both <code>m</code> and <code>n</code> already cuts it to at most
    128 checks; the concatenation test removes the search entirely.</p>
    <h4>Trace</h4>
    <p>On <code>str1 = "ABABAB"</code>, <code>str2 = "ABAB"</code>:</p>
    <table class="trace" data-case="2">
      <thead><tr><th>step</th><th>values</th><th>result</th></tr></thead>
      <tbody>
        <tr><td>str1 + str2</td><td>"ABABABABAB"</td><td></td></tr>
        <tr><td>str2 + str1</td><td>"ABABABABAB"</td><td>equal: a divisor exists</td></tr>
        <tr><td>gcd(6, 4)</td><td>6 % 4 = 2</td><td>continue with (4, 2)</td></tr>
        <tr><td>gcd(4, 2)</td><td>4 % 2 = 0</td><td>gcd is 2</td></tr>
        <tr><td>prefix</td><td>str1.slice(0, 2)</td><td>return <code>"AB"</code></td></tr>
      </tbody>
    </table>
    <h4>Follow-ups</h4>
    <ul>
      <li>Avoid building the concatenations: compare <code>str1[i]</code> with <code>str2[i % n]</code> and the other way, O(m + n) time and O(1) extra space.</li>
      <li>The common divisor of many strings: fold the same test and gcd across the list.</li>
      <li>The smallest repeating unit of one string: a KMP failure function gives it as <code>n - fail[n - 1]</code> when that length divides <code>n</code>.</li>
    </ul>
    <h4>What interviewers look for</h4>
    <p>That you can argue both directions of the concatenation test rather than just quote it, and
    explain why the divisor length must divide both lengths. A case like <code>"AB"</code> and
    <code>"CD"</code> shows you know the gcd alone is not enough.</p>
  `,

  signature: {
    name: 'gcdOfStrings',
    params: [
      { name: 'str1', type: 'string' },
      { name: 'str2', type: 'string' },
    ],
    returns: 'string',
  },

  /** Exactly 5 visible tests (detailed feedback). */
  visibleTests: visible.map(({ args, expected }) => ({ args, expected })),

  /** Exactly 10 hidden tests (pass/fail only). Expected values come from the reference. */
  hiddenTests: hiddenArgs.map((args) => ({ args, expected: reference(...args) })),

  /**
   * Custom input: two lines, each a JSON string, for example "ABCABC" then "ABC".
   * @param {string} raw
   * @returns {{ ok: true, args: unknown[] } | { ok: false, error: string }}
   */
  parseCustomInput(raw) {
    const lines = raw.trim().split('\n').map((l) => l.trim()).filter(Boolean);
    if (lines.length !== 2) return { ok: false, error: 'Enter two lines, each a JSON string, for example "ABCABC" then "ABC".' };
    let strs;
    try {
      strs = lines.map((l) => JSON.parse(l));
    } catch {
      return { ok: false, error: 'Both lines must be JSON strings in double quotes.' };
    }
    for (const s of strs) {
      if (typeof s !== 'string' || !s.length || s.length > MAX_LEN) return { ok: false, error: 'Each string must have 1 to 10^5 characters.' };
      if (!/^[A-Z]+$/.test(s)) return { ok: false, error: 'Use uppercase English letters only.' };
    }
    return { ok: true, args: strs };
  },

  /** Custom inputs have no author-provided answer, so the reference supplies it. */
  solveReference: (args) => reference(args[0], args[1]),
  // Growth estimate after Accepted (docs/adr/0004-complexity-feedback.md). Both strings are whole
  // copies of one random 3-letter base, of lengths 3k and 3(k - 1): they share a divisor string, so
  // the concatenation test compares the full n + n characters instead of failing at the first one.
  growth: {
    target: 'n',
    n: 'str1.length (str2.length about the same)',
    sizes: [250000, 500000, 1000000, 2000000, 4000000, 8000000],
    input: (n, seed) => {
      const base = charString(3, mulberry32(seed), { alphabet: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ' });
      const k = Math.max(2, Math.floor(n / 3));
      return [base.repeat(k), base.repeat(k - 1)];
    },
  },
};

export default problem;
