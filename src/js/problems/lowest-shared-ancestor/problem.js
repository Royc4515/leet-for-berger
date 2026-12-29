/**
 * Problem: Lowest Shared Ancestor
 *
 * The deepest node of a binary tree that has two given nodes in its subtree (a node counts as its
 * own ancestor). The classic answer is one post-order pass: a subtree reports the target it found,
 * and the first node where both sides report something is the answer.
 *
 * Changes from the usual statement: the targets are given by value (values are distinct) and the
 * answer is the ancestor's value, since node references cannot cross the judge as JSON. Height is
 * capped at 500 nodes, as in the other tree problems, so the natural recursion is safe in every
 * language (Python's default limit is 1000 frames); trees still have up to 10^4 nodes.
 */

import { mulberry32 } from '../../engine/rng.js';
import { treeFromLevel, levelFromTree, bstFromInsertions, checkLevelArray } from '../../engine/structures.js';
import { levelTree } from '../../engine/growth-inputs.js';

const MAX_NODES = 10000;
const MAX_HEIGHT = 500;
const MAX_ABS = 1e9;

/**
 * Reference: parent links by BFS, the ancestors of p in a set, then walk up from q until the walk
 * meets that set. Iterative, so it does not depend on the height cap.
 * @param {(number|null)[]} level tree in level-order form
 * @param {number} p value of a node in the tree
 * @param {number} q value of another node in the tree
 * @returns {number} value of the lowest node with both p and q in its subtree
 */
export function reference(level, p, q) {
  const root = treeFromLevel(level);
  const parent = new Map([[root, null]]);
  let nodeP = null;
  let nodeQ = null;
  const queue = [root];
  for (let h = 0; h < queue.length; h++) {
    const node = queue[h];
    if (node.val === p) nodeP = node;
    if (node.val === q) nodeQ = node;
    for (const child of [node.left, node.right]) {
      if (child) {
        parent.set(child, node);
        queue.push(child);
      }
    }
  }
  const ancestors = new Set();
  for (let n = nodeP; n; n = parent.get(n)) ancestors.add(n);
  let n = nodeQ;
  while (!ancestors.has(n)) n = parent.get(n);
  return n.val;
}

/** `count` distinct values in [-10^9, 10^9], drawn with a seeded generator. */
function distinctValues(rnd, count) {
  const seen = new Set();
  const out = [];
  while (out.length < count) {
    const v = Math.floor(rnd() * (2 * MAX_ABS + 1)) - MAX_ABS;
    if (!seen.has(v)) {
      seen.add(v);
      out.push(v);
    }
  }
  return out;
}

/** Relabels a level array's nodes with distinct random values. */
function relabel(rnd, level) {
  const vals = distinctValues(rnd, level.filter((v) => v !== null).length);
  let i = 0;
  return level.map((v) => (v === null ? null : vals[i++]));
}

/** Random shape with logarithmic expected height (a BST over shuffled ids), distinct values. */
function randomTree(rnd, n) {
  const ids = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  return relabel(rnd, levelFromTree(bstFromInsertions(ids)));
}

/** Two different random node values of a random tree with n nodes. */
function randomCase(seed, n) {
  const rnd = mulberry32(seed);
  const level = randomTree(rnd, n);
  const vals = level.filter((v) => v !== null);
  const i = Math.floor(rnd() * n);
  const j = (i + 1 + Math.floor(rnd() * (n - 1))) % n;
  return [level, vals[i], vals[j]];
}

/** The two deepest nodes in level order: a random tree whose targets sit at the bottom. */
function deepCase(seed, n) {
  const level = randomTree(mulberry32(seed), n);
  const vals = level.filter((v) => v !== null);
  return [level, vals[vals.length - 1], vals[vals.length - 2]];
}

/**
 * A chain of `depth` nodes; `side(i)` picks where node i hangs, `leaf(i)` adds a leaf on the other
 * side. Values are distinct: chain nodes 0..depth-1, leaves from 5000 up.
 */
function chain(depth, side, leaf = () => false) {
  const root = { val: 0, left: null, right: null };
  let cur = root;
  for (let i = 1; i < depth; i++) {
    const s = side(i);
    const node = { val: i, left: null, right: null };
    cur[s] = node;
    if (leaf(i)) cur[s === 'left' ? 'right' : 'left'] = { val: 5000 + i, left: null, right: null };
    cur = node;
  }
  return levelFromTree(root);
}

/** A root with two chains of `depth` nodes each: left values 1.., right values -1.. */
function twoArms(depth) {
  const root = { val: 0, left: null, right: null };
  let l = root;
  let r = root;
  for (let i = 1; i <= depth; i++) {
    l = l[i === 1 ? 'left' : i % 2 ? 'left' : 'right'] = { val: i, left: null, right: null };
    r = r[i === 1 ? 'right' : i % 2 ? 'right' : 'left'] = { val: -i, left: null, right: null };
  }
  return levelFromTree(root);
}

/** A perfect tree of the given depth, values 0..2^depth - 2 in level order. */
const perfectTree = (depth) => Array.from({ length: 2 ** depth - 1 }, (_, i) => i);

const visible = [
  {
    args: [[6, 2, 9, 7, 4, null, 1, null, null, 3, 8], 7, 8],
    expected: 2,
    note: '7 is in the left subtree of 2 and 8 is in its right subtree, so 2 is the lowest node above both.',
  },
  {
    args: [[6, 2, 9, 7, 4, null, 1, null, null, 3, 8], 2, 3],
    expected: 2,
    note: 'A node counts as its own ancestor: 3 is below 2, so the answer is 2 itself.',
  },
  { args: [[1, 2], 1, 2], expected: 1, note: 'The root is an ancestor of every node.' },
  {
    args: [[-5, 10, -3, null, 0, null, null, -8], -8, -3],
    expected: -5,
    note: '-8 is deep on the left and -3 is on the right, so they only meet at the root.',
  },
  { args: [[6, 2, 9, 7, 4, null, 1, null, null, 3, 8], 3, 8], expected: 4, note: 'Two siblings meet at their parent.' },
];

// Hidden tests: one target below the other at both ends of a chain at the height cap (given in
// either order), two leaves on a zigzag chain whose paths split near the top, the bottoms of two
// arms that only meet at the root, values that are not a search tree (so comparing values fails),
// a perfect tree from its two outermost leaves, and 10^4-node random trees, one with both targets
// at the bottom.
const hiddenInputs = [
  [[2, 1], 1, 2],
  [chain(MAX_HEIGHT, () => 'left'), 137, MAX_HEIGHT - 1],
  [chain(MAX_HEIGHT, (i) => (i % 2 ? 'left' : 'right')), MAX_HEIGHT - 1, 0],
  // The leaf beside chain node 3 and the bottom of the chain: their paths split at chain node 2.
  [chain(MAX_HEIGHT, (i) => (i % 2 ? 'left' : 'right'), (i) => i % 3 === 0), 5003, MAX_HEIGHT - 1],
  [twoArms(MAX_HEIGHT - 1), MAX_HEIGHT - 1, -(MAX_HEIGHT - 1)],
  [perfectTree(13), 4095, 8190],
  randomCase(41, 100),
  randomCase(43, MAX_NODES),
  randomCase(47, MAX_NODES),
  deepCase(53, MAX_NODES),
];

export const problem = {
  id: 'lowest-shared-ancestor',
  title: 'Lowest Shared Ancestor',
  difficulty: 'Medium',
  topics: ['trees'],
  patterns: ['Depth-First Search', 'Post-Order Recursion'],
  timeLimitMs: 2000,
  argNames: ['root', 'p', 'q'],

  // Statement is trusted, author-written HTML. Never interpolate user input into it.
  statementHtml: `
    <p>You are given the <code>root</code> of a binary tree whose node values are all different,
    and the values <code>p</code> and <code>q</code> of two different nodes in it.</p>
    <p>Return the <strong>value</strong> of their lowest shared ancestor: the deepest node that has
    both of them in its subtree. A node counts as an ancestor of itself, so if one target sits
    below the other, the answer is the upper one.</p>
    <p>The tree is not a search tree: values say nothing about where a node is. In the examples a
    tree is written in level order with <code>null</code> for a missing child. The height is at
    most 500, so a recursive solution is safe in every language.</p>
  `,
  constraints: [
    '2 <= number of nodes <= 10^4',
    '-10^9 <= Node.val <= 10^9, all values distinct',
    'The height of the tree is at most 500',
    'p != q, and both are values of nodes in the tree',
    'Target complexity: O(n) time, O(h) extra space for height h',
  ],
  examples: visible.slice(0, 3).map((t) => ({
    input: `root = ${JSON.stringify(t.args[0])}, p = ${t.args[1]}, q = ${t.args[2]}`,
    output: JSON.stringify(t.expected),
    explanation: t.note,
  })),

  // Socratic hint ladder, consumed by the AI Mentor (scripted provider today).
  hints: [
    'Standing at some node, what would you need to know about its left and right subtrees to decide it is the answer?',
    'If the left subtree holds one target and the right subtree holds the other, which node is the lowest above both?',
    'What should a subtree report back to its parent: a yes or no, or something more useful?',
    'When the current node is itself p or q, do you still need to look below it?',
  ],

  // Walkthrough prose, shown after a solve (docs/PROBLEM_FORMAT.md).
  explanationHtml: `
    <h4>Idea</h4>
    <p>Recurse after the children (post-order). Each call returns the target node found in its
    subtree, or nothing. An empty subtree returns nothing, and a node whose value is
    <code>p</code> or <code>q</code> returns itself. Otherwise look at both children: if both
    report a node, the current node is the answer; if only one does, pass that report up.</p>
    <h4>Why it works</h4>
    <p>The lowest shared ancestor is the only node where the two targets end up on different
    sides, or the upper target itself. Below it, at most one target is present, so the report
    climbs unchanged. At it, both sides report, or the node is a target and stops there, and from
    then on its report climbs to the root. Stopping at a target is safe because the other target,
    if it is below, has that target as the answer anyway.</p>
    <h4>Complexity</h4>
    <p>O(n) time: each node is visited at most once. O(h) extra space for the call stack, at most
    500 frames here.</p>
    <h4>Pitfall</h4>
    <p>Comparing values as in a search tree does not work: this tree has no order. And forgetting
    that a node is its own ancestor returns the parent of the upper target instead of the target
    itself.</p>
  `,

  // Neutral signature: starter code and harnesses for all 8 languages are generated from it
  // (src/js/engine/codegen.js). Solutions live in ./solutions, one file per language.
  signature: {
    name: 'lowestSharedAncestor',
    params: [
      { name: 'root', type: 'TreeNode' },
      { name: 'p', type: 'int' },
      { name: 'q', type: 'int' },
    ],
    returns: 'int',
  },

  /** Exactly 5 visible tests (detailed feedback). */
  visibleTests: visible.map(({ args, expected }) => ({ args, expected })),

  /** Exactly 10 hidden tests (pass/fail only). Expected values come from the reference. */
  hiddenTests: hiddenInputs.map((args) => ({ args, expected: reference(...args) })),

  /**
   * Custom input: three lines, the tree as a JSON array, then p, then q.
   * @param {string} raw
   * @returns {{ ok: true, args: unknown[] } | { ok: false, error: string }}
   */
  parseCustomInput(raw) {
    const lines = raw.trim().split('\n').map((l) => l.trim()).filter(Boolean);
    if (lines.length !== 3) return { ok: false, error: 'Enter three lines: the tree as a JSON array, then p, then q.' };
    let level;
    let p;
    let q;
    try {
      [level, p, q] = lines.map((l) => JSON.parse(l));
    } catch {
      return { ok: false, error: 'Each line must be valid JSON, for example [6,2,9,7,4] then 7 then 4.' };
    }
    const error = checkLevelArray(level);
    if (error) return { ok: false, error: `Tree ${error}.` };
    const vals = level.filter((v) => v !== null);
    if (vals.length < 2 || vals.length > MAX_NODES) return { ok: false, error: 'The tree needs 2 to 10^4 nodes.' };
    if (!vals.every((v) => v >= -MAX_ABS && v <= MAX_ABS)) return { ok: false, error: 'Values must be from -10^9 to 10^9.' };
    if (new Set(vals).size !== vals.length) return { ok: false, error: 'Node values must be distinct.' };
    if (heightOf(level) > MAX_HEIGHT) return { ok: false, error: 'The tree height must be at most 500.' };
    if (!Number.isInteger(p) || !vals.includes(p)) return { ok: false, error: 'p must be the value of a node in the tree.' };
    if (!Number.isInteger(q) || !vals.includes(q)) return { ok: false, error: 'q must be the value of a node in the tree.' };
    if (p === q) return { ok: false, error: 'p and q must be different.' };
    return { ok: true, args: [level, p, q] };
  },

  /** Custom inputs have no author-provided answer, so the reference supplies it. */
  solveReference: (args) => reference(args[0], args[1], args[2]),

  // Growth estimate after Accepted (docs/adr/0004-complexity-feedback.md). A random tree (height
  // about 4.3 ln n, under the 500 cap) with both targets among the last nodes in level order, so
  // they sit deep and the search cannot stop early; walking every node's subtree again to test
  // whether it holds both targets is n * h.
  growth: {
    target: 'n',
    n: 'number of nodes',
    sizes: [8000, 16000, 32000, 64000, 128000, 256000, 512000],
    input: (n, seed) => {
      const tree = levelTree(n, mulberry32(seed), { shape: 'random', maxHeight: MAX_HEIGHT, min: -MAX_ABS, max: MAX_ABS, bst: true });
      const vals = tree.filter((v) => v !== null);
      return [tree, vals[vals.length - 1], vals[vals.length - 2]];
    },
  },
};

/**
 * Height in nodes, iteratively (the custom input may be a deep chain).
 * @param {(number|null)[]} level
 */
function heightOf(level) {
  let frontier = [treeFromLevel(level)].filter(Boolean);
  let h = 0;
  while (frontier.length) {
    h++;
    frontier = frontier.flatMap((n) => [n.left, n.right].filter(Boolean));
  }
  return h;
}

export default problem;
