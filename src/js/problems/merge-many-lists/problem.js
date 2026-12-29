/**
 * Problem: Merge Many Lists
 *
 * Merge k sorted linked lists into one sorted list. Two optimal approaches: a min-heap holding
 * the current head of every list (O(N log k)), or merging lists in pairs, round after round
 * (also O(N log k)). The classic slow answer merges the lists one by one into a growing result,
 * which re-walks the result k times: O(N * k), about 10^9 steps with 10^4 lists of 20 nodes.
 * The classic bugs are empty lists inside the input (null heads) and an empty input.
 *
 * Linked lists cross the worker boundary as arrays ([1,4,5]); engine/adapters.js turns them
 * into ListNode objects for the user's code and back.
 */

import { mulberry32 } from '../../engine/rng.js';
import { linkedList } from '../../engine/growth-inputs.js';

const MAX_K = 10000;
const MAX_TOTAL = 200000;
const MAX_ABS = 10000;

/**
 * Reference on the JSON form: merge in pairs, round after round, so the cost is O(N log k).
 * @param {number[][]} lists each list's values head to tail, sorted ascending
 * @returns {number[]}
 */
export function reference(lists) {
  if (lists.length === 0) return [];
  let round = lists;
  while (round.length > 1) {
    const next = [];
    for (let i = 0; i < round.length; i += 2) {
      const a = round[i];
      const b = round[i + 1] ?? [];
      const out = [];
      let x = 0;
      let y = 0;
      while (x < a.length || y < b.length) {
        if (y >= b.length || (x < a.length && a[x] <= b[y])) out.push(a[x++]);
        else out.push(b[y++]);
      }
      next.push(out);
    }
    round = next;
  }
  return round[0];
}

/** `k` sorted lists with lengths from `lengthOf(i, rnd)` and values in [lo, hi]. */
function randomLists(seed, k, lengthOf, lo = -MAX_ABS, hi = MAX_ABS) {
  const rnd = mulberry32(seed);
  return Array.from({ length: k }, (_, i) =>
    Array.from({ length: lengthOf(i, rnd) }, () => lo + Math.floor(rnd() * (hi - lo + 1))).sort((x, y) => x - y),
  );
}

const visible = [
  { args: [[[1, 4, 5], [1, 3, 4], [2, 6]]], expected: [1, 1, 2, 3, 4, 4, 5, 6], note: 'Take the smallest head each time; equal values may come in either order.' },
  { args: [[]], expected: [], note: 'No lists at all: the result is empty.' },
  { args: [[[]]], expected: [], note: 'One empty list: still empty.' },
  { args: [[[], [-3, 0], []]], expected: [-3, 0], note: 'Empty lists among the input are skipped.' },
  { args: [[[5], [1], [3]]], expected: [1, 3, 5], note: 'Single-node lists out of order.' },
];

// Hidden tests: one list only, many duplicates across lists, one long list among short ones,
// lists that do not overlap at all, and at max size 10^4 lists of 20 nodes (one-by-one merging
// re-walks a result of up to 2 * 10^5 nodes 10^4 times), two lists of 10^5, and 10^4 lists of
// random lengths, many of them empty, plus 1000 lists of heavy duplicates.
const hiddenArgs = [
  [[[-2, -2, 7]]],
  [[[1, 1, 1], [1, 1], [1]]],
  [[[0], [], [], [], [-1]]],
  [[[10, 20, 30], [1, 2, 3], [4, 5, 6]]],
  [randomLists(3, 5, (i) => (i === 2 ? 300 : 3), -50, 50)],
  [randomLists(5, 200, (_, rnd) => Math.floor(rnd() * 30), -100, 100)],
  [randomLists(7, MAX_K, () => 20)],
  [randomLists(11, 2, () => 100000)],
  [randomLists(13, MAX_K, (_, rnd) => (rnd() < 0.5 ? 0 : Math.floor(rnd() * 40)))],
  [randomLists(17, 1000, () => 20, -5, 5)],
];

const isSortedList = (l) => Array.isArray(l) && l.every((v, i) => Number.isInteger(v) && Math.abs(v) <= MAX_ABS && (i === 0 || l[i - 1] <= v));

export const problem = {
  id: 'merge-many-lists',
  title: 'Merge Many Lists',
  difficulty: 'Hard',
  topics: ['arrays-strings'],
  patterns: ['Linked List', 'Heap', 'Divide and Conquer'],
  timeLimitMs: 3000,
  argNames: ['lists'],

  // Statement is trusted, author-written HTML. Never interpolate user input into it.
  statementHtml: `
    <p>You are given an array <code>lists</code> of <code>k</code> linked lists, each sorted in
    ascending order. Merge them into one sorted linked list and return its head.</p>
    <p>Any of the lists may be empty, and <code>lists</code> itself may be empty. Reuse the
    existing nodes.</p>
    <p>In the examples a list is written as its values from head to tail, so <code>[1,4,5]</code>
    means <code>1 -> 4 -> 5</code>, and <code>[]</code> is an empty list.</p>
  `,
  constraints: [
    '0 <= k <= 10^4',
    '0 <= lists[i].length, and the total number of nodes is at most 2 * 10^5',
    '-10^4 <= Node.val <= 10^4',
    'Each lists[i] is sorted in ascending order',
    'Target complexity: O(N log k) for N nodes in total',
  ],
  examples: visible.slice(0, 3).map((t) => ({
    input: `lists = ${JSON.stringify(t.args[0])}`,
    output: JSON.stringify(t.expected),
    explanation: t.note,
  })),

  // Socratic hint ladder, consumed by the AI Mentor (scripted provider today).
  hints: [
    'You know how to merge two sorted lists. If you merge the lists one after another into one growing result, how many times is each early node walked over?',
    'At any moment, the next node of the answer is the head of one of the k lists. Which one, and how do you find it quickly?',
    'Which structure hands you the smallest of k values and accepts a replacement in O(log k)?',
    'Alternatively, pair the lists up and merge each pair. How many rounds until one list is left?',
    'What should your code do with a list that is empty from the start?',
  ],

  // Walkthrough prose, shown after a solve (docs/PROBLEM_FORMAT.md).
  explanationHtml: `
    <h4>Idea</h4>
    <p>The next node of the result is always the smallest of the <code>k</code> current heads. A
    min-heap of those heads hands it over in O(log k); after taking a node, push its successor.
    The JavaScript solution reaches the same bound by merging the lists in pairs, round after
    round.</p>
    <h4>Why it works</h4>
    <p>Each list is sorted, so its smallest remaining node is its head, and the smallest node overall
    is the smallest head. The heap always holds exactly one head per non-empty list. In the pairwise
    version each round is a set of ordinary two-list merges and halves the number of lists.</p>
    <h4>Complexity</h4>
    <p>O(N log k) time for N nodes: each node enters and leaves a heap of size at most k, or takes
    part in log k merge rounds. O(k) extra space for the heap. Folding the lists one by one into a
    growing result is O(N * k).</p>
    <h4>Pitfall</h4>
    <p>Empty lists inside <code>lists</code> are <code>null</code> heads and must never enter the
    heap, and an empty <code>lists</code> returns an empty list. In Python, add the list index to
    each heap entry so equal values never fall through to comparing nodes.</p>
    <h4>Brute force first</h4>
    <p>Fold the lists one by one into a growing result with a two-list merge. Each merge is correct, but
    early nodes are walked again on every later merge, so the cost is O(N * k): with 10^4 lists of 20 nodes
    that is about 10^9 node visits. Scanning all <code>k</code> heads for the smallest at every step is
    also O(N * k), about 2 * 10^9. Dumping every value into an array and sorting is O(N log N), fast enough
    here, but it allocates new nodes instead of reusing them.</p>
    <h4>Trace</h4>
    <p>On <code>lists = [[1,4,5],[1,3,4],[2,6]]</code>, merging in pairs round after round:</p>
    <table class="trace" data-case="1">
      <thead><tr><th>round</th><th>pair</th><th>merged</th></tr></thead>
      <tbody>
        <tr><td>1</td><td>[1,4,5] + [1,3,4]</td><td>[1,1,3,4,4,5]</td></tr>
        <tr><td>1</td><td>[2,6] + nothing</td><td>[2,6]</td></tr>
        <tr><td>2</td><td>[1,1,3,4,4,5] + [2,6]</td><td>[1,1,2,3,4,4,5,6]</td></tr>
      </tbody>
    </table>
    <p>One list is left after 2 rounds, about log2 of 3, and it is <code>[1,1,2,3,4,4,5,6]</code>.</p>
    <h4>Follow-ups</h4>
    <ul>
      <li>The lists are streams too large for memory: the heap version needs only the <code>k</code>
      current heads at a time.</li>
      <li>Heap or pairs: both O(N log k); the heap uses O(k) extra space and works on streams, the
      iterative pairwise merge needs O(1) extra space on linked lists.</li>
      <li>Find the <code>m</code>-th smallest across all lists: the same heap, stopping after
      <code>m</code> pops.</li>
    </ul>
    <h4>What interviewers look for</h4>
    <p>Pricing the one-by-one fold at O(N * k) before improving it, a clear argument for N log k, and care
    with empty lists and equal values in the heap. Knowing both the heap and the pairwise version is a
    strong signal.</p>
  `,

  // Neutral signature: starter code and harnesses for all 8 languages are generated from it.
  signature: {
    name: 'mergeKLists',
    params: [{ name: 'lists', type: 'ListNode[]' }],
    returns: 'ListNode',
  },

  /** Exactly 5 visible tests (detailed feedback). */
  visibleTests: visible.map(({ args, expected }) => ({ args, expected })),

  /** Exactly 10 hidden tests (pass/fail only). Expected values come from the reference. */
  hiddenTests: hiddenArgs.map((args) => ({ args, expected: reference(...args) })),

  /**
   * Custom input: the lists as one JSON array of arrays, for example [[1,4,5],[1,3,4]].
   * @param {string} raw
   * @returns {{ ok: true, args: unknown[] } | { ok: false, error: string }}
   */
  parseCustomInput(raw) {
    let lists;
    try {
      lists = JSON.parse(raw.trim());
    } catch {
      return { ok: false, error: 'Enter the lists as a JSON array of arrays, for example [[1,4,5],[1,3,4]].' };
    }
    if (!Array.isArray(lists) || lists.length > MAX_K) return { ok: false, error: 'Enter at most 10^4 lists as a JSON array of arrays.' };
    if (!lists.every(isSortedList)) return { ok: false, error: 'Each list must be an array of integers from -10^4 to 10^4 in ascending order.' };
    if (lists.reduce((t, l) => t + l.length, 0) > MAX_TOTAL) return { ok: false, error: 'At most 2 * 10^5 nodes in total.' };
    return { ok: true, args: [lists] };
  },

  /** Custom inputs have no author-provided answer, so the reference supplies it. */
  solveReference: (args) => reference(args[0]),

  // Growth estimate after Accepted (docs/adr/0004-complexity-feedback.md). n nodes in n / 32 sorted
  // lists of 32: k grows with n, so merging the lists one by one into a growing result is
  // N * k = n^2 / 32, and scanning all heads for the smallest is the same, while a heap or
  // pairwise rounds stay at N log k.
  growth: {
    target: 'n log n',
    n: 'total number of nodes (k = n / 32 lists)',
    sizes: [4000, 8000, 16000, 32000, 64000, 128000, 256000, 512000],
    input: (n, seed) => {
      const rnd = mulberry32(seed);
      return [Array.from({ length: Math.max(1, Math.floor(n / 32)) }, () => linkedList(32, rnd, { min: -MAX_ABS, max: MAX_ABS, sorted: true }))];
    },
  },
};

export default problem;
