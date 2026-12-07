/**
 * Problem: Height Balance
 *
 * Is every node's pair of subtrees within one level of each other in height? The bottom-up answer
 * returns each subtree's height, or -1 as soon as some subtree below is out of balance, so every
 * node is visited once. Classic wrong answers: comparing only the root's two subtrees, comparing
 * the shallowest and deepest leaf, and letting the -1 sentinel take part in the height arithmetic
 * (-1 against an empty side looks like a difference of 1).
 *
 * Height is capped at 500 so the natural recursion is safe in every language (Python's default
 * limit is 1000 frames); the trees still have up to 10^4 nodes (raised from LeetCode's 5000).
 * Under that cap a top-down check that recomputes heights at every node costs O(n * h), up to
 * 5 * 10^6 steps here: the two 10^4-node trees whose nodes sit hundreds of levels deep are the
 * ones that make it pay.
 */

import { mulberry32 } from '../../engine/rng.js';
import { levelTree } from '../../engine/growth-inputs.js';
import { treeFromLevel, levelFromTree, bstFromInsertions, checkLevelArray } from '../../engine/structures.js';

const MAX_NODES = 10000;
const MAX_HEIGHT = 500;
const MAX_ABS = 10000;

/**
 * Reference: iterative post-order, so it does not depend on the height cap. Each node gets its
 * subtree height once both children have one; any node whose children differ by more than 1
 * settles the answer.
 * @param {(number|null)[]} level tree in level-order form
 * @returns {boolean}
 */
export function reference(level) {
  const root = treeFromLevel(level);
  if (!root) return true;
  const height = new Map([[null, 0]]);
  const stack = [[root, false]];
  while (stack.length) {
    const [node, childrenDone] = stack.pop();
    if (!childrenDone) {
      stack.push([node, true]);
      if (node.left) stack.push([node.left, false]);
      if (node.right) stack.push([node.right, false]);
      continue;
    }
    const l = height.get(node.left);
    const r = height.get(node.right);
    if (Math.abs(l - r) > 1) return false;
    height.set(node, 1 + Math.max(l, r));
  }
  return true;
}

/** Deterministic value for node number i, spread over the allowed range. */
const valueAt = (i) => ((i * 7919) % (2 * MAX_ABS + 1)) - MAX_ABS;

/** Tree node helper. */
const node = (val, left = null, right = null) => ({ val, left, right });

/**
 * The sparsest balanced tree of height h (a Fibonacci tree): the left subtree has height h - 1
 * and the right h - 2, so every inner node differs by exactly 1 and leaves sit at many depths.
 */
function fibTree(h, counter = { i: 0 }) {
  if (h <= 0) return null;
  const n = node(valueAt(counter.i++));
  n.left = fibTree(h - 1, counter);
  n.right = fibTree(h - 2, counter);
  return n;
}

/** Perfect tree of height h as a JS tree. */
function perfect(h, counter = { i: 0 }) {
  if (h <= 0) return null;
  const n = node(valueAt(counter.i++));
  n.left = perfect(h - 1, counter);
  n.right = perfect(h - 1, counter);
  return n;
}

/** Hangs a chain of `len` nodes under the leftmost (side 'left') or rightmost leaf. */
function extendEdge(root, side, len) {
  let cur = root;
  while (cur[side]) cur = cur[side];
  for (let i = 0; i < len; i++) {
    cur[side] = node(valueAt(1000 + i));
    cur = cur[side];
  }
  return root;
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

/**
 * A spine of `spine` nodes (zigzagging when `zigzag`, with a leaf off each spine node when
 * `leaves`) ending in a complete tree that holds the rest of the MAX_NODES nodes. Almost every
 * node sits hundreds of levels down, so recomputing subtree heights from each node is n * h.
 */
function deepBush(seed, spine, { zigzag = false, leaves = false } = {}) {
  const rnd = mulberry32(seed);
  const val = () => Math.floor(rnd() * (2 * MAX_ABS + 1)) - MAX_ABS;
  const root = node(val());
  let count = 1;
  let cur = root;
  for (let i = 1; i < spine; i++) {
    const side = zigzag && i % 2 ? 'right' : 'left';
    cur[side] = node(val());
    count++;
    if (leaves) {
      cur[side === 'left' ? 'right' : 'left'] = node(val());
      count++;
    }
    cur = cur[side];
  }
  // Complete tree below the spine's last node, filled breadth-first.
  const queue = [cur];
  for (let q = 0; count < MAX_NODES; q++) {
    for (const side of ['left', 'right']) {
      if (count >= MAX_NODES) break;
      queue[q][side] = node(val());
      queue.push(queue[q][side]);
      count++;
    }
  }
  return levelFromTree(root);
}

/** The Fibonacci tree of height 18 (6764 nodes) with one leaf on its shortest branch removed. */
function fibMinusLeaf() {
  const root = fibTree(18);
  // Always going right follows the shortest branch (heights 18, 16, ..., 4, 2). Dropping the leaf
  // under the height-2 node there leaves the height-4 node above it with 3 against 1.
  let cur = root;
  while (cur.right.right) cur = cur.right;
  cur.right.left = null;
  return levelFromTree(root);
}

const visible = [
  { args: [[3, 9, 20, null, null, 15, 7]], expected: true, note: 'At every node the two subtrees differ in height by at most 1.' },
  { args: [[1, 2, 2, 3, 3, null, null, 4, 4]], expected: false, note: 'The left subtree has height 3 and the right has height 1.' },
  { args: [[]], expected: true, note: 'An empty tree is balanced.' },
  { args: [[1, 2, 2, 3, null, null, 3, 4, null, null, 4]], expected: false, note: 'The root is fine (3 against 3), but each node 2 has height 2 on one side and 0 on the other.' },
  { args: [[1, 2, 3, 4, 5, 6, null, 7]], expected: true, note: 'Leaf 7 is a level below leaves 5 and 6, and every node is within one level: balance is checked per node.' },
];

// Hidden tests: the -1 sentinel taking part in the arithmetic (-1 against an empty side), a
// small, a medium and a 6764-node Fibonacci tree (leaf depths far apart, still balanced), the
// large one with one leaf removed, a perfect tree with chains under both edge leaves (root
// heights equal, bottoms broken), a 10^4-node complete tree, a 10^4-node random tree, and two
// 10^4-node trees hundreds of levels deep.
const hiddenInputs = [
  [1, 2, null, 3, null, 4],
  levelFromTree(fibTree(5)),
  levelFromTree(fibTree(10)),
  levelFromTree(fibTree(18)),
  fibMinusLeaf(),
  levelFromTree(extendEdge(extendEdge(perfect(12), 'left', 2), 'right', 2)),
  Array.from({ length: MAX_NODES }, (_, i) => valueAt(i)),
  randomTree(17, MAX_NODES),
  deepBush(23, MAX_HEIGHT - 14),
  deepBush(29, MAX_HEIGHT - 14, { zigzag: true, leaves: true }),
];

export const problem = {
  id: 'height-balance',
  title: 'Height Balance',
  difficulty: 'Easy',
  topics: ['trees'],
  patterns: ['Depth-First Search', 'Recursion'],
  timeLimitMs: 2000,
  argNames: ['root'],

  // Statement is trusted, author-written HTML. Never interpolate user input into it.
  statementHtml: `
    <p>You are given the <code>root</code> of a binary tree. Return <code>true</code> if it is
    <strong>height-balanced</strong>: at <em>every</em> node, the heights of its left and right
    subtrees differ by at most 1. Otherwise return <code>false</code>.</p>
    <p>The height of a tree is the number of nodes on its longest path from the root down to a
    leaf, so an empty tree has height 0. An empty tree is balanced.</p>
    <p>In the examples a tree is written in level order with <code>null</code> for a missing
    child, so <code>[3,9,20,null,null,15,7]</code> is 3 with children 9 and 20, where 20 has
    children 15 and 7.</p>
    <p>The height is at most 500, so a recursive solution is safe in every language.</p>
  `,
  constraints: [
    '0 <= number of nodes <= 10^4 (raised from LeetCode\'s 5000)',
    'The height of the tree is at most 500',
    '-10^4 <= Node.val <= 10^4',
    'Target complexity: O(n) time, O(h) extra space for height h',
  ],
  examples: visible.slice(0, 3).map((t) => ({
    input: `root = ${JSON.stringify(t.args[0])}`,
    output: JSON.stringify(t.expected),
    explanation: t.note,
  })),

  // Socratic hint ladder, consumed by the AI Mentor (scripted provider today).
  hints: [
    'Is it enough to compare the heights of the root\'s two subtrees? What could hide further down?',
    'If you check each node by measuring both subtrees from scratch, how many times is a deep node measured?',
    'Your height function already visits every subtree once. What if it also reported "this subtree is out of balance"?',
    'Which value can never be a real height, and so could mean "out of balance" without a second return value?',
  ],

  // Walkthrough prose, shown after a solve (docs/PROBLEM_FORMAT.md).
  explanationHtml: `
    <h4>Idea</h4>
    <p>Compute heights bottom-up and check balance on the way. A helper returns a subtree's
    height, or <code>-1</code> if anything inside it is out of balance. A node takes its
    children's results: if either is <code>-1</code>, or they differ by more than 1, it returns
    <code>-1</code>; otherwise <code>1 + max(left, right)</code>. The tree is balanced when the
    root's result is not <code>-1</code>.</p>
    <h4>Why it works</h4>
    <p>Balance is a property of every node, and each node needs only its two subtree heights. The
    post-order walk has both ready when it reaches the node, and a <code>-1</code> passes straight
    up, because a tree with one bad subtree is bad.</p>
    <h4>Complexity</h4>
    <p>O(n) time: each node is visited once. O(h) extra space for the call stack, with h at most
    500 here. Checking each node by measuring its subtrees from scratch costs O(n * h) instead.</p>
    <h4>Pitfall</h4>
    <p>Checking only the root misses a broken subtree deep down, and comparing the shallowest and
    deepest leaf rejects valid trees. Test for <code>-1</code> before any arithmetic: otherwise a
    broken subtree's <code>-1</code> against an empty side looks like a difference of 1.</p>
  `,

  // Neutral signature: starter code and harnesses for all 8 languages are generated from it
  // (src/js/engine/codegen.js). Solutions live in ./solutions, one file per language.
  signature: {
    name: 'isBalanced',
    params: [{ name: 'root', type: 'TreeNode' }],
    returns: 'bool',
  },

  /** Exactly 5 visible tests (detailed feedback). */
  visibleTests: visible.map(({ args, expected }) => ({ args, expected })),

  /** Exactly 10 hidden tests (pass/fail only). Expected values come from the reference. */
  hiddenTests: hiddenInputs.map((level) => ({ args: [level], expected: reference(level) })),

  /**
   * Custom input: the tree in level order as a JSON array, null for a missing child.
   * @param {string} raw
   * @returns {{ ok: true, args: unknown[] } | { ok: false, error: string }}
   */
  parseCustomInput(raw) {
    let level;
    try {
      level = JSON.parse(raw.trim());
    } catch {
      return { ok: false, error: 'Enter the tree as a JSON array, for example [3,9,20,null,null,15,7].' };
    }
    const error = checkLevelArray(level);
    if (error) return { ok: false, error: `Tree ${error}.` };
    if (level.filter((v) => v !== null).length > MAX_NODES) return { ok: false, error: 'At most 10^4 nodes.' };
    if (!level.every((v) => v === null || (v >= -MAX_ABS && v <= MAX_ABS))) return { ok: false, error: 'Values must be from -10^4 to 10^4.' };
    if (treeHeight(level) > MAX_HEIGHT) return { ok: false, error: 'The tree height must be at most 500.' };
    return { ok: true, args: [level] };
  },

  /** Custom inputs have no author-provided answer, so the reference supplies it. */
  solveReference: (args) => reference(args[0]),

  // Growth estimate after Accepted (docs/adr/0004-complexity-feedback.md). A complete tree is
  // balanced, so no early exit cuts the walk short; measuring both subtrees again from every
  // node is n log n on it.
  growth: {
    target: 'n',
    n: 'number of nodes',
    sizes: [2000, 4000, 8000, 16000, 32000, 64000, 128000, 256000, 512000],
    input: (n, seed) => [levelTree(n, mulberry32(seed), { shape: 'complete', min: -MAX_ABS, max: MAX_ABS })],
  },
};

/** Height by breadth-first levels, iterative so a too-tall custom tree cannot overflow the stack. */
function treeHeight(level) {
  let frontier = level.length ? [treeFromLevel(level)] : [];
  let levels = 0;
  while (frontier.length) {
    levels++;
    frontier = frontier.flatMap((n) => [n.left, n.right].filter(Boolean));
  }
  return levels;
}

export default problem;
