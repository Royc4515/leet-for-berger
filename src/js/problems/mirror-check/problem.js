/**
 * Problem: Mirror Check (Two Pointers)
 *
 * Decide whether a string reads the same both ways once uppercase letters are folded to lowercase
 * and every character that is not an ASCII letter or digit is ignored. Two pointers walk in from
 * the ends, each skipping ignored characters, and compare the letters or digits they land on:
 * O(n) time, O(1) extra space, with no filtered copy of the string.
 *
 * The classic bugs: counting '_' as a word character (JavaScript's \w), testing a letter range
 * like 'A'..'z' that also takes [ \ ] ^ _ `, treating digits as case-foldable, and comparing
 * before skipping. The hidden tests target each of them.
 */

import { mulberry32 } from '../../engine/rng.js';

const MAX_N = 200000;

const isDigit = (c) => c >= 48 && c <= 57;
const isUpper = (c) => c >= 65 && c <= 90;
const isLower = (c) => c >= 97 && c <= 122;
const isAlnum = (c) => isDigit(c) || isUpper(c) || isLower(c);
const fold = (c) => (isUpper(c) ? c + 32 : c);

/**
 * Reference: two pointers from the ends, skipping characters that are not letters or digits.
 * @param {string} s
 * @returns {boolean}
 */
export function reference(s) {
  let i = 0;
  let j = s.length - 1;
  while (i < j) {
    const a = s.charCodeAt(i);
    const b = s.charCodeAt(j);
    if (!isAlnum(a)) i++;
    else if (!isAlnum(b)) j--;
    else if (fold(a) !== fold(b)) return false;
    else {
      i++;
      j--;
    }
  }
  return true;
}

/** Every printable ASCII character, space (32) to tilde (126). */
const PRINTABLE = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join('');
const ALNUM = PRINTABLE.split('').filter((ch) => isAlnum(ch.charCodeAt(0))).join('');
const SYMBOLS = PRINTABLE.split('').filter((ch) => !isAlnum(ch.charCodeAt(0))).join('');

/** Seeded string of n characters drawn from `alphabet`. */
function randomString(seed, n, alphabet) {
  const rnd = mulberry32(seed);
  const out = new Array(n);
  for (let i = 0; i < n; i++) out[i] = alphabet[Math.floor(rnd() * alphabet.length)];
  return out.join('');
}

/**
 * Seeded mirrored string of length n: a random printable left half, and a right half whose letters
 * and digits mirror it with random case while its symbols are drawn afresh (they are ignored, so they
 * need not match). `symbolRate` is the share of symbols. `breakMiddle` swaps the innermost letter
 * for a different one, so the answer is false and only the last comparison finds it.
 */
function mirrored(seed, n, { symbolRate = 0.3, breakMiddle = false } = {}) {
  const rnd = mulberry32(seed);
  const pick = (alphabet) => alphabet[Math.floor(rnd() * alphabet.length)];
  const half = Math.floor(n / 2);
  const out = new Array(n);
  for (let i = 0; i < half; i++) {
    if (rnd() < symbolRate) {
      out[i] = pick(SYMBOLS);
      out[n - 1 - i] = pick(SYMBOLS);
    } else {
      const ch = pick(ALNUM);
      out[i] = ch;
      out[n - 1 - i] = rnd() < 0.5 ? ch.toLowerCase() : ch.toUpperCase();
    }
  }
  if (n % 2 === 1) out[half] = pick(PRINTABLE);
  if (breakMiddle && half > 0) {
    // The innermost pair becomes 'q' against 'Z': letters, different even after folding case.
    out[half - 1] = 'q';
    out[n - half] = 'Z';
  }
  return out.join('');
}

const visible = [
  { args: ['A man, a plan, a canal: Panama'], expected: true, note: 'Kept and lowercased it reads "amanaplanacanalpanama", the same both ways.' },
  { args: ['race a car'], expected: false, note: '"raceacar" reversed is "racaecar".' },
  { args: [' '], expected: true, note: 'Nothing is kept, and an empty string reads the same both ways.' },
  { args: ['Was it a car or a cat I saw?'], expected: true, note: 'Spaces and the question mark are ignored, and case does not matter.' },
  { args: ['0P'], expected: false, note: 'Digits have no case: "0" and "p" differ.' },
];

// Hidden tests: one character, only symbols, '_' and the characters between 'Z' and 'a' (ignored,
// though \w or an 'A'..'z' range would keep them), a mismatch at the last pair, and 2 * 10^5
// characters: a long mirror that is true, one broken only in the middle, all symbols, and two letters
// far apart behind symbols. Every correct approach here is linear, so the max-size cases catch
// quadratic ones (rebuilding a string per character, slicing both ends off each step).
const hiddenArgs = [
  ['a'],
  ['.,'],
  ['_ab a'],
  ['No `lemon`, no [melon]^'],
  ['ab@#ba1'],
  [randomString(17, 2000, PRINTABLE)],
  [mirrored(23, MAX_N)],
  [mirrored(29, MAX_N - 1, { breakMiddle: true })],
  [randomString(31, MAX_N, SYMBOLS)],
  ['x' + randomString(37, MAX_N - 2, SYMBOLS) + 'X'],
];

export const problem = {
  id: 'mirror-check',
  title: 'Mirror Check (Two Pointers)',
  difficulty: 'Easy',
  topics: ['arrays-strings'],
  patterns: ['Two Pointers', 'String'],
  timeLimitMs: 3000,
  argNames: ['s'],

  // Statement is trusted, author-written HTML. Never interpolate user input into it.
  statementHtml: `
    <p>Given a string <code>s</code>, turn every uppercase letter into lowercase and drop every character
    that is not an English letter or a digit. Return <code>true</code> if what remains reads the same
    from left to right as from right to left, and <code>false</code> otherwise.</p>
    <p>Only <code>a</code> to <code>z</code>, <code>A</code> to <code>Z</code> and <code>0</code> to
    <code>9</code> are kept. Spaces, punctuation and every other symbol, the underscore included, are
    ignored. An empty result counts as reading the same both ways.</p>
  `,
  constraints: [
    '1 <= s.length <= 2 * 10^5',
    's consists of printable ASCII characters (space to ~)',
    'Target complexity: O(n) time, O(1) extra space',
  ],
  examples: visible.slice(0, 3).map((t) => ({
    input: `s = ${JSON.stringify(t.args[0])}`,
    output: JSON.stringify(t.expected),
    explanation: t.note,
  })),

  // Socratic hint ladder, consumed by the AI Mentor (scripted provider today).
  hints: [
    'If you copied out only the kept characters, how would you check the copy? Can you check it without making the copy?',
    'Which two characters of the cleaned string must match first, and where are they in s?',
    'When one end points at a character you ignore, what should move, and what should stay put?',
    'Which characters sit between "Z" and "a" in ASCII, and does your letter test keep any of them?',
  ],

  // Walkthrough prose, shown after a solve (docs/PROBLEM_FORMAT.md).
  explanationHtml: `
    <h4>Idea</h4>
    <p>Put <code>i</code> at the start and <code>j</code> at the end. While <code>i &lt; j</code>: if
    <code>s[i]</code> is not a letter or digit, move <code>i</code> right; else if <code>s[j]</code> is
    not, move <code>j</code> left; else compare them in lowercase, return <code>false</code> on a
    mismatch, and move both inward. Reaching the middle means <code>true</code>.</p>
    <h4>Why it works</h4>
    <p>The cleaned string is a palindrome exactly when its first kept character equals its last, its
    second equals its second to last, and so on. Skipping ignored characters makes <code>i</code> and
    <code>j</code> land on those pairs in order, so every pair is compared once and nothing else is.</p>
    <h4>Complexity</h4>
    <p>O(n) time: each step moves at least one pointer inward. O(1) extra space, against O(n) for
    building a filtered, lowercased copy and comparing it with its reverse.</p>
    <h4>Pitfall</h4>
    <p>The letter test. A range like <code>'A' &lt;= c &lt;= 'z'</code> also keeps
    <code>[ \\ ] ^ _ \`</code>, and JavaScript's <code>\\w</code> keeps the underscore. Lowercase only
    letters: <code>'0'</code> and <code>'P'</code> are 32 apart, so a "same letter, other case"
    shortcut wrongly matches them.</p>
  `,

  // Neutral signature: starter code and harnesses for all 8 languages are generated from it.
  signature: {
    name: 'isPalindrome',
    params: [{ name: 's', type: 'string' }],
    returns: 'bool',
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
      return { ok: false, error: 'Enter s as a JSON string, for example "race a car".' };
    }
    if (typeof s !== 'string') return { ok: false, error: 's must be a JSON string.' };
    if (s.length < 1 || s.length > MAX_N) return { ok: false, error: 's must have 1 to 2 * 10^5 characters.' };
    if (!/^[\x20-\x7e]*$/.test(s)) return { ok: false, error: 's may only contain printable ASCII characters.' };
    return { ok: true, args: [s] };
  },

  /** Custom inputs have no author-provided answer, so the reference supplies it. */
  solveReference: (args) => reference(args[0]),

  // Growth estimate after Accepted (docs/adr/0004-complexity-feedback.md). A true mirror with symbols
  // mixed in: no early mismatch, so the pointers must meet in the middle and every character is read.
  growth: {
    target: 'n',
    n: 's.length',
    sizes: [125000, 250000, 500000, 1000000, 2000000, 4000000],
    input: (n, seed) => [mirrored(seed, n)],
  },
};

export default problem;
