/**
 * Problem: Path Leaders
 *
 * Count the nodes that are at least as large as every node above them on the path from the root.
 * One pre-order walk that carries the largest value seen so far answers it in O(n). Classic wrong
 * answers: comparing a node only with its parent (a larger ancestor further up is missed), using a
 * strict comparison (a tie with the path maximum still counts), and keeping the running maximum in
 * one shared variable so a large value in the left subtree leaks into the right subtree.
 *
 * Height is capped at 500 so the natural recursion is safe in every language (Python's default
 * limit is 1000 frames); the trees still have up to 10^5 nodes. The cap also bounds the slow
 * answer that walks the root path again for every node: at most n * h, about 3 * 10^7 steps on
 * the comb-shaped hidden tests, where the average root path is about 310 nodes long.
 */

import { mulberry32 } from '../../engine/rng.js';
import { levelTree } from '../../engine/growth-inputs.js';
import { treeFromLevel, levelFromTree, bstFromInsertions, checkLevelArray } from '../../engine/structures.js';

const MAX_NODES = 100000;
const MAX_HEIGHT = 500;
const MAX_ABS = 10000;

/** Nodes in breadth-first order; children always come after their parent. */
function bfsOrder(root) {
  const order = root ? [root] : [];
  for (let h = 0; h < order.length; h++) {
    const n = order[h];
    if (n.left) order.push(n.left);
    if (n.right) order.push(n.right);
  }
  return order;
}

/**
 * Reference: breadth-first, each queued node carrying the largest value on the path above it.
 * Iterative, so it does not depend on the height cap.
 * @param {(number|null)[]} level tree in level-order form, at least one node
 * @returns {number}
 */
export function reference(level) {
  const root = treeFromLevel(level);
  if (!root) return 0;
  const queue = [[root, -Infinity]];
  let count = 0;
  for (let h = 0; h < queue.length; h++) {
    const [node, above] = queue[h];
    if (node.val >= above) count++;
    const best = Math.max(above, node.val);
    if (node.left) queue.push([node.left, best]);
    if (node.right) queue.push([node.right, best]);
  }
  return count;
}

/** Height of a level-order tree, iteratively. */
function heightOf(level) {
  let frontier = bfsOrder(treeFromLevel(level)).slice(0, 1);
  let h = 0;
  while (frontier.length) {
    h++;
    frontier = frontier.flatMap((n) => [n.left, n.right].filter(Boolean));
  }
  return h;
}

const clamp = (v) => Math.max(-MAX_ABS, Math.min(MAX_ABS, v));

/** Random shape with logarithmic expected height, values drawn from [lo, hi]. */
function randomTree(seed, n, lo, hi) {
  const rnd = mulberry32(seed);
  const ids = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  const level = levelFromTree(bstFromInsertions(ids));
  return level.map((v) => (v === null ? null : lo + Math.floor(rnd() * (hi - lo + 1))));
}

/** A chain of `depth` nodes with values valueOf(i); `side(i)` picks where node i hangs. */
function chain(depth, side, valueOf) {
  const root = { val: valueOf(0), left: null, right: null };
  let cur = root;
  for (let i = 1; i < depth; i++) {
    const node = { val: valueOf(i), left: null, right: null };
    cur[side(i)] = node;
    cur = node;
  }
  return levelFromTree(root);
}

/**
 * A comb of `n` nodes: a left spine where the spine node at depth d also starts a right chain
 * reaching down to the height cap. At n = 10^5 the average root path is about 310 nodes, so
 * walking that path again for every node is about 3 * 10^7 steps. `next(parentVal, rnd)` gives
 * each node's value from its parent's.
 */
function comb(seed, n, rootVal, next) {
  const rnd = mulberry32(seed);
  const root = { val: rootVal, left: null, right: null };
  let count = 1;
  let spine = root;
  for (let d = 0; count < n; d++) {
    let cur = spine;
    for (let depth = d + 1; depth < MAX_HEIGHT && count < n; depth++) {
      cur.right = { val: clamp(next(cur.val, rnd)), left: null, right: null };
      cur = cur.right;
      count++;
    }
    if (count < n) {
      spine.left = { val: clamp(next(spine.val, rnd)), left: null, right: null };
      spine = spine.left;
      count++;
    }
  }
  return levelFromTree(root);
}

const visible = [
  { args: [[3, 1, 4, 3, null, 1, 5]], expected: 4, note: 'The leaders are 3 (the root), 3 under 1, 4 and 5.' },
  { args: [[3, 3, null, 4, 2]], expected: 3, note: 'The second 3 ties the root, so it counts; 2 is below 3 and does not.' },
  { args: [[1]], expected: 1, note: 'The root is always a leader: nothing is above it.' },
  { args: [[5, 1, 6, 3, null, null, 7]], expected: 3, note: '3 is larger than its parent 1 but not than the root 5, so only 5, 6 and 7 count.' },
  { args: [[-1, -1, -2, null, -1]], expected: 3, note: 'Negative values work the same way: the three -1 nodes count, -2 does not.' },
];

// Hidden tests: a single negative node, a large value in the left subtree that must not leak into
// the right one, a strictly falling chain (only the root counts), a flat chain at the height cap
// (ties count), a small random tree, two 10^5-node random trees (one full range, one with many
// ties), and three 10^5-node combs whose root paths average about 310 nodes: rising
// values with dips, all equal values, and a random walk.
const hiddenInputs = [
  [-MAX_ABS],
  [1, MAX_ABS, 2, null, null, 3, 4],
  chain(MAX_HEIGHT, (i) => (i % 2 ? 'left' : 'right'), (i) => MAX_ABS - 3 * i),
  chain(MAX_HEIGHT, (i) => (i % 5 < 2 ? 'left' : 'right'), () => 42),
  randomTree(7, 100, -20, 20),
  randomTree(11, MAX_NODES, -MAX_ABS, MAX_ABS),
  randomTree(13, MAX_NODES, -3, 3),
  comb(17, MAX_NODES, -MAX_ABS, (v, rnd) => v + Math.floor(rnd() * 61) - 20),
  comb(19, MAX_NODES, 7, () => 7),
  comb(23, MAX_NODES, 0, (v, rnd) => v + Math.floor(rnd() * 201) - 100),
];

export const problem = {
  id: 'path-leaders',
  title: 'Path Leaders',
  difficulty: 'Medium',
  topics: ['trees'],
  patterns: ['Depth-First Search', 'Recursion', 'Pre-order'],
  timeLimitMs: 2000,
  argNames: ['root'],

  // Statement is trusted, author-written HTML. Never interpolate user input into it.
  statementHtml: `
    <p>You are given the <code>root</code> of a non-empty binary tree. A node is a
    <strong>leader</strong> when no node on the path from the root down to it (the root included)
    has a value greater than its own. A tie does not stop a node from leading, and the root is
    always a leader.</p>
    <p>Return the number of leaders in the tree.</p>
    <p>In the examples a tree is written in level order with <code>null</code> for a missing
    child, so <code>[3,1,4,3,null,1,5]</code> is 3 with children 1 and 4, where 1 has a left
    child 3 and 4 has children 1 and 5.</p>
    <p>The height is at most 500, so a recursive solution is safe in every language.</p>
  `,
  constraints: [
    '1 <= number of nodes <= 10^5',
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
    'To decide whether one node is a leader, which single number about the path above it do you actually need?',
    'How can a parent hand that number to its children without either child walking back up to the root?',
    'Should a node be compared with its parent only, or with something that covers every ancestor? Try [5,1,6,3].',
    'If two children share one running maximum variable, what happens to the right child after the left subtree finishes?',
  ],

  // Walkthrough prose, shown after a solve (docs/PROBLEM_FORMAT.md).
  explanationHtml: `
    <h4>Idea</h4>
    <p>Walk the tree from the root and pass each child the largest value seen on the path so far.
    A node is a leader when its value is at least that maximum; then it passes the larger of the
    two down. Start the root with minus infinity (or its own value) so it always counts.</p>
    <h4>Why it works</h4>
    <p>The only thing a node's verdict depends on is the maximum over its ancestors, and that
    maximum for a child is just <code>max(parent's maximum, parent's value)</code>. Passing it as
    a parameter gives each branch its own copy, so a large value in one subtree never affects a
    sibling subtree.</p>
    <h4>Complexity</h4>
    <p>O(n) time: each node is visited once and does constant work. O(h) extra space for the call
    stack, with h at most 500 here, or O(w) for a breadth-first queue.</p>
    <h4>Pitfall</h4>
    <p>Comparing a node only with its parent misses a larger ancestor further up. Using
    <code>&gt;</code> instead of <code>&gt;=</code> drops nodes that tie the maximum. Keeping the
    running maximum in one shared variable instead of a parameter lets the left subtree's values
    leak into the right one. Walking back up to the root for every node is correct but costs
    O(n * h).</p>
  `,

  // Neutral signature: starter code and harnesses for all 8 languages are generated from it
  // (src/js/engine/codegen.js). Solutions live in ./solutions, one file per language.
  signature: {
    name: 'goodNodes',
    params: [{ name: 'root', type: 'TreeNode' }],
    returns: 'int',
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
      return { ok: false, error: 'Enter the tree as a JSON array, for example [3,1,4,3,null,1,5].' };
    }
    const error = checkLevelArray(level);
    if (error) return { ok: false, error: `Tree ${error}.` };
    const nodes = level.filter((v) => v !== null).length;
    if (nodes < 1 || nodes > MAX_NODES) return { ok: false, error: 'The tree needs 1 to 10^5 nodes.' };
    if (!level.every((v) => v === null || (v >= -MAX_ABS && v <= MAX_ABS))) return { ok: false, error: 'Values must be from -10^4 to 10^4.' };
    if (heightOf(level) > MAX_HEIGHT) return { ok: false, error: 'The tree height must be at most 500.' };
    return { ok: true, args: [level] };
  },

  /** Custom inputs have no author-provided answer, so the reference supplies it. */
  solveReference: (args) => reference(args[0]),

  // Growth estimate after Accepted (docs/adr/0004-complexity-feedback.md). A random tree (height
  // about 4.3 ln n, under the 500 cap) over the full value range; walking each node's root path
  // again instead of carrying the maximum down is n * h.
  growth: {
    target: 'n',
    n: 'number of nodes',
    sizes: [2000, 4000, 8000, 16000, 32000, 64000, 128000, 256000, 512000],
    input: (n, seed) => [levelTree(n, mulberry32(seed), { shape: 'random', maxHeight: MAX_HEIGHT, min: -MAX_ABS, max: MAX_ABS })],
  },
};

export default problem;
