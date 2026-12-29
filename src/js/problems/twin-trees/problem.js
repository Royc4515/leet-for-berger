/**
 * Problem: Twin Trees
 *
 * Two binary trees are twins when they have the same shape and equal values in every matching
 * position. The lock-step recursion is the whole solution; the classic wrong answers compare
 * something weaker than the tree: one traversal's value sequence (which forgets the shape),
 * the node count, or the left subtree of one tree against the right subtree of the other.
 *
 * Height is capped at 500 so the natural recursion is safe in every language (Python's default
 * limit is 1000 frames); the trees still have up to 10^4 nodes each.
 */

import { mulberry32 } from '../../engine/rng.js';
import { levelTree } from '../../engine/growth-inputs.js';
import { treeFromLevel, levelFromTree, bstFromInsertions, checkLevelArray } from '../../engine/structures.js';

const MAX_NODES = 10000;
const MAX_HEIGHT = 500;
const MAX_ABS = 10000;

/**
 * Reference: walk both trees in lock step with an explicit stack of node pairs. Iterative, so it
 * does not depend on the height cap (the custom input parser uses it on any valid tree).
 * @param {(number|null)[]} p first tree in level-order form
 * @param {(number|null)[]} q second tree in level-order form
 * @returns {boolean}
 */
export function reference(p, q) {
  const stack = [[treeFromLevel(p), treeFromLevel(q)]];
  while (stack.length) {
    const [a, b] = stack.pop();
    if (!a && !b) continue;
    if (!a || !b || a.val !== b.val) return false;
    stack.push([a.left, b.left], [a.right, b.right]);
  }
  return true;
}

/** Number of levels of a level-order tree, iterative (used by the parser's height check). */
function height(level) {
  let frontier = level.length ? [treeFromLevel(level)] : [];
  let levels = 0;
  while (frontier.length) {
    levels++;
    frontier = frontier.flatMap((n) => [n.left, n.right].filter(Boolean));
  }
  return levels;
}

/** Random shape with logarithmic expected height: a BST over shuffled ids, then random values. */
function randomTree(seed, n) {
  const rnd = mulberry32(seed);
  const ids = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  const level = levelFromTree(bstFromInsertions(ids));
  return level.map((v) => (v === null ? null : Math.floor(rnd() * (2 * MAX_ABS + 1)) - MAX_ABS));
}

/** The node that comes last in level order: on the deepest level, so a change there is "deep down". */
function deepestNode(root) {
  const queue = [root];
  for (let h = 0; h < queue.length; h++) {
    const n = queue[h];
    if (n.left) queue.push(n.left);
    if (n.right) queue.push(n.right);
  }
  return queue[queue.length - 1];
}

/** A copy of `level` with `edit(deepestNode)` applied. */
function editDeepest(level, edit) {
  const root = treeFromLevel(level);
  edit(deepestNode(root));
  return levelFromTree(root);
}

/**
 * A copy of `level` with only the deepest node moved: to the free slot beside it, or else under its
 * sibling (also a leaf on the deepest level). Same nodes and values, a different shape at the bottom.
 */
function moveDeepest(level) {
  const root = treeFromLevel(level);
  const queue = [root];
  const parent = new Map();
  for (let h = 0; h < queue.length; h++) {
    for (const side of ['left', 'right']) {
      const c = queue[h][side];
      if (c) {
        parent.set(c, [queue[h], side]);
        queue.push(c);
      }
    }
  }
  const node = queue[queue.length - 1];
  const [up, side] = parent.get(node);
  const other = side === 'left' ? 'right' : 'left';
  up[side] = null;
  if (!up[other]) up[other] = node;
  else up[other].left = node;
  return levelFromTree(root);
}

/** Mirror image: every node's children swapped. Iterative, so tall trees are fine. */
function mirror(level) {
  const root = treeFromLevel(level);
  const stack = root ? [root] : [];
  while (stack.length) {
    const n = stack.pop();
    [n.left, n.right] = [n.right, n.left];
    if (n.left) stack.push(n.left);
    if (n.right) stack.push(n.right);
  }
  return levelFromTree(root);
}

/** A chain of `depth` nodes with values 1..depth; `side(i)` picks where node i hangs. */
function chain(depth, side, lastVal = depth) {
  const root = { val: 1, left: null, right: null };
  let cur = root;
  for (let i = 1; i < depth; i++) {
    const node = { val: i === depth - 1 ? lastVal : i + 1, left: null, right: null };
    cur[side(i)] = node;
    cur = node;
  }
  return levelFromTree(root);
}

/** BST over the same values, built from two insertion orders: equal in-order sequences, different shapes. */
function bstPair(seed, n) {
  const rnd = mulberry32(seed);
  const values = Array.from({ length: n }, (_, i) => i * 7 - 7000);
  const shuffled = () => {
    const a = values.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  return [levelFromTree(bstFromInsertions(shuffled())), levelFromTree(bstFromInsertions(shuffled()))];
}

const visible = [
  { args: [[1, 2, 3], [1, 2, 3]], expected: true, note: 'Same shape, same value in every position.' },
  { args: [[1, 2], [1, null, 2]], expected: false, note: 'Both read 1, 2 in every traversal, but 2 is a left child in one tree and a right child in the other.' },
  { args: [[1, 2, 3], [1, 3, 2]], expected: false, note: 'Mirror images are not twins: the left children are 2 and 3.' },
  { args: [[], []], expected: true, note: 'Two empty trees are twins.' },
  { args: [[4, 2, 6, 1, 3, 5, 7], [4, 2, 6, 1, 3, 5, 8]], expected: false, note: 'Everything matches except the last leaf.' },
];

const big1 = randomTree(17, MAX_NODES);
const big2 = randomTree(19, MAX_NODES);
const mid = randomTree(23, 2000);

// Hidden tests: one node; an empty tree against a non-empty one; equal value sequences in
// different shapes (a left chain against a right chain, two BSTs over the same values); a mirror
// image (comparing left with right fails); 10^4-node twins; 10^4-node trees that differ only in
// the value or the position of one node on the deepest level; height-500 chains that differ only
// at the bottom.
const hiddenInputs = [
  [[-10000], [-10000]],
  [[], randomTree(29, 50)],
  [chain(300, () => 'left'), chain(300, () => 'right')],
  bstPair(31, 2000),
  [mid, mirror(mid)],
  [big1, big1.slice()],
  [big2, editDeepest(big2, (n) => { n.val = n.val === MAX_ABS ? n.val - 1 : n.val + 1; })],
  [big1, moveDeepest(big1)],
  [chain(MAX_HEIGHT, (i) => (i % 2 ? 'left' : 'right')), chain(MAX_HEIGHT, (i) => (i % 2 ? 'left' : 'right'), -1)],
  [chain(MAX_HEIGHT, (i) => (i % 3 ? 'right' : 'left')), chain(MAX_HEIGHT, (i) => (i === MAX_HEIGHT - 1 ? 'left' : i % 3 ? 'right' : 'left'))],
];

export const problem = {
  id: 'twin-trees',
  title: 'Twin Trees',
  difficulty: 'Easy',
  topics: ['trees'],
  patterns: ['Depth-First Search', 'Recursion'],
  timeLimitMs: 2000,
  argNames: ['p', 'q'],

  // Statement is trusted, author-written HTML. Never interpolate user input into it.
  statementHtml: `
    <p>You are given the roots <code>p</code> and <code>q</code> of two binary trees. Return
    <code>true</code> if they are <strong>twins</strong>: they have exactly the same shape, and
    every pair of nodes in matching positions holds the same value. Otherwise return
    <code>false</code>.</p>
    <p>In the examples a tree is written in level order with <code>null</code> for a missing
    child, so <code>[1,null,2]</code> is 1 with a right child 2 and no left child.</p>
    <p>Each tree has height at most 500, so a recursive solution is safe in every language.</p>
  `,
  constraints: [
    '0 <= number of nodes in each tree <= 10^4 (raised from LeetCode\'s 100)',
    'The height of each tree is at most 500',
    '-10^4 <= Node.val <= 10^4',
    'Target complexity: O(n) time, O(h) extra space for height h',
  ],
  examples: visible.slice(0, 3).map((t) => ({
    input: `p = ${JSON.stringify(t.args[0])}, q = ${JSON.stringify(t.args[1])}`,
    output: JSON.stringify(t.expected),
    explanation: t.note,
  })),

  // Socratic hint ladder, consumed by the AI Mentor (scripted provider today).
  hints: [
    'If you already knew whether the two left subtrees are twins and whether the two right subtrees are twins, what else would you need to check at the roots?',
    'What should happen when both nodes are missing? When only one of them is?',
    'Would comparing the in-order value lists of the two trees be enough? Try [1,2] against [1,null,2].',
    'Which subtree of q must the left subtree of p be compared with?',
  ],

  // Walkthrough prose, shown after a solve (docs/PROBLEM_FORMAT.md).
  explanationHtml: `
    <h4>Idea</h4>
    <p>Walk both trees in lock step. Two missing nodes match. If only one is missing, or the
    values differ, the trees are not twins. Otherwise the answer is whether the left subtrees are
    twins and the right subtrees are twins.</p>
    <h4>Why it works</h4>
    <p>Two trees are equal exactly when their roots agree and their matching subtrees are equal,
    which is the definition read as a recursion. Every pair of positions is compared once, and a
    position that exists in only one tree is caught the moment the walk reaches it.</p>
    <h4>Complexity</h4>
    <p>O(n) time, where n is the size of the smaller tree, since the walk stops at the first
    mismatch. O(h) extra space for the call stack, with the height h at most 500 here.</p>
    <h4>Pitfall</h4>
    <p>A traversal's value list forgets the shape: <code>[1,2]</code> and <code>[1,null,2]</code>
    both read 1, 2 in pre-order, in-order and level order without nulls. Compare node by node,
    or record the missing children too. Comparing the left subtree of one tree with the right
    subtree of the other checks for mirror images, a different problem.</p>
  `,

  // Neutral signature: starter code and harnesses for all 8 languages are generated from it
  // (src/js/engine/codegen.js). Solutions live in ./solutions, one file per language.
  signature: {
    name: 'isSameTree',
    params: [
      { name: 'p', type: 'TreeNode' },
      { name: 'q', type: 'TreeNode' },
    ],
    returns: 'bool',
  },

  /** Exactly 5 visible tests (detailed feedback). */
  visibleTests: visible.map(({ args, expected }) => ({ args, expected })),

  /** Exactly 10 hidden tests (pass/fail only). Expected values come from the reference. */
  hiddenTests: hiddenInputs.map((args) => ({ args, expected: reference(...args) })),

  /**
   * Custom input: two lines, p then q, each the tree in level order as a JSON array.
   * @param {string} raw
   * @returns {{ ok: true, args: unknown[] } | { ok: false, error: string }}
   */
  parseCustomInput(raw) {
    const lines = raw.trim().split('\n').map((l) => l.trim()).filter(Boolean);
    if (lines.length !== 2) return { ok: false, error: 'Enter two lines: p and q, each a JSON array in level order, for example [1,null,2].' };
    const trees = [];
    for (const [i, line] of lines.entries()) {
      const name = i === 0 ? 'p' : 'q';
      let level;
      try {
        level = JSON.parse(line);
      } catch {
        return { ok: false, error: `Tree ${name} must be a JSON array, for example [1,2,3].` };
      }
      const error = checkLevelArray(level);
      if (error) return { ok: false, error: `Tree ${name}: ${error}.` };
      if (level.filter((v) => v !== null).length > MAX_NODES) return { ok: false, error: `Tree ${name}: at most 10^4 nodes.` };
      if (!level.every((v) => v === null || (v >= -MAX_ABS && v <= MAX_ABS))) return { ok: false, error: `Tree ${name}: values must be from -10^4 to 10^4.` };
      if (height(level) > MAX_HEIGHT) return { ok: false, error: `Tree ${name}: the height must be at most 500.` };
      trees.push(level);
    }
    return { ok: true, args: trees };
  },

  /** Custom inputs have no author-provided answer, so the reference supplies it. */
  solveReference: (args) => reference(args[0], args[1]),

  // Growth estimate after Accepted (docs/adr/0004-complexity-feedback.md). Two equal random trees
  // (height about 4.3 ln n, under the 500 cap): the answer is true, so no solution can stop at an
  // early mismatch and every node pair is compared.
  growth: {
    target: 'n',
    n: 'number of nodes in each tree',
    sizes: [2000, 4000, 8000, 16000, 32000, 64000, 128000, 256000, 512000],
    input: (n, seed) => {
      const tree = levelTree(n, mulberry32(seed), { shape: 'random', maxHeight: MAX_HEIGHT, min: -MAX_ABS, max: MAX_ABS });
      return [tree, tree.slice()];
    },
  },
};

export default problem;
