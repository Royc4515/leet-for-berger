/**
 * Problem: Wildcard Dictionary (design)
 *
 * Store words and answer searches where '.' stands for any one letter. A trie keeps the work of a
 * search close to the length of the pattern: a letter follows one edge, and only a dot fans out
 * over the children that actually exist. The classic bugs are a dot that matches zero or several
 * letters, a search that commits to the first child at a dot instead of backtracking, returning
 * true for a stored prefix of a longer word, and keeping a plain list of words: 5 * 10^4 words
 * that share a 20-letter beginning, checked by 5 * 10^4 searches, is tens of billions of letter
 * comparisons.
 *
 * Design problems are tested as a sequence of operations: args are [operations, argumentLists]
 * and the expected value lists every operation's result (null for the constructor and void calls).
 */

import { mulberry32 } from '../../engine/rng.js';

const MAX_CALLS = 100000;
const MAX_LEN = 25;
const MAX_DOTS = 2;

/**
 * Reference simulation: a trie of Map nodes; `end` marks nodes where an added word stops. A search
 * walks letters directly and branches over every existing child at a dot.
 * @param {string[]} ops operation names, ops[0] === 'WordDictionary'
 * @param {string[][]} args argument list per operation
 * @returns {(boolean|null)[]}
 */
export function reference(ops, args) {
  const root = { next: new Map(), end: false };
  const match = (node, s, i) => {
    for (; i < s.length; i++) {
      const c = s[i];
      if (c === '.') {
        for (const child of node.next.values()) if (match(child, s, i + 1)) return true;
        return false;
      }
      node = node.next.get(c);
      if (!node) return false;
    }
    return node.end;
  };
  return ops.map((op, i) => {
    const s = args[i][0];
    if (op === 'addWord') {
      let node = root;
      for (const c of s) {
        if (!node.next.has(c)) node.next.set(c, { next: new Map(), end: false });
        node = node.next.get(c);
      }
      node.end = true;
      return null;
    }
    if (op === 'search') return match(root, s, 0);
    return null; // constructor
  });
}

function randomWord(rnd, len, letters) {
  let s = '';
  for (let i = 0; i < len; i++) s += letters[Math.floor(rnd() * letters.length)];
  return s;
}

/** Replaces up to `dots` distinct positions in [from, to) of s with '.'. */
function withDots(rnd, s, dots, from = 0, to = s.length) {
  const chars = s.split('');
  const hi = Math.min(to, s.length);
  for (let k = 0; k < dots && hi > from; k++) chars[from + Math.floor(rnd() * (hi - from))] = '.';
  return chars.join('');
}

/** A stored word, a prefix of one, or one with a letter changed or appended; then 0 to 2 dots. */
function nearMiss(rnd, added, letters) {
  let w = added[Math.floor(rnd() * added.length)];
  const r = rnd();
  if (r < 0.15 && w.length > 1) w = w.slice(0, 1 + Math.floor(rnd() * (w.length - 1)));
  else if (r < 0.3 && w.length < MAX_LEN) w += letters[Math.floor(rnd() * letters.length)];
  else if (r < 0.55) {
    const at = Math.floor(rnd() * w.length);
    w = w.slice(0, at) + letters[Math.floor(rnd() * letters.length)] + w.slice(at + 1);
  }
  return withDots(rnd, w, Math.floor(rnd() * (MAX_DOTS + 1)));
}

/**
 * Seeded session: `adds` words from wordOf(rnd), then `queries` searches from queryOf(rnd, added).
 * With `mixed`, every call after the first add is an add or a search with equal odds, so searches
 * run against a dictionary that is still growing.
 */
function session(seed, adds, queries, wordOf, queryOf, mixed = false) {
  const rnd = mulberry32(seed);
  const ops = ['WordDictionary'];
  const args = [[]];
  const added = [];
  const add = () => {
    const w = wordOf(rnd);
    added.push(w);
    ops.push('addWord');
    args.push([w]);
  };
  const search = () => {
    ops.push('search');
    args.push([queryOf(rnd, added)]);
  };
  if (mixed) {
    add();
    let a = adds - 1;
    let q = queries;
    while (a + q > 0) {
      if (q === 0 || (a > 0 && rnd() < a / (a + q))) {
        add();
        a--;
      } else {
        search();
        q--;
      }
    }
  } else {
    for (let k = 0; k < adds; k++) add();
    for (let k = 0; k < queries; k++) search();
  }
  return [ops, args];
}

/**
 * Words share one of three 20-letter beginnings and end in `tail` letters from a-j; searches put 1
 * or 2 dots inside the shared beginning. A trie walks one path (three at depth 0), but scanning a
 * list compares about 20 letters with every word that shares the beginning.
 */
function sharedStemSession(seed, adds, queries, tail = 5) {
  const stemRnd = mulberry32(seed + 1000);
  const ALPHA = 'abcdefghijklmnopqrstuvwxyz';
  const stems = [0, 1, 2].map(() => randomWord(stemRnd, 20, ALPHA));
  return session(
    seed,
    adds,
    queries,
    (rnd) => stems[Math.floor(rnd() * 3)] + randomWord(rnd, tail, 'abcdefghij'),
    (rnd, added) => {
      let w = added[Math.floor(rnd() * added.length)];
      // About half the searches change a tail letter, so most of those miss.
      if (rnd() < 0.5) {
        const at = 20 + Math.floor(rnd() * tail);
        w = w.slice(0, at) + 'abcdefghijk'[Math.floor(rnd() * 11)] + w.slice(at + 1);
      }
      return withDots(rnd, w, 1 + Math.floor(rnd() * MAX_DOTS), 0, 20);
    },
  );
}

const visible = [
  {
    args: [
      ['WordDictionary', 'addWord', 'addWord', 'addWord', 'search', 'search', 'search', 'search'],
      [[], ['bad'], ['dad'], ['mad'], ['pad'], ['bad'], ['.ad'], ['b..']],
    ],
    expected: [null, null, null, null, false, true, true, true],
    note: '"pad" was never added. ".ad" matches "bad", and "b.." matches "bad" too.',
  },
  {
    args: [['WordDictionary', 'search', 'addWord', 'search'], [[], ['.'], ['a'], ['.']]],
    expected: [null, false, null, true],
    note: 'An empty dictionary matches nothing; after adding "a", "." matches it.',
  },
  {
    args: [
      ['WordDictionary', 'addWord', 'search', 'search', 'search', 'search'],
      [[], ['abc'], ['a.c'], ['ab.'], ['a.'], ['abc.']],
    ],
    expected: [null, null, true, true, false, false],
    note: 'A dot stands for exactly one letter: never zero letters, never two.',
  },
  {
    args: [
      ['WordDictionary', 'addWord', 'addWord', 'search', 'search', 'search'],
      [[], ['abc'], ['xbd'], ['.bd'], ['.bc'], ['.be']],
    ],
    expected: [null, null, null, true, true, false],
    note: 'At a dot, the first child that fits so far may fail later, so the search must try the others.',
  },
  {
    args: [
      ['WordDictionary', 'addWord', 'search', 'search', 'search'],
      [[], ['apple'], ['app'], ['appl.'], ['..ple']],
    ],
    expected: [null, null, false, true, true],
    note: '"app" is only the beginning of a stored word, not a word itself.',
  },
];

// Hidden tests: a word stored after a longer one that contains it, two dots across sibling
// branches, a prefix of a stored word with dots, a search for a longer pattern, random sessions
// with near-miss patterns, and at max size 5 * 10^4 words sharing 20-letter beginnings with
// 5 * 10^4 dotted searches (a list of words is tens of billions of letter comparisons),
// 5 * 10^4 random 25-letter words over 'ab' with 5 * 10^4 near-miss searches, searches mixed
// with adds, and two leading dots over a dense dictionary.
const hiddenArgs = [
  [
    ['WordDictionary', 'addWord', 'search', 'addWord', 'search', 'search'],
    [[], ['interview'], ['inter'], ['inter'], ['int.r'], ['inte.vie.']],
  ],
  [
    ['WordDictionary', 'addWord', 'addWord', 'addWord', 'search', 'search', 'search', 'search'],
    [[], ['cat'], ['cot'], ['cut'], ['c..'], ['.o.'], ['..g'], ['c.t']],
  ],
  [
    ['WordDictionary', 'addWord', 'addWord', 'search', 'search', 'search', 'search'],
    [[], ['a'], ['b'], ['.'], ['c'], ['..'], ['b']],
  ],
  [
    ['WordDictionary', 'addWord', 'addWord', 'search', 'search', 'search'],
    [[], ['zzzz'], ['zz'], ['z.'], ['z..'], ['..zz']],
  ],
  session(3, 40, 300, (rnd) => randomWord(rnd, 1 + Math.floor(rnd() * 4), 'ab'), (rnd, a) => nearMiss(rnd, a, 'ab')),
  session(5, 3000, 5000, (rnd) => randomWord(rnd, 1 + Math.floor(rnd() * 8), 'abcd'), (rnd, a) => nearMiss(rnd, a, 'abcd')),
  sharedStemSession(7, 50000, 50000),
  session(11, 10000, 10000, (rnd) => randomWord(rnd, 3 + Math.floor(rnd() * 10), 'abcde'), (rnd, a) => nearMiss(rnd, a, 'abcde'), true),
  session(13, 50000, 50000, (rnd) => randomWord(rnd, MAX_LEN, 'ab'), (rnd, a) => nearMiss(rnd, a, 'ab')),
  session(
    17,
    2000,
    3000,
    (rnd) => randomWord(rnd, 3 + Math.floor(rnd() * 4), 'abcdefghijklmnopqrstuvwxyz'),
    (rnd, a) => '..' + nearMiss(rnd, a, 'abcdefghijklmnopqrstuvwxyz').replace(/\./g, 'q').slice(2),
  ),
];

const isWord = (s) => typeof s === 'string' && s.length >= 1 && s.length <= MAX_LEN && /^[a-z]+$/.test(s);
const isPattern = (s) =>
  typeof s === 'string' && s.length >= 1 && s.length <= MAX_LEN && /^[a-z.]+$/.test(s) && s.split('.').length - 1 <= MAX_DOTS;

export const problem = {
  id: 'wildcard-dictionary',
  title: 'Wildcard Dictionary',
  difficulty: 'Medium',
  topics: ['trees'],
  patterns: ['Design', 'Trie', 'DFS'],
  timeLimitMs: 4000,
  argNames: ['operations', 'arguments'],

  // Statement is trusted, author-written HTML. Never interpolate user input into it.
  statementHtml: `
    <p>Build a dictionary that stores words and finds them again, where a search pattern may use
    <code>.</code> as a wildcard for any one letter. Implement <code>WordDictionary</code>:</p>
    <ul>
      <li><code>WordDictionary()</code> creates an empty dictionary.</li>
      <li><code>addWord(word)</code> stores <code>word</code>.</li>
      <li><code>search(word)</code> returns <code>true</code> if some stored word matches
      <code>word</code>, and <code>false</code> otherwise. A stored word matches when it has the
      same length and every letter equals the pattern's letter at that position, where a
      <code>.</code> in the pattern accepts any letter.</li>
    </ul>
    <p>A <code>.</code> always stands for exactly one letter, so <code>"a."</code> does not match
    <code>"a"</code> or <code>"abc"</code>.</p>
    <p>A test is a sequence of calls: the first list names the operations, the second gives each
    call's arguments, and the output lists each call's result (<code>null</code> for the
    constructor and for calls that return nothing).</p>
  `,
  constraints: [
    '1 <= word.length <= 25',
    'word in addWord consists of lowercase English letters',
    'word in search consists of lowercase English letters and \'.\', with at most 2 dots',
    'At most 10^5 calls to addWord and search in total (raised from LeetCode\'s 10^4)',
    'Target complexity: O(word.length) per addWord; per search, O(word.length) times the branches the dots open (at most 26^2)',
  ],
  examples: visible.slice(0, 2).map((t) => ({
    input: `operations = ${JSON.stringify(t.args[0])}\narguments = ${JSON.stringify(t.args[1])}`,
    output: JSON.stringify(t.expected),
    explanation: t.note,
  })),

  // Socratic hint ladder, consumed by the AI Mentor (scripted provider today).
  hints: [
    'Without wildcards, which structure answers "was this exact word stored?" by walking only the letters of the query?',
    'In a tree of letters, a normal letter tells you exactly which child to follow. What does a dot tell you?',
    'If a dot could be any of several existing children, and the first one you try dead-ends later, what should happen next?',
    'When the pattern runs out, you are at some node. What must be true of that node for the search to succeed?',
  ],

  // Walkthrough prose, shown after a solve (docs/PROBLEM_FORMAT.md).
  explanationHtml: `
    <h4>Idea</h4>
    <p>Store words in a trie: each node is a prefix, each edge a letter, and a mark on a node says
    a stored word ends there. Search the pattern with a depth-first walk: a letter follows its one
    edge, and a dot tries every child that exists.</p>
    <h4>Why it works</h4>
    <p>A stored word matches the pattern exactly when its path from the root agrees with the
    pattern letter by letter, with any letter allowed under a dot, and ends on a marked node. The
    walk explores precisely those paths, and it backtracks out of a child that fails later, so it
    finds a match whenever one exists.</p>
    <h4>Complexity</h4>
    <p><code>addWord</code> is O(L) for a word of length L. A search without dots is O(L); each dot
    multiplies the paths by at most 26, so with at most 2 dots a search is O(26^2 * L) in the worst
    case and usually far less, since only existing children are tried. Space is O(total added
    length) nodes.</p>
    <h4>Pitfall</h4>
    <p>Two classic slips: stopping at the first child under a dot instead of trying the rest
    (<code>".bd"</code> with <code>"abc"</code> and <code>"xbd"</code> stored), and returning
    <code>true</code> when the walk ends on an unmarked node, the beginning of a longer word.</p>
  `,

  // Neutral class signature: starter code and harnesses for all 8 languages are generated from it.
  signature: {
    kind: 'class',
    name: 'WordDictionary',
    constructor: { params: [] },
    methods: [
      { name: 'addWord', params: [{ name: 'word', type: 'string' }], returns: 'void' },
      { name: 'search', params: [{ name: 'word', type: 'string' }], returns: 'bool' },
    ],
  },

  /** Exactly 5 visible tests (detailed feedback). */
  visibleTests: visible.map(({ args, expected }) => ({ args, expected })),

  /** Exactly 10 hidden tests (pass/fail only). Expected values come from the reference. */
  hiddenTests: hiddenArgs.map((args) => ({ args, expected: reference(...args) })),

  /**
   * Custom input: two JSON lines, the operations and then the argument lists.
   * @param {string} raw
   * @returns {{ ok: true, args: unknown[] } | { ok: false, error: string }}
   */
  parseCustomInput(raw) {
    const lines = raw.trim().split('\n').map((l) => l.trim()).filter(Boolean);
    if (lines.length !== 2) return { ok: false, error: 'Enter two lines: the operations, then the argument lists (both JSON arrays).' };
    let ops;
    let args;
    try {
      ops = JSON.parse(lines[0]);
      args = JSON.parse(lines[1]);
    } catch {
      return { ok: false, error: 'Both lines must be valid JSON arrays.' };
    }
    if (!Array.isArray(ops) || !Array.isArray(args) || ops.length !== args.length) return { ok: false, error: 'Operations and arguments must be arrays of the same length.' };
    if (ops[0] !== 'WordDictionary' || !Array.isArray(args[0]) || args[0].length !== 0) return { ok: false, error: 'The first call must be "WordDictionary" with no arguments.' };
    if (ops.length - 1 > MAX_CALLS) return { ok: false, error: 'At most 10^5 calls to addWord and search.' };
    for (let i = 1; i < ops.length; i++) {
      const a = args[i];
      if (ops[i] === 'addWord') {
        if (!Array.isArray(a) || a.length !== 1 || !isWord(a[0])) return { ok: false, error: `addWord takes one string of 1 to 25 lowercase letters (call ${i}).` };
      } else if (ops[i] === 'search') {
        if (!Array.isArray(a) || a.length !== 1 || !isPattern(a[0])) {
          return { ok: false, error: `search takes one string of 1 to 25 lowercase letters and at most 2 dots (call ${i}).` };
        }
      } else {
        return { ok: false, error: `Unknown operation "${ops[i]}".` };
      }
    }
    return { ok: true, args: [ops, args] };
  },

  /** Custom inputs have no author-provided answer, so the reference supplies it. */
  solveReference: (args) => reference(args[0], args[1]),

  // Growth estimate (ADR 0004): n = calls, half adds and half dotted searches over words that
  // share 20-letter beginnings, so a list scan grows with n^2 while the trie stays linear. Tails of
  // 3 letters cap the trie at a few thousand nodes: with 5-letter tails every add allocates new
  // nodes, and garbage collection bends the timing upward past about 10^4 calls.
  growth: {
    target: 'n',
    n: 'number of calls',
    sizes: [1000, 2000, 4000, 8000, 16000, 32000, 64000, 128000, 256000],
    input: (n, seed) => sharedStemSession(seed, Math.floor(n / 2), Math.ceil(n / 2), 3),
  },
};

export default problem;
