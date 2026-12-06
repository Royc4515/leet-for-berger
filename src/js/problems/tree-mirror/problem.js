/**
 * Problem: Tree Mirror
 *
 * Swap the left and right children of every node and return the root: the tree's mirror image.
 * The smallest tree recursion that changes the structure instead of reading it. Classic wrong
 * answers: swapping only at the root, swapping values instead of subtrees in a way that loses a
 * branch, and returning the input unchanged (which only passes on symmetric trees).
 *
 * Height is capped at 500 so the natural recursion is safe in every language (Python's default
 * limit is 1000 frames); the trees still have up to 10^4 nodes.
 */

import { mulberry32 } from '../../engine/rng.js';
import { levelTree } from '../../engine/growth-inputs.js';
import { treeFromLevel, levelFromTree, bstFromInsertions, checkLevelArray } from '../../engine/structures.js';

const MAX_NODES = 10000;
const MAX_HEIGHT = 500;
const MAX_ABS = 100;

/**
 * Reference: breadth-first, swapping each node's children as it leaves the queue. Iterative, so
 * it does not depend on the height cap.
 * @param {(number|null)[]} level tree in level-order form
 * @returns {(number|null)[]} the mirrored tree in level-order form
 */
export function reference(level) {
  const root = treeFromLevel(level);
  const queue = root ? [root] : [];
  for (let h = 0; h < queue.length; h++) {
    const node = queue[h];
    [node.left, node.right] = [node.right, node.left];
    if (node.left) queue.push(node.left);
    if (node.right) queue.push(node.right);
  }
  return levelFromTree(root);
}

/**
 * Number of levels, iteratively, so the parser can reject trees taller than the cap.
 * @param {(number|null)[]} level
 * @returns {number}
 */
function height(level) {
  let frontier = [treeFromLevel(level)].filter(Boolean);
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

/** A chain of `depth` nodes; `side(i)` picks where node i hangs, `leaf(i)` adds a leaf on the other side. */
function chain(depth, side, leaf = () => false) {
  const root = { val: 0, left: null, right: null };
  let cur = root;
  for (let i = 1; i < depth; i++) {
    const s = side(i);
    const node = { val: (i % (2 * MAX_ABS + 1)) - MAX_ABS, left: null, right: null };
    cur[s] = node;
    if (leaf(i)) cur[s === 'left' ? 'right' : 'left'] = { val: i % 50, left: null, right: null };
    cur = node;
  }
  return levelFromTree(root);
}

const visible = [
  { args: [[4, 2, 7, 1, 3, 6, 9]], expected: [4, 7, 2, 9, 6, 3, 1], note: 'Every level reads right to left after the swap.' },
  { args: [[2, 1, 3]], expected: [2, 3, 1], note: 'The two children of the root change places.' },
  { args: [[]], expected: [], note: 'An empty tree stays empty.' },
  { args: [[1, 2]], expected: [1, null, 2], note: 'A left child becomes a right child.' },
  { args: [[5, 3, 8, null, 4, 7]], expected: [5, 8, 3, null, 7, 4], note: 'Swapping only at the root is not enough: 3 and 8 swap their children too.' },
];

// Hidden tests: the empty tree and a single node, chains at the height cap on either side and
// zigzagging with leaves (a solution that swaps only near the root, or recurses into one side
// only, fails these), a perfect tree with distinct values, and 10^4-node trees.
const hiddenInputs = [
  [],
  [-7],
  chain(MAX_HEIGHT, () => 'left'),
  chain(MAX_HEIGHT, () => 'right'),
  chain(MAX_HEIGHT, (i) => (i % 2 ? 'left' : 'right'), (i) => i % 3 === 0),
  Array.from({ length: 15 }, (_, i) => i + 1),
  randomTree(7, 100),
  randomTree(11, MAX_NODES),
  randomTree(13, MAX_NODES),
  Array.from({ length: 2 ** 13 - 1 }, (_, i) => (i % (2 * MAX_ABS + 1)) - MAX_ABS),
];

export const problem = {
  id: 'tree-mirror',
  title: 'Tree Mirror',
  difficulty: 'Easy',
  topics: ['trees'],
  patterns: ['Depth-First Search', 'Recursion'],
  timeLimitMs: 2000,
  argNames: ['root'],

  // Statement is trusted, author-written HTML. Never interpolate user input into it.
  statementHtml: `
    <p>You are given the <code>root</code> of a binary tree. Turn it into its <strong>mirror
    image</strong>: for every node, swap its left and right children. Return the root of the
    mirrored tree.</p>
    <p>In the examples a tree is written in level order with <code>null</code> for a missing
    child, so <code>[4,2,7,1,3,6,9]</code> is 4 with children 2 and 7, where 2 has children 1
    and 3 and 7 has children 6 and 9. Its mirror is <code>[4,7,2,9,6,3,1]</code>.</p>
    <p>You may rearrange the given nodes in place or build new ones. The height is at most 500,
    so a recursive solution is safe in every language.</p>
  `,
  constraints: [
    '0 <= number of nodes <= 10^4 (raised from LeetCode\'s 100)',
    'The height of the tree is at most 500',
    '-100 <= Node.val <= 100',
    'Target complexity: O(n) time, O(h) extra space for height h',
  ],
  examples: visible.slice(0, 3).map((t) => ({
    input: `root = ${JSON.stringify(t.args[0])}`,
    output: JSON.stringify(t.expected),
    explanation: t.note,
  })),

  // Socratic hint ladder, consumed by the AI Mentor (scripted provider today).
  hints: [
    'Draw a small tree and its mirror. What happened to the root\'s two subtrees, and what happened inside each of them?',
    'If both subtrees were already mirrored, what is the one thing left to do at the root?',
    'What should the mirror of an empty tree be, and why is that a good base case?',
    'Without recursion: if you visit every node once, from a queue or a stack, what can you do at each visit?',
  ],

  // Walkthrough prose, shown after a solve (docs/PROBLEM_FORMAT.md).
  explanationHtml: `
    <h4>Idea</h4>
    <p>The mirror of a tree is the root with its two subtrees swapped, each of them mirrored too.
    Recurse: the empty tree stays empty, and any other node mirrors its left and right subtrees,
    then hangs the mirrored left one on the right and the mirrored right one on the left.</p>
    <h4>Why it works</h4>
    <p>A mirror reverses every left and right choice on every path from the root. Swapping the
    children of every node does exactly that, and the order of the swaps does not matter, since
    each one touches only its own node's two pointers. So a pre-order, post-order or level-order
    visit all give the same tree.</p>
    <h4>Complexity</h4>
    <p>O(n) time: each node is visited once and does a constant amount of work. O(h) extra space
    for the call stack, where the height h is at most 500 here; a queue-based version uses O(w)
    for the widest level instead.</p>
    <h4>Pitfall</h4>
    <p>Assigning <code>root.left = mirror(root.right)</code> and then
    <code>root.right = mirror(root.left)</code> reads the left child after it was overwritten, so
    one subtree is lost. Keep both results in locals first, or swap the pointers before
    recursing. Swapping only at the root leaves every deeper level unchanged.</p>
  `,

  // Neutral signature: starter code and harnesses for all 8 languages are generated from it
  // (src/js/engine/codegen.js). Solutions live in ./solutions, one file per language.
  signature: {
    name: 'invertTree',
    params: [{ name: 'root', type: 'TreeNode' }],
    returns: 'TreeNode',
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
      return { ok: false, error: 'Enter the tree as a JSON array, for example [4,2,7,1,3,6,9].' };
    }
    const error = checkLevelArray(level);
    if (error) return { ok: false, error: `Tree ${error}.` };
    if (level.filter((v) => v !== null).length > MAX_NODES) return { ok: false, error: 'At most 10^4 nodes.' };
    if (!level.every((v) => v === null || (v >= -MAX_ABS && v <= MAX_ABS))) return { ok: false, error: 'Values must be from -100 to 100.' };
    if (height(level) > MAX_HEIGHT) return { ok: false, error: 'The tree height must be at most 500.' };
    return { ok: true, args: [level] };
  },

  /** Custom inputs have no author-provided answer, so the reference supplies it. */
  solveReference: (args) => reference(args[0]),

  // Growth estimate after Accepted (docs/adr/0004-complexity-feedback.md). A random tree (height
  // about 4.3 ln n, under the 500 cap): every node must be swapped, so no solution can stop early,
  // and copying the whole subtree again at each node would be n * h.
  growth: {
    target: 'n',
    n: 'number of nodes',
    sizes: [2000, 4000, 8000, 16000, 32000, 64000, 128000, 256000, 512000],
    input: (n, seed) => [levelTree(n, mulberry32(seed), { shape: 'random', maxHeight: MAX_HEIGHT, min: -MAX_ABS, max: MAX_ABS })],
  },
};

export default problem;
