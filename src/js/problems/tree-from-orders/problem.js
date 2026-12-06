/**
 * Problem: Tree From Orders
 *
 * Rebuild a binary tree from its preorder and inorder traversals (all values distinct) and return
 * the root. Preorder names each subtree's root first; inorder splits the rest of that subtree into
 * the left part and the right part. The classic slow answer searches inorder for every root,
 * which is O(n^2) when the search runs over the whole array; a value-to-index map makes each
 * lookup O(1) and the whole build O(n).
 *
 * Height is capped at 500 so the natural recursion is safe in every language (Python's default
 * limit is 1000 frames). The cap also bounds the cheaper slow answer: a scan limited to the
 * current inorder range costs the size of one side of each subtree, at most n * h in total.
 */

import { mulberry32 } from '../../engine/rng.js';
import { treeFromLevel, levelFromTree, bstFromInsertions } from '../../engine/structures.js';
import { levelTree, intArray, shuffle } from '../../engine/growth-inputs.js';

const MAX_NODES = 100000;
const MAX_HEIGHT = 500;
const MAX_ABS = 1000000;

/**
 * Reference: one pass over preorder with a stack of nodes still waiting for a right child. Each
 * new value is the left child of the stack top, unless the top matches the next inorder value:
 * then that subtree's left side is finished, and the new value becomes the right child of the
 * last node popped. Iterative and map-free, so it is independent of the recursive solutions.
 * @param {number[]} preorder
 * @param {number[]} inorder
 * @returns {(number|null)[]} the tree in level-order form
 */
export function reference(preorder, inorder) {
  if (!preorder.length) return [];
  const root = { val: preorder[0], left: null, right: null };
  const stack = [root];
  let j = 0;
  for (let i = 1; i < preorder.length; i++) {
    const node = { val: preorder[i], left: null, right: null };
    let parent = null;
    while (stack.length && stack[stack.length - 1].val === inorder[j]) {
      parent = stack.pop();
      j++;
    }
    if (parent) parent.right = node;
    else stack[stack.length - 1].left = node;
    stack.push(node);
  }
  return levelFromTree(root);
}

/**
 * Checks that two arrays are the preorder and inorder of one binary tree with distinct values.
 * Builds the tree with an explicit stack (custom input can be far taller than the cap, and a
 * recursive check would overflow), reading each subtree's root from preorder and requiring its
 * inorder position to lie inside that subtree's inorder range.
 * @param {number[]} preorder
 * @param {number[]} inorder
 * @returns {{ error: string } | { height: number }}
 */
export function checkOrders(preorder, inorder) {
  const n = preorder.length;
  if (inorder.length !== n) return { error: 'Both arrays must have the same length.' };
  const index = new Map();
  for (let i = 0; i < n; i++) {
    if (index.has(inorder[i])) return { error: 'Values must be distinct.' };
    index.set(inorder[i], i);
  }
  const seen = new Set();
  for (const v of preorder) {
    if (!index.has(v) || seen.has(v)) return { error: 'Both arrays must hold the same distinct values.' };
    seen.add(v);
  }
  // Frames are inorder ranges [lo, hi] at a depth; right pushed first, so the left one is next,
  // which is exactly preorder.
  const frames = [[0, n - 1, 1]];
  let p = 0;
  let height = 0;
  while (frames.length) {
    const [lo, hi, depth] = frames.pop();
    if (lo > hi) continue;
    const k = index.get(preorder[p++]);
    if (k < lo || k > hi) return { error: 'These arrays are not the preorder and inorder of one tree.' };
    height = Math.max(height, depth);
    frames.push([k + 1, hi, depth + 1], [lo, k - 1, depth + 1]);
  }
  return { height };
}

/** Preorder and inorder of a node-object tree, iteratively (tall test trees). */
function ordersOf(root) {
  const preorder = [];
  const inorder = [];
  const stack = [];
  let node = root;
  while (node || stack.length) {
    while (node) {
      preorder.push(node.val);
      stack.push(node);
      node = node.left;
    }
    node = stack.pop();
    inorder.push(node.val);
    node = node.right;
  }
  return [preorder, inorder];
}

/** Number of levels of a node-object tree, iteratively. */
function heightOf(root) {
  let frontier = root ? [root] : [];
  let levels = 0;
  while (frontier.length) {
    levels++;
    const next = [];
    for (const n of frontier) {
      if (n.left) next.push(n.left);
      if (n.right) next.push(n.right);
    }
    frontier = next;
  }
  return levels;
}

/** Gives every node a distinct random value in [-MAX_ABS, MAX_ABS], walking iteratively. */
function relabel(root, rnd) {
  const nodes = [];
  const stack = root ? [root] : [];
  while (stack.length) {
    const n = stack.pop();
    nodes.push(n);
    if (n.left) stack.push(n.left);
    if (n.right) stack.push(n.right);
  }
  const values = intArray(nodes.length, rnd, { min: -MAX_ABS, max: MAX_ABS, distinct: true });
  nodes.forEach((n, i) => { n.val = values[i]; });
  return root;
}

/** Random shape with logarithmic expected height: a BST over shuffled ids. */
function randomShape(rnd, n) {
  const ids = shuffle(Array.from({ length: n }, (_, i) => i), rnd);
  return bstFromInsertions(ids);
}

/**
 * A spine of `spine` nodes going down one side, with a random tree of the remaining nodes at its
 * bottom. Every bottom node lies on the `side` of all spine nodes, so a scan that starts at that
 * end of the current inorder range walks past about n nodes for each spine node: n * spine steps.
 */
function spineShape(rnd, n, spine, side) {
  const root = { val: 0, left: null, right: null };
  let cur = root;
  for (let i = 1; i < spine; i++) {
    cur[side] = { val: 0, left: null, right: null };
    cur = cur[side];
  }
  cur[side] = randomShape(rnd, n - spine);
  return root;
}

/** A chain of `depth` nodes; `side(i)` picks where node i hangs. */
function chainShape(depth, side) {
  const root = { val: 0, left: null, right: null };
  let cur = root;
  for (let i = 1; i < depth; i++) {
    cur[side(i)] = { val: 0, left: null, right: null };
    cur = cur[side(i)];
  }
  return root;
}

/** The preorder and inorder of a shape with seeded distinct values; throws if it is too tall. */
function caseFrom(seed, shape) {
  const root = relabel(shape(mulberry32(seed)), mulberry32(seed + 1));
  if (heightOf(root) > MAX_HEIGHT) throw new Error('tree-from-orders: generated tree is taller than the cap');
  return ordersOf(root);
}

const visible = [
  { args: [[3, 9, 20, 15, 7], [9, 3, 15, 20, 7]], expected: [3, 9, 20, null, null, 15, 7], note: '3 comes first in preorder, so it is the root; in inorder, 9 is on its left and 15, 20, 7 on its right.' },
  { args: [[-1], [-1]], expected: [-1], note: 'A single node.' },
  { args: [[1, 2, 3], [3, 2, 1]], expected: [1, 2, null, 3], note: 'Each root comes last in its inorder range, so everything hangs to the left.' },
  { args: [[1, 2, 3], [1, 2, 3]], expected: [1, null, 2, null, 3], note: 'Same preorder, but each root comes first in inorder: a chain to the right.' },
  { args: [[4, 9, 2, 6, 1, 7, 3], [2, 9, 6, 4, 7, 1, 3]], expected: [4, 9, 1, 2, 6, 7, 3], note: 'Values are not sorted: this is not a search tree, so only the two orders place each node.' },
];

// Hidden tests: two-node trees (one child on each side), chains at the height cap on the left
// and zigzagging, a small random tree, and four 10^5-node trees: a random one, a complete one,
// and two with a 450-node spine above a random bottom, one leaning left and one right. Searching
// the whole inorder array for each root costs about n^2 / 2 = 5 * 10^9 steps on each of them.
const hiddenInputs = [
  [[7, -3], [7, -3]],
  [[7, -3], [-3, 7]],
  caseFrom(31, () => chainShape(MAX_HEIGHT, () => 'left')),
  caseFrom(37, () => chainShape(MAX_HEIGHT, (i) => (i % 2 ? 'left' : 'right'))),
  caseFrom(41, (rnd) => randomShape(rnd, 100)),
  caseFrom(43, (rnd) => randomShape(rnd, 3000)),
  caseFrom(47, (rnd) => randomShape(rnd, MAX_NODES)),
  caseFrom(53, () => {
    // A complete tree: perfectly balanced, so every root sits mid-range in inorder.
    const nodes = Array.from({ length: MAX_NODES }, () => ({ val: 0, left: null, right: null }));
    nodes.forEach((n, i) => {
      n.left = nodes[2 * i + 1] || null;
      n.right = nodes[2 * i + 2] || null;
    });
    return nodes[0];
  }),
  caseFrom(59, (rnd) => spineShape(rnd, MAX_NODES, 450, 'left')),
  caseFrom(61, (rnd) => spineShape(rnd, MAX_NODES, 450, 'right')),
];

export const problem = {
  id: 'tree-from-orders',
  title: 'Tree From Orders',
  difficulty: 'Medium',
  topics: ['trees'],
  patterns: ['Divide and Conquer', 'Hash Map', 'Recursion'],
  timeLimitMs: 3000,
  argNames: ['preorder', 'inorder'],

  // Statement is trusted, author-written HTML. Never interpolate user input into it.
  statementHtml: `
    <p>A binary tree with <strong>distinct</strong> values was walked twice. <code>preorder</code>
    lists each node before its left subtree and then its right subtree; <code>inorder</code>
    lists each node's left subtree, then the node, then its right subtree. Rebuild the tree from
    the two lists and return its root.</p>
    <p>The answer is written in level order with <code>null</code> for a missing child, so
    <code>[3,9,20,null,null,15,7]</code> is 3 with children 9 and 20, where 20 has children 15
    and 7. Because the values are distinct, the two lists describe exactly one tree.</p>
    <p>The height is at most 500, so a recursive solution is safe in every language.</p>
  `,
  constraints: [
    '1 <= preorder.length <= 10^5 (raised from LeetCode\'s 3000)',
    'inorder.length == preorder.length',
    '-10^6 <= preorder[i], inorder[i] <= 10^6',
    'All values are distinct, and the two arrays are the preorder and inorder of the same tree',
    'The height of the tree is at most 500',
    'Target complexity: O(n) time, O(n) extra space',
  ],
  examples: visible.slice(0, 3).map((t) => ({
    input: `preorder = ${JSON.stringify(t.args[0])}, inorder = ${JSON.stringify(t.args[1])}`,
    output: JSON.stringify(t.expected),
    explanation: t.note,
  })),

  // Socratic hint ladder, consumed by the AI Mentor (scripted provider today).
  hints: [
    'Which of the two lists tells you, right away, which value is the root?',
    'Once you know the root, what does its position in inorder tell you about the values to its left and to its right?',
    'How long is the left subtree\'s part of preorder, and where does the right subtree\'s part begin?',
    'Finding the root\'s inorder position by scanning costs up to n steps for every node. What could you build once, before recursing, to find it in O(1)?',
  ],

  // Walkthrough prose, shown after a solve (docs/PROBLEM_FORMAT.md).
  explanationHtml: `
    <h4>Idea</h4>
    <p>The first value of a subtree's preorder is its root. Find that root in inorder: the k
    values before it form the left subtree and the values after it form the right one. In
    preorder, the left subtree is the next k values and the right subtree is the rest. Recurse on
    both halves, after building a map from each value to its inorder index once.</p>
    <h4>Why it works</h4>
    <p>Preorder always visits a root before anything below it, and inorder always puts the whole
    left subtree before the root and the whole right subtree after it. Distinct values make the
    root's inorder position unique, so each split is forced and the tree is the only one that fits
    both lists.</p>
    <h4>Complexity</h4>
    <p>O(n) time: the map is built once and each node takes one O(1) lookup. O(n) extra space for
    the map and the nodes, plus O(h) for the call stack, where the height h is at most 500
    here.</p>
    <h4>Pitfall</h4>
    <p>Searching inorder for each root with a scan, or copying slices of both arrays at every
    call, makes the build O(n^2) on large trees. Mixing up the preorder offset is the other
    classic slip: the right subtree starts k + 1 places after the root, not at the root's inorder
    index.</p>
  `,

  // Neutral signature: starter code and harnesses for all 8 languages are generated from it
  // (src/js/engine/codegen.js). Solutions live in ./solutions, one file per language.
  signature: {
    name: 'buildTree',
    params: [
      { name: 'preorder', type: 'int[]' },
      { name: 'inorder', type: 'int[]' },
    ],
    returns: 'TreeNode',
  },

  /** Exactly 5 visible tests (detailed feedback). */
  visibleTests: visible.map(({ args, expected }) => ({ args, expected })),

  /** Exactly 10 hidden tests (pass/fail only). Expected values come from the reference. */
  hiddenTests: hiddenInputs.map((args) => ({ args, expected: reference(...args) })),

  /**
   * Custom input: two lines, preorder then inorder, each a JSON array of integers.
   * @param {string} raw
   * @returns {{ ok: true, args: unknown[] } | { ok: false, error: string }}
   */
  parseCustomInput(raw) {
    const lines = raw.trim().split('\n').map((l) => l.trim()).filter(Boolean);
    if (lines.length !== 2) return { ok: false, error: 'Enter two lines: preorder and inorder, each a JSON array, for example [3,9,20,15,7] and [9,3,15,20,7].' };
    let preorder;
    let inorder;
    try {
      preorder = JSON.parse(lines[0]);
      inorder = JSON.parse(lines[1]);
    } catch {
      return { ok: false, error: 'Both lines must be valid JSON arrays.' };
    }
    if (!Array.isArray(preorder) || !Array.isArray(inorder)) return { ok: false, error: 'Both lines must be JSON arrays.' };
    if (preorder.length < 1 || preorder.length > MAX_NODES) return { ok: false, error: 'The tree needs 1 to 10^5 nodes.' };
    if (![...preorder, ...inorder].every((v) => Number.isInteger(v) && Math.abs(v) <= MAX_ABS)) return { ok: false, error: 'Values must be integers from -10^6 to 10^6.' };
    const check = checkOrders(preorder, inorder);
    if ('error' in check) return { ok: false, error: check.error };
    if (check.height > MAX_HEIGHT) return { ok: false, error: 'The tree height must be at most 500.' };
    return { ok: true, args: [preorder, inorder] };
  },

  /** Custom inputs have no author-provided answer, so the reference supplies it. */
  solveReference: (args) => reference(args[0], args[1]),

  // Growth estimate after Accepted (docs/adr/0004-complexity-feedback.md). A random tree (height
  // about 4.3 ln n, under the 500 cap) with distinct values in random order: searching the whole
  // inorder array for each root is n^2 / 2, and nothing lets a solution skip a node.
  growth: {
    target: 'n',
    n: 'number of nodes',
    sizes: [2000, 4000, 8000, 16000, 32000, 64000, 128000, 256000],
    input: (n, seed) => {
      const rnd = mulberry32(seed);
      // With bst and the range [0, n - 1], each value is its node's inorder rank; mapping ranks to
      // random distinct values hides that order, so inorder is not sorted and binary search cannot
      // stand in for the map.
      const level = levelTree(n, rnd, { shape: 'random', maxHeight: MAX_HEIGHT, min: 0, max: n - 1, bst: true });
      const values = intArray(n, rnd, { min: -MAX_ABS, max: MAX_ABS, distinct: true });
      return ordersOf(treeFromLevel(level.map((v) => (v === null ? null : values[v]))));
    },
  },
};

export default problem;
