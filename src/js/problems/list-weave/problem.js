/**
 * Problem: List Weave
 *
 * Rearrange a singly linked list L0, L1, ..., Ln into L0, Ln, L1, Ln-1, L2, ...: the front half
 * read forwards, woven with the back half read backwards. The O(1) extra space answer finds the
 * middle with fast and slow pointers, reverses the second half in place, then merges the two
 * halves alternately. Classic bugs: forgetting to cut the first half off (a cycle), an off-by-one
 * middle on even lengths, and the naive "walk to the tail for every node" loop, O(n^2).
 *
 * The rearrangement is in place, but the signature returns the head: function signatures in
 * engine/codegen.js cannot return void (only class methods can), so the judge compares the
 * returned list. The head never changes, so returning it is free.
 *
 * Linked lists cross the worker boundary as arrays ([1,2,3]); engine/adapters.js turns them
 * into ListNode objects for the user's code and back.
 */

import { mulberry32 } from '../../engine/rng.js';
import { linkedList } from '../../engine/growth-inputs.js';

const MAX_N = 100000;
const MIN_VAL = 1;
const MAX_VAL = 1000;

/**
 * Reference on the JSON form: take from the front and the back alternately.
 * @param {number[]} values list values head to tail
 * @returns {number[]}
 */
export function reference(values) {
  const out = [];
  for (let i = 0, j = values.length - 1; i <= j; i++, j--) {
    out.push(values[i]);
    if (i !== j) out.push(values[j]);
  }
  return out;
}

/** Deterministic generators: hidden tests must be identical on every run, or results flake. */
function randomValues(seed, n) {
  const rnd = mulberry32(seed);
  return Array.from({ length: n }, () => MIN_VAL + Math.floor(rnd() * (MAX_VAL - MIN_VAL + 1)));
}

const visible = [
  { args: [[1, 2, 3, 4]], expected: [1, 4, 2, 3], note: 'First, last, second, second to last.' },
  { args: [[1, 2, 3, 4, 5]], expected: [1, 5, 2, 4, 3], note: 'With an odd length the middle node ends the list.' },
  { args: [[7]], expected: [7], note: 'A single node stays where it is.' },
  { args: [[1, 2]], expected: [1, 2], note: 'Two nodes are already woven.' },
  { args: [[10, 20, 30]], expected: [10, 30, 20], note: 'The tail moves to second place.' },
];

// Hidden tests: small even and odd lengths, repeated values (a value-based solution can look
// right), and max-size lists of both parities, where walking to the tail once per node is
// about 5 * 10^9 steps and a recursive weave overflows the call stack.
const hiddenInputs = [
  [1, 2, 3, 4, 5, 6],
  [5, 5, 5, 5],
  [MAX_VAL, MIN_VAL, MAX_VAL],
  [3, 1, 4, 1, 5, 9, 2],
  randomValues(7, 1000),
  randomValues(11, 999),
  randomValues(13, MAX_N),
  randomValues(17, MAX_N - 1),
  Array.from({ length: MAX_N }, (_, i) => (i % MAX_VAL) + 1),
  randomValues(19, 50000),
];

export const problem = {
  id: 'list-weave',
  title: 'List Weave',
  difficulty: 'Medium',
  topics: ['arrays-strings'],
  patterns: ['Linked List', 'Fast & Slow Pointers', 'Reverse Half'],
  timeLimitMs: 2000,
  argNames: ['head'],

  // Statement is trusted, author-written HTML. Never interpolate user input into it.
  statementHtml: `
    <p>You are given the <code>head</code> of a singly linked list whose nodes, in order, are
    <code>L0 -> L1 -> ... -> Ln</code>. Rearrange the nodes so the list reads</p>
    <p><code>L0 -> Ln -> L1 -> Ln-1 -> L2 -> Ln-2 -> ...</code></p>
    <p>That is, take a node from the front, then one from the back, and keep alternating until every
    node is used once. Rewire the existing nodes rather than changing their values, and return the
    head of the rearranged list.</p>
    <p>In the examples a list is written as its values from head to tail, so <code>[1,2,3]</code>
    means <code>1 -> 2 -> 3</code>.</p>
  `,
  constraints: [
    '1 <= number of nodes <= 10^5 (raised from LeetCode\'s 5 * 10^4)',
    '1 <= Node.val <= 1000',
    'Target complexity: O(n) time, O(1) extra space',
  ],
  examples: visible.slice(0, 3).map((t) => ({
    input: `head = ${JSON.stringify(t.args[0])}`,
    output: JSON.stringify(t.expected),
    explanation: t.note,
  })),

  // Socratic hint ladder, consumed by the AI Mentor (scripted provider today).
  hints: [
    'The nodes you need from the back come in reverse order. What structure would hand them to you that way?',
    'Which nodes end up in the first half of the new order, and which in the second? Where does the split fall?',
    'How could you find the middle of the list in a single walk, without counting first?',
    'If the back half were reversed, how would you merge two lists by taking one node from each in turn?',
    'After the split, does the last node of the front half still point somewhere it should not?',
  ],

  // Walkthrough prose, shown after a solve (docs/PROBLEM_FORMAT.md).
  explanationHtml: `
    <h4>Idea</h4>
    <p>Split, reverse, merge. Move <code>slow</code> one step and <code>fast</code> two steps until
    <code>fast</code> runs out: <code>slow</code> is the end of the front half. Cut the list after it,
    reverse the back half in place, then weave the two lists together, one node from each in turn.</p>
    <h4>Why it works</h4>
    <p>The new order takes the front half forwards and the back half backwards. After reversing, the
    back half also reads in the order it is needed, so the weave is a plain alternating merge. The
    front half gets the extra node on an odd length, so the merge stops when the reversed half is
    empty and the middle node stays last.</p>
    <h4>Complexity</h4>
    <p>O(n) time: one walk to the middle, one to reverse, one to merge. O(1) extra space, a few
    pointers. Copying the nodes into an array also takes O(n) time but O(n) space, and walking to the
    tail once per node is O(n^2), about 5 * 10^9 steps at 10^5 nodes.</p>
    <h4>Pitfall</h4>
    <p>Set <code>slow.next</code> to <code>null</code> before merging, or the front half still points
    into the back half and the result has a cycle. A recursive reverse or merge overflows the stack on
    10^5 nodes, so keep every pass iterative.</p>
  `,

  // Neutral signature: starter code and harnesses for all 8 languages are generated from it
  // (src/js/engine/codegen.js). Solutions live in ./solutions, one file per language.
  signature: {
    name: 'reorderList',
    params: [{ name: 'head', type: 'ListNode' }],
    returns: 'ListNode',
  },

  /** Exactly 5 visible tests (detailed feedback). */
  visibleTests: visible.map(({ args, expected }) => ({ args, expected })),

  /** Exactly 10 hidden tests (pass/fail only). Expected values come from the reference. */
  hiddenTests: hiddenInputs.map((values) => ({ args: [values], expected: reference(values) })),

  /**
   * Custom input: the list as a JSON array of values, head first.
   * @param {string} raw
   * @returns {{ ok: true, args: unknown[] } | { ok: false, error: string }}
   */
  parseCustomInput(raw) {
    let values;
    try {
      values = JSON.parse(raw.trim());
    } catch {
      return { ok: false, error: 'Enter the list as a JSON array, for example [1,2,3].' };
    }
    if (!Array.isArray(values)) return { ok: false, error: 'The list must be a JSON array.' };
    if (values.length < 1 || values.length > MAX_N) return { ok: false, error: 'The list needs 1 to 10^5 nodes.' };
    if (!values.every((v) => Number.isInteger(v) && v >= MIN_VAL && v <= MAX_VAL)) {
      return { ok: false, error: 'Values must be integers from 1 to 1000.' };
    }
    return { ok: true, args: [values] };
  },

  /** Custom inputs have no author-provided answer, so the reference supplies it. */
  solveReference: (args) => reference(args[0]),

  // Growth estimate after Accepted (docs/adr/0004-complexity-feedback.md). Any list works:
  // walking to the tail again for every node is n^2.
  growth: {
    target: 'n',
    n: 'number of nodes',
    sizes: [16000, 32000, 64000, 128000, 256000, 512000, 1024000, 2048000, 4096000],
    input: (n, seed) => [linkedList(n, mulberry32(seed), { min: MIN_VAL, max: MAX_VAL })],
  },
};

export default problem;
