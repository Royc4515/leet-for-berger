/**
 * Problem: Palindrome Cuts
 *
 * Every way to cut a string into pieces that are all palindromes. Backtracking over the position
 * of the next cut, with a precomputed palindrome table so each piece is checked in O(1). A string
 * of n equal letters has 2^(n-1) such partitions, so the work is O(2^n * n) whatever the method;
 * the point is generating each exactly once and never extending a non-palindromic piece.
 *
 * The output order is fixed so judging is exact: a left-to-right search that tries the shortest
 * next piece first. Two partitions first differ at a piece that starts at the same position in
 * both, where one piece is a prefix of the other, so this is also plain lexicographic order of the
 * lists of strings.
 */

import { mulberry32 } from '../../engine/rng.js';

const MAX_N = 16;

/**
 * Reference: palindrome table, then depth-first search that tries the shortest next piece first.
 * @param {string} s lowercase letters
 * @returns {string[][]}
 */
export function reference(s) {
  const n = s.length;
  // pal[i][j]: s[i..j] reads the same both ways; filled from the right so pal[i + 1] is ready.
  const pal = Array.from({ length: n }, () => new Array(n).fill(false));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = i; j < n; j++) pal[i][j] = s[i] === s[j] && (j - i < 2 || pal[i + 1][j - 1]);
  }
  const out = [];
  const path = [];
  const dfs = (start) => {
    if (start === n) {
      out.push([...path]);
      return;
    }
    for (let end = start; end < n; end++) {
      if (!pal[start][end]) continue;
      path.push(s.slice(start, end + 1));
      dfs(end + 1);
      path.pop();
    }
  };
  dfs(0);
  return out;
}

/** A seeded string of n letters drawn from the first k letters of the alphabet. */
function randomString(seed, n, k) {
  const rnd = mulberry32(seed);
  let s = '';
  for (let i = 0; i < n; i++) s += String.fromCharCode(97 + Math.floor(rnd() * k));
  return s;
}

const visible = [
  { args: ['aab'], expected: [['a', 'a', 'b'], ['aa', 'b']], note: 'The shorter first piece "a" comes before "aa".' },
  { args: ['a'], expected: [['a']], note: 'A single letter is a palindrome on its own.' },
  { args: ['aba'], expected: [['a', 'b', 'a'], ['aba']], note: 'The whole string can be one piece.' },
  { args: ['ab'], expected: [['a', 'b']], note: 'Cutting into single letters always works, so the answer is never empty.' },
  {
    args: ['aaa'],
    expected: [['a', 'a', 'a'], ['a', 'aa'], ['aa', 'a'], ['aaa']],
    note: 'At the first piece where two answers differ, the shorter piece comes first.',
  },
];

// Hidden tests: a palindrome with nested centers, a string with no piece longer than one letter,
// a near miss where the last letter breaks the run, and the largest outputs (16 equal letters give
// 2^15 = 32768 partitions; random strings over few letters give many short palindromes).
const hiddenArgs = [
  ['z'],
  ['racecar'],
  ['abcdefghijklmnop'],
  ['abbaabba'],
  [randomString(7, 12, 2)],
  [randomString(11, 14, 3)],
  ['aaaaaaaaaaaaaaab'],
  ['a'.repeat(MAX_N)],
  [randomString(13, MAX_N, 2)],
  ['abababababababab'],
];

export const problem = {
  id: 'palindrome-cuts',
  title: 'Palindrome Cuts',
  difficulty: 'Medium',
  topics: ['arrays-strings'],
  patterns: ['Backtracking', 'Palindrome Table'],
  timeLimitMs: 3000,
  argNames: ['s'],

  // Statement is trusted, author-written HTML. Never interpolate user input into it.
  statementHtml: `
    <p>Given a string <code>s</code>, cut it into one or more consecutive pieces so that every piece
    is a <em>palindrome</em> (reads the same forwards and backwards). Return every such way to cut
    <code>s</code>, each as the list of its pieces from left to right.</p>
    <p>The order is fixed: list the answers in the order a left-to-right search produces when it
    tries the shortest next piece first. In other words, compare two answers piece by piece; at the
    first piece where they differ, the answer whose piece is shorter comes first. So for
    <code>"aaa"</code>, <code>["a","a","a"]</code> comes before <code>["a","aa"]</code>, which comes
    before <code>["aa","a"]</code>.</p>
  `,
  constraints: [
    '1 <= s.length <= 16',
    's consists of lowercase English letters',
    'Answers ordered by piece lengths: at the first differing piece, the shorter piece comes first',
    'Target complexity: O(2^n * n) time, the size of the output',
  ],
  examples: visible.slice(0, 3).map((t) => ({
    input: `s = ${JSON.stringify(t.args[0])}`,
    output: JSON.stringify(t.expected),
    explanation: t.note,
  })),

  // Socratic hint ladder, consumed by the AI Mentor (scripted provider today).
  hints: [
    'Once you choose the first piece, what is left to solve?',
    'Which first pieces are allowed? How many candidates are there for a string of length n?',
    'If the search tries the shortest first piece before longer ones, in what order do the finished answers come out?',
    'You will ask "is s[i..j] a palindrome?" many times. Can you answer every such question once, up front?',
    'How does knowing whether s[i+1..j-1] is a palindrome help with s[i..j]?',
  ],

  // Walkthrough prose, shown after a solve (docs/PROBLEM_FORMAT.md).
  explanationHtml: `
    <h4>Idea</h4>
    <p>First fill a table where <code>pal[i][j]</code> says whether <code>s[i..j]</code> is a
    palindrome: it is when the end letters match and the inside <code>pal[i+1][j-1]</code> is one.
    Then search from position 0: try every palindromic piece starting here, shortest first, recurse
    on the rest, and record the pieces when the search reaches the end of the string.</p>
    <h4>Why it works</h4>
    <p>Each valid way to cut is one sequence of choices, so the search finds it exactly once, and it
    never extends a piece that is not a palindrome. Trying shorter pieces first emits the answers in
    the required order.</p>
    <h4>Complexity</h4>
    <p>O(n^2) for the table, then O(2^n * n) for the search: a string of equal letters has 2^(n-1)
    answers of total length n each, and copying them is the output itself.</p>
    <h4>Pitfall</h4>
    <p>Record a copy of the current pieces, not the working list, or every answer ends up as the same
    emptied list. And fill the table from the right, so <code>pal[i+1][j-1]</code> is ready before
    <code>pal[i][j]</code> reads it.</p>
  `,

  // Neutral signature: starter code and harnesses for all 8 languages are generated from it.
  signature: {
    name: 'partition',
    params: [{ name: 's', type: 'string' }],
    returns: 'string[][]',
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
      return { ok: false, error: 'Enter s as a JSON string, for example "aab".' };
    }
    if (typeof s !== 'string' || s.length < 1 || s.length > MAX_N) return { ok: false, error: 's must be a string of 1 to 16 characters.' };
    if (!/^[a-z]+$/.test(s)) return { ok: false, error: 's may only contain lowercase letters a to z.' };
    return { ok: true, args: [s] };
  },

  /** Custom inputs have no author-provided answer, so the reference supplies it. */
  solveReference: (args) => reference(args[0]),
};

export default problem;
