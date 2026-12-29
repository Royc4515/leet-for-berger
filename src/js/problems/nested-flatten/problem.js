/**
 * Problem: Nested Flattener (design)
 *
 * An iterator that hands out the integers of an arbitrarily nested list in order. The canonical
 * "turn a recursion into an explicit stack" design problem: the same lazy stack powers tree
 * iterators, file walkers and pagination over nested data.
 *
 * The constructor takes NestedInteger[], LeetCode's interface (isInteger, getInteger, getList),
 * written in tests as nested arrays. A test is a sequence of calls like any design problem, so it
 * can call hasNext several times in a row, which a plain "drain the iterator" loop never does.
 */

import { mulberry32 } from '../../engine/rng.js';
import { checkNestedList } from '../../engine/structures.js';
import { randInt } from '../../engine/growth-inputs.js';

const MAX_INTS = 50000;
const MAX_V = 1000000;
const MAX_DEPTH = 50;
const MAX_CALLS = 2 * MAX_INTS + 2;

/** All integers of a nested list, left to right. Iterative, so depth never matters here. */
export function flatten(list) {
  const out = [];
  const stack = [[list, 0]];
  while (stack.length) {
    const top = stack[stack.length - 1];
    if (top[1] === top[0].length) {
      stack.pop();
      continue;
    }
    const x = top[0][top[1]++];
    if (Array.isArray(x)) stack.push([x, 0]);
    else out.push(x);
  }
  return out;
}

/**
 * Reference simulation.
 * @param {string[]} ops operation names, ops[0] === 'NestedIterator'
 * @param {unknown[][]} args argument list per operation (args[0] = [nestedList])
 * @returns {(number|boolean|null)[]}
 */
export function reference(ops, args) {
  const values = flatten(args[0][0]);
  let i = 0;
  return ops.map((op, k) => {
    if (k === 0) return null;
    if (op === 'hasNext') return i < values.length;
    return values[i++];
  });
}

/** LeetCode's own test: while hasNext, call next. `repeat` adds extra hasNext calls before a next. */
export function drainOps(list, { seed = 0, repeat = 0 } = {}) {
  const n = flatten(list).length;
  const rnd = mulberry32(seed);
  const ops = ['NestedIterator'];
  for (let k = 0; k < n; k++) {
    const checks = 1 + (rnd() < repeat ? 1 + Math.floor(rnd() * 2) : 0);
    for (let c = 0; c < checks; c++) ops.push('hasNext');
    ops.push('next');
  }
  ops.push('hasNext');
  return [ops, [[list], ...ops.slice(1).map(() => [])]];
}

/** A random nested list with `ints` integers, empty lists sprinkled in, at most `depth` deep. */
function randomNested(seed, ints, depth) {
  const rnd = mulberry32(seed);
  const value = () => Math.floor(rnd() * (2 * MAX_V + 1)) - MAX_V;
  const root = [];
  const stack = [root];
  let placed = 0;
  while (placed < ints) {
    const r = rnd();
    const top = stack[stack.length - 1];
    if (r < 0.15 && stack.length < depth) {
      const child = [];
      top.push(child);
      stack.push(child);
    } else if (r < 0.25 && stack.length > 1) {
      stack.pop();
    } else if (r < 0.28 && stack.length < depth) {
      top.push([]);
    } else {
      top.push(value());
      placed++;
    }
  }
  return root;
}

/** One integer at the bottom of `depth` nested lists, with siblings on the way back up. */
function deepList(depth) {
  let cur = [5];
  for (let d = 1; d < depth; d++) cur = d % 3 ? [cur, d] : [[], cur];
  return cur;
}

const visibleLists = [
  { list: [[1, 1], 2, [1, 1]], note: 'Integers come out left to right, whatever list holds them.' },
  { list: [1, [4, [6]]], note: 'Nesting can go several levels deep.' },
  { list: [[], [3]], note: 'An empty list contributes nothing.' },
  { list: [[[]]], note: 'Nothing but empty lists: hasNext is false right away.' },
];
const visible = [
  ...visibleLists.map(({ list, note }) => {
    const args = drainOps(list);
    return { args, expected: reference(...args), note };
  }),
  {
    args: [['NestedIterator', 'hasNext', 'hasNext', 'next', 'hasNext', 'hasNext', 'next', 'hasNext'], [[[1, [], [2]]], [], [], [], [], [], [], []]],
    expected: [null, true, true, 1, true, true, 2, false],
    note: 'Asking hasNext twice must not skip a value.',
  },
];

// Hidden tests: empty lists everywhere (hasNext must look past them), repeated hasNext calls, deep
// nesting, and 5 * 10^4 integers, where flattening again or removing from the front of an array on
// every call is too slow.
const hiddenArgs = [
  drainOps([[]]),
  drainOps([[[]], [], [[[]]], 7, [[]]], { seed: 1, repeat: 1 }),
  drainOps([-1000000, [1000000]]),
  drainOps([[], 1, [], 2, [[]], [[3]], []], { seed: 2, repeat: 1 }),
  // The outer list is one level itself, so this reaches exactly MAX_DEPTH.
  drainOps([deepList(MAX_DEPTH - 1), 9, deepList(10)], { seed: 3, repeat: 0.5 }),
  drainOps(randomNested(5, 300, 8), { seed: 5, repeat: 0.5 }),
  drainOps(Array.from({ length: MAX_INTS }, (_, i) => i - 25000)),
  drainOps(randomNested(7, MAX_INTS, 20), { seed: 7, repeat: 0.3 }),
  drainOps([Array.from({ length: MAX_INTS - 1 }, (_, i) => (i * 7919) % 2000001 - MAX_V)]),
  drainOps(randomNested(11, 5000, MAX_DEPTH), { seed: 11, repeat: 0.2 }),
];

/** A nested list holding exactly `count` integers: some empty lists, sublists up to 4 levels deep. */
function growthNested(count, depth, rnd) {
  const list = [];
  let left = count;
  while (left > 0) {
    const r = rnd();
    if (depth === 0 || r < 0.6) {
      list.push(randInt(rnd, -MAX_V, MAX_V));
      left--;
    } else if (r < 0.7) list.push([]);
    else {
      const size = Math.min(left, randInt(rnd, 1, 8));
      list.push(growthNested(size, depth - 1, rnd));
      left -= size;
    }
  }
  return list;
}

export const problem = {
  id: 'nested-flatten',
  title: 'Nested Flattener',
  difficulty: 'Medium',
  topics: ['arrays-strings'],
  patterns: ['Design', 'Iterator', 'Stack'],
  timeLimitMs: 3000,
  argNames: ['operations', 'arguments'],

  // Statement is trusted, author-written HTML. Never interpolate user input into it.
  statementHtml: `
    <p>A nested list holds items that are either an integer or another nested list. You can only
    read it through the <code>NestedInteger</code> interface: <code>isInteger()</code>,
    <code>getInteger()</code> and <code>getList()</code>.</p>
    <p>Implement the class <code>NestedIterator</code>:</p>
    <ul>
      <li><code>NestedIterator(nestedList)</code> receives the list.</li>
      <li><code>next()</code> returns the next integer, in left to right order.</li>
      <li><code>hasNext()</code> returns whether any integer is left. Calling it never consumes one.</li>
    </ul>
    <p>A test is a sequence of calls: the first list names the operations, the second gives each
    call's arguments (the constructor's is the nested list, written as nested arrays), and the output
    lists each call's result (<code>null</code> for the constructor).</p>
  `,
  constraints: [
    'At most 5 * 10^4 integers in total, each from -10^6 to 10^6',
    `Lists are nested at most ${MAX_DEPTH} deep and may be empty`,
    'next is only called when hasNext would return true',
    'Target complexity: O(1) amortized per call',
  ],
  examples: visible.slice(0, 2).map((t) => ({
    input: `operations = ${JSON.stringify(t.args[0])}\narguments = ${JSON.stringify(t.args[1])}`,
    output: JSON.stringify(t.expected),
    explanation: t.note,
  })),

  // Socratic hint ladder, consumed by the AI Mentor (scripted provider today).
  hints: [
    'Flattening everything up front works. What does it cost before the first next() returns?',
    'A recursive walk keeps its position on the call stack. Could you keep that position yourself?',
    'What should hasNext do when the next items are empty lists?',
    'If hasNext moves your position forward, what must stay true when it is called twice in a row?',
  ],

  // Walkthrough prose, shown after a solve (docs/PROBLEM_FORMAT.md).
  explanationHtml: `
    <h4>Idea</h4>
    <p>Walk the nested list depth first with an explicit stack of frames, each one a list and the
    index of its next unread item. <code>hasNext</code> moves the stack until its top points at an
    integer; <code>next</code> reads that integer and steps past it.</p>
    <h4>Why it works</h4>
    <p>The stack holds exactly the position a recursive walk would keep on its call stack, so
    integers come out left to right. <code>hasNext</code> only descends into sublists and pops
    finished frames, which skip no integers, so calling it twice in a row leaves the same integer on
    top and consumes nothing. Empty lists are pushed and popped without producing anything.</p>
    <h4>Complexity</h4>
    <p>O(1) amortized per call: over the whole run each list item is stepped past once and each list
    is pushed and popped once. O(depth) space, against O(total integers) for flattening everything
    up front.</p>
    <h4>Pitfall</h4>
    <p>Answering <code>hasNext</code> with "the stack is not empty" fails on trailing empty lists
    such as <code>[1, [[]]]</code>: frames remain but no integer does. <code>hasNext</code> must
    settle on a real integer, and <code>next</code> should call it first instead of assuming the top
    is ready.</p>
    <h4>Brute force first</h4>
    <p>Flatten the whole list into an array in the constructor, then hand out its entries with an
    index. It is correct and O(1) per call afterwards, but it does O(N) work and keeps O(N) memory
    (up to 5 * 10^4 integers) before the first <code>next</code>, even if the caller stops after
    one value. The worse version recomputes the flattening on every call, O(N) per call: about
    10^5 calls times 5 * 10^4 integers is 5 * 10^9 steps. The lazy stack does only the work the
    caller asks for, in O(depth) memory.</p>
    <h4>Trace</h4>
    <p>On <code>["NestedIterator","hasNext","hasNext","next","hasNext","hasNext","next","hasNext"]</code>
    with arguments <code>[[[1,[],[2]]],[],[],[],[],[],[],[]]</code>, so the list is
    <code>L = [1,[],[2]]</code>. Frames are written list@index, bottom to top:</p>
    <table class="trace" data-case="5">
      <thead><tr><th>operation</th><th>stack after</th><th>returns</th></tr></thead>
      <tbody>
        <tr><td>NestedIterator(L)</td><td>L@0</td><td>null</td></tr>
        <tr><td>hasNext()</td><td>L@0 (top item <code>1</code> is an integer)</td><td>true</td></tr>
        <tr><td>hasNext()</td><td>L@0, unchanged</td><td>true</td></tr>
        <tr><td>next()</td><td>L@1</td><td>1</td></tr>
        <tr><td>hasNext()</td><td>L@3, [2]@0 (<code>[]</code> pushed and popped on the way)</td><td>true</td></tr>
        <tr><td>hasNext()</td><td>L@3, [2]@0, unchanged</td><td>true</td></tr>
        <tr><td>next()</td><td>L@3, [2]@1</td><td>2</td></tr>
        <tr><td>hasNext()</td><td>empty (both frames finished and popped)</td><td>false</td></tr>
      </tbody>
    </table>
    <p>Output: <code>[null,true,true,1,true,true,2,false]</code>.</p>
    <h4>Follow-ups</h4>
    <ul>
      <li>Write it with a generator: a recursive <code>yield*</code> over sublists is lazy too, and
      <code>hasNext</code> caches one look-ahead value.</li>
      <li>Iterate a binary search tree in order with O(h) memory: the same idea, a stack of the left
      spine, refilled from each popped node's right child.</li>
      <li>Very deep nesting: the explicit stack never overflows the call stack, which a recursive
      flatten can at depth 10^5.</li>
    </ul>
    <h4>What interviewers look for</h4>
    <p>That you can turn the recursion into an explicit stack, make <code>hasNext</code> idempotent
    (it settles on an integer but never consumes it), handle empty and trailing empty lists, and
    explain why the cost is amortized O(1) per call rather than O(1) every time.</p>
  `,

  // Neutral class signature: starter code and harnesses for all 8 languages are generated from it.
  signature: {
    kind: 'class',
    name: 'NestedIterator',
    constructor: { params: [{ name: 'nestedList', type: 'NestedInteger[]' }] },
    methods: [
      { name: 'next', params: [], returns: 'int' },
      { name: 'hasNext', params: [], returns: 'bool' },
    ],
  },

  /** Exactly 5 visible tests (detailed feedback). */
  visibleTests: visible.map(({ args, expected }) => ({ args, expected })),

  /** Exactly 10 hidden tests (pass/fail only). Expected values come from the reference. */
  hiddenTests: hiddenArgs.map((args) => ({ args, expected: reference(...args) })),

  /**
   * Custom input: one nested list as JSON. The test drains it as LeetCode does: while hasNext, next.
   * @param {string} raw
   * @returns {{ ok: true, args: unknown[] } | { ok: false, error: string }}
   */
  parseCustomInput(raw) {
    let list;
    try {
      list = JSON.parse(raw.trim());
    } catch {
      return { ok: false, error: 'Enter the nested list as JSON, for example [[1,1],2,[1,1]].' };
    }
    const err = checkNestedList(list, MAX_DEPTH);
    if (err) return { ok: false, error: `The nested list ${err}.` };
    const values = flatten(list);
    if (values.length > MAX_INTS) return { ok: false, error: 'At most 5 * 10^4 integers.' };
    if (!values.every((v) => v >= -MAX_V && v <= MAX_V)) return { ok: false, error: 'Integers must be from -10^6 to 10^6.' };
    const args = drainOps(list);
    if (args[0].length > MAX_CALLS) return { ok: false, error: 'Too many calls.' };
    return { ok: true, args };
  },

  /** Custom inputs have no author-provided answer, so the reference supplies it. */
  solveReference: (args) => reference(args[0], args[1]),
  growth: {
    target: 'n',
    n: 'number of calls (hasNext then next for each integer)',
    sizes: [8000, 16000, 32000, 64000, 128000, 256000, 512000, 1024000],
    input: (n, seed) => {
      const rnd = mulberry32(seed);
      const count = Math.floor((n - 2) / 2);
      const ops = ['NestedIterator'];
      const args = [[growthNested(count, 4, rnd)]];
      for (let i = 0; i < count; i++) ops.push('hasNext', 'next');
      ops.push('hasNext');
      while (args.length < ops.length) args.push([]);
      return [ops, args];
    },
  },
};

export default problem;
