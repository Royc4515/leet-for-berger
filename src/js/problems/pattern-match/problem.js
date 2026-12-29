/**
 * Problem: Pattern Match
 *
 * Does a pattern of letters, '.' (any one letter) and 'x*' (zero or more of the element before the
 * star) match the whole string? 2D DP over prefixes: dp[i][j] says whether the first i letters of s
 * match the first j characters of p. A star either drops its pair (dp[i][j - 2]) or eats one more
 * letter that the element matches (dp[i - 1][j]). Two rows are kept at a time.
 *
 * Classic wrong answers: a greedy star that never gives letters back ("aaa" against "a*a"), treating
 * '*' as a wildcard on its own instead of a modifier of the element before it, forgetting that 'x*'
 * at the start matches the empty prefix ("aab" against "c*a*b"), matching a prefix instead of the
 * whole string, and plain backtracking. Lengths go up to 1000 (raised from 20) so recursion without
 * memoization, and any built-in backtracking regex engine, explodes on "aaa...ab" against "a*a*...a*".
 */

import { mulberry32 } from '../../engine/rng.js';

const MAX_LEN = 1000;

/**
 * Reference: bottom-up DP over prefixes, two rows.
 * @param {string} s
 * @param {string} p
 * @returns {boolean}
 */
export function reference(s, p) {
  const m = s.length;
  const n = p.length;
  // prev[j]: the first i - 1 letters of s match the first j pattern characters.
  let prev = new Array(n + 1).fill(false);
  prev[0] = true;
  // The empty string matches a prefix of p only through 'x*' pairs that each take zero letters.
  for (let j = 2; j <= n; j++) prev[j] = p[j - 1] === '*' && prev[j - 2];
  for (let i = 1; i <= m; i++) {
    const cur = new Array(n + 1).fill(false);
    const c = s[i - 1];
    for (let j = 1; j <= n; j++) {
      if (p[j - 1] === '*') {
        const elem = p[j - 2];
        cur[j] = cur[j - 2] || ((elem === '.' || elem === c) && prev[j]);
      } else {
        cur[j] = (p[j - 1] === '.' || p[j - 1] === c) && prev[j - 1];
      }
    }
    prev = cur;
  }
  return prev[n];
}

const pick = (rnd, k) => Math.floor(rnd() * k);

/**
 * A random pattern built to match `s`, starting with '.*': each step consumes a chunk of s as a
 * literal, a '.', a 'c*' run, a '.*' span or an unused 'z*' pair. Kept within MAX_LEN characters.
 */
function patternFor(rnd, s) {
  let p = '.*';
  let i = pick(rnd, 4); // the leading '.*' eats a few letters
  while (i < s.length) {
    // Leave room for a final '.*' and one more literal (the near-miss case appends one).
    if (p.length >= MAX_LEN - 3) {
      p += '.*';
      break;
    }
    const kind = rnd();
    if (kind < 0.3) {
      p += s[i];
      i += 1;
    } else if (kind < 0.45) {
      p += '.';
      i += 1;
    } else if (kind < 0.7) {
      // A run of the same letter, possibly empty: the star must take exactly that many.
      const c = s[i];
      p += `${c}*`;
      while (i < s.length && s[i] === c && rnd() < 0.85) i += 1;
    } else if (kind < 0.9) {
      p += '.*';
      i += pick(rnd, 11);
    } else {
      p += `${'xyz'[pick(rnd, 3)]}*`;
    }
  }
  return p;
}

function randomWord(rnd, n, alphabet) {
  return Array.from({ length: n }, () => alphabet[pick(rnd, alphabet.length)]).join('');
}

const visible = [
  { args: ['aa', 'a'], expected: false, note: 'The pattern has one letter and must cover the whole string, which has two.' },
  { args: ['aa', 'a*'], expected: true, note: '"a*" takes the element a twice.' },
  { args: ['ab', '.*'], expected: true, note: '".*" is zero or more of any letter, so it covers "ab".' },
  { args: ['aab', 'c*a*b'], expected: true, note: '"c*" takes zero c, "a*" takes two a, then b.' },
  { args: ['mississippi', 'mis*is*p*.'], expected: false, note: 'Whatever "mis*is*" takes, the rest of the string is more than one letter and does not start with p, but "p*." covers only p letters and then one letter.' },
];

// Hidden tests: one letter against '.', a trailing star that takes nothing, '.*' that cannot reach a
// final letter, a greedy star that must give one letter back, a near-miss on a long word, then the
// max-size cases. "a"*999 + "b" against "a*" * 500 is false and makes plain backtracking (and a
// backtracking regex engine) try every way to split 999 letters among 500 stars; the same string
// against "a*" * 499 + ".b" is true. "a" * 1000 against ".*a" * 333 + "b" is false and is the classic
// catastrophic shape for a backtracking engine (333 nested '.*' splits). Two random 1000-letter
// strings with '.*'-led patterns built to match, one of them with its last letter changed.
const rndA = mulberry32(1013);
const rndB = mulberry32(1019);
const sA = randomWord(rndA, MAX_LEN, 'ab');
const pA = patternFor(rndA, sA);
const sB = randomWord(rndB, MAX_LEN, 'abc');
// The pattern ends in the literal last letter of sB, and the string's last letter is changed, so
// everything up to the final letter can match and only the last comparison fails.
const pB = patternFor(rndB, sB.slice(0, -1)) + sB[MAX_LEN - 1];
const sBMiss = sB.slice(0, -1) + (sB[MAX_LEN - 1] === 'a' ? 'b' : 'a');
const hiddenArgs = [
  ['a', '.'],
  ['a', 'ab*'],
  ['ab', '.*c'],
  ['aaa', 'a*a'],
  ['mississippi', 'mis*is*ip*.'],
  ['a'.repeat(MAX_LEN - 1) + 'b', 'a*'.repeat(MAX_LEN / 2)],
  ['a'.repeat(MAX_LEN - 1) + 'b', 'a*'.repeat(MAX_LEN / 2 - 1) + '.b'],
  ['a'.repeat(MAX_LEN), '.*a'.repeat(333) + 'b'],
  [sA, pA],
  [sBMiss, pB],
];

const isText = (s) => typeof s === 'string' && s.length >= 1 && s.length <= MAX_LEN && /^[a-z]+$/.test(s);
// Every '*' follows a letter or '.', so the pattern never starts with '*' and has no '**'.
const isPattern = (p) =>
  typeof p === 'string' && p.length >= 1 && p.length <= MAX_LEN && /^([a-z.]\*?)+$/.test(p);

export const problem = {
  id: 'pattern-match',
  title: 'Pattern Match',
  difficulty: 'Hard',
  topics: ['dp'],
  patterns: ['Dynamic Programming', '2D DP', 'Strings'],
  timeLimitMs: 3000,
  argNames: ['s', 'p'],

  // Statement is trusted, author-written HTML. Never interpolate user input into it.
  statementHtml: `
    <p>Given a string <code>s</code> and a pattern <code>p</code>, return <code>true</code> if the
    pattern matches the <strong>whole</strong> string, and <code>false</code> otherwise. The pattern
    is made of:</p>
    <ul>
      <li>a lowercase letter, which matches that letter once,</li>
      <li><code>'.'</code>, which matches any one letter,</li>
      <li><code>'*'</code> after a letter or <code>'.'</code>, which turns that element into zero or
      more copies of it: <code>"a*"</code> matches <code>""</code>, <code>"a"</code>,
      <code>"aa"</code> and so on, and <code>".*"</code> matches any run of letters.</li>
    </ul>
    <p>Write the matcher yourself: solutions must not call a built-in regular expression engine.</p>
  `,
  constraints: [
    '1 <= s.length, p.length <= 1000 (raised from LeetCode\'s 20)',
    's contains only lowercase English letters',
    'p contains only lowercase English letters, \'.\' and \'*\'',
    'Every \'*\' follows a letter or \'.\', so p never starts with \'*\' and never has two stars in a row',
    'Target complexity: O(m * n) time, O(n) extra space',
  ],
  examples: visible.slice(0, 4).map((t) => ({
    input: `s = ${JSON.stringify(t.args[0])}, p = ${JSON.stringify(t.args[1])}`,
    output: String(t.expected),
    explanation: t.note,
  })),

  // Socratic hint ladder, consumed by the AI Mentor (scripted provider today).
  hints: [
    'Is "*" a character on its own, or does it change the element just before it? What should you read together?',
    'If you let each star take as many letters as it can, does "aaa" match "a*a"? What has to happen instead?',
    'For a star pair "x*", what are the only two choices: take no letter, or take one letter and then what?',
    'Each choice leaves a prefix of s and a prefix of p. How many such pairs are there, and can you fill a table of them?',
    'Which prefixes of p can match the empty string, and how does that give you the first row?',
  ],

  // Walkthrough prose, shown after a solve (docs/PROBLEM_FORMAT.md).
  explanationHtml: `
    <h4>Idea</h4>
    <p>Let <code>dp[i][j]</code> say whether the first <code>i</code> letters of <code>s</code> match
    the first <code>j</code> characters of <code>p</code>. Read a star together with the element
    before it. A plain letter or <code>'.'</code> must match <code>s[i-1]</code> and leaves
    <code>dp[i-1][j-1]</code>. A pair <code>x*</code> either takes nothing, <code>dp[i][j-2]</code>,
    or, when <code>x</code> matches <code>s[i-1]</code>, takes that letter and stays available,
    <code>dp[i-1][j]</code>.</p>
    <h4>Why it works</h4>
    <p>Any match uses the last pattern element on a suffix of the string. A star pair takes zero
    letters or at least one; taking one more is the same question with one letter fewer, so two
    choices cover every count. <code>dp[0][0]</code> is true, and <code>dp[0][j]</code> is true only
    when <code>p[j-1]</code> is a star and <code>dp[0][j-2]</code> is true.</p>
    <h4>Complexity</h4>
    <p>O(m * n) time, one cell per prefix pair. Each row reads only the row above, so two rows give
    O(n) space. Backtracking without a table is exponential: <code>"aa...ab"</code> against
    <code>"a*a*...a*"</code> tries every way to share the letters among the stars.</p>
    <h4>Pitfall</h4>
    <p>A greedy star that never gives letters back fails <code>"aaa"</code> against
    <code>"a*a"</code>. Also check the whole string, not a prefix, and remember that
    <code>"c*a*b"</code> matches <code>"aab"</code> because <code>"c*"</code> can be empty.</p>
  `,

  // Neutral signature: starter code and harnesses for all 8 languages are generated from it.
  signature: {
    name: 'isMatch',
    params: [
      { name: 's', type: 'string' },
      { name: 'p', type: 'string' },
    ],
    returns: 'bool',
  },

  /** Exactly 5 visible tests (detailed feedback). */
  visibleTests: visible.map(({ args, expected }) => ({ args, expected })),

  /** Exactly 10 hidden tests (pass/fail only). Expected values come from the reference. */
  hiddenTests: hiddenArgs.map((args) => ({ args, expected: reference(...args) })),

  /**
   * Custom input: two lines, the string and the pattern, each as a JSON string.
   * @param {string} raw
   * @returns {{ ok: true, args: unknown[] } | { ok: false, error: string }}
   */
  parseCustomInput(raw) {
    const lines = raw.trim().split('\n').map((l) => l.trim()).filter(Boolean);
    if (lines.length !== 2) return { ok: false, error: 'Enter two lines, the string and the pattern as JSON strings, for example "aab" and "c*a*b".' };
    let s;
    let p;
    try {
      s = JSON.parse(lines[0]);
      p = JSON.parse(lines[1]);
    } catch {
      return { ok: false, error: 'Both lines must be JSON strings in double quotes.' };
    }
    if (!isText(s)) return { ok: false, error: 's must have 1 to 1000 lowercase English letters.' };
    if (!isPattern(p)) return { ok: false, error: 'p must have 1 to 1000 characters: lowercase letters, \'.\' and \'*\', with every \'*\' right after a letter or \'.\'.' };
    return { ok: true, args: [s, p] };
  },

  /** Custom inputs have no author-provided answer, so the reference supplies it. */
  solveReference: (args) => reference(args[0], args[1]),

  // Growth estimate after Accepted (docs/adr/0004-complexity-feedback.md). n - 1 letters a and a
  // final b against n / 2 pairs "a*": the answer is false, so nothing stops early, every star can
  // take any number of a's, and the table has about n^2 / 2 reachable cells. Plain backtracking is
  // exponential here.
  growth: {
    target: 'n^2',
    n: 's.length = p.length',
    sizes: [250, 500, 1000, 2000, 4000],
    input: (n) => ['a'.repeat(n - 1) + 'b', 'a*'.repeat(n / 2)],
  },
};

export default problem;
