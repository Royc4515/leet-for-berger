/**
 * Problem: Subtree Match
 *
 * Does some node of `root` carry a subtree that is an exact copy of `subRoot`? The classic answer
 * tries every node of `root` as a starting point and runs the Twin Trees comparison there,
 * O(m * n). The classic wrong answers: stopping the comparison when `subRoot` runs out (so a
 * candidate with extra children below still "matches"), comparing value sequences that forget
 * the shape, and serializing without null markers or separators, so the text of 22 contains 2.
 *
 * Height is capped at 500 so the natural recursion is safe in every language: the search descends
 * `root`, and each comparison continues below the current node, so the deepest chain of calls is
 * the height of `root` (Python's default limit is 1000 frames).
 */

import { mulberry32 } from '../../engine/rng.js';
import { levelTree } from '../../engine/growth-inputs.js';
import { treeFromLevel, levelFromTree, bstFromInsertions, checkLevelArray } from '../../engine/structures.js';

const MAX_ROOT = 10000;
const MAX_SUB = 1000;
const MAX_HEIGHT = 500;
const MAX_ABS = 10000;

/** Lock-step comparison of two node trees with an explicit stack (no recursion, any height). */
function sameTree(a0, b0) {
  const stack = [a0, b0];
  while (stack.length) {
    const b = stack.pop();
    const a = stack.pop();
    if (!a && !b) continue;
    if (!a || !b || a.val !== b.val) return false;
    stack.push(a.left, b.left, a.right, b.right);
  }
  return true;
}

/**
 * Reference: try every node of `root` as the top of a copy of `subRoot`. Iterative, so it does
 * not depend on the height cap (the custom input parser uses it on any valid tree).
 * @param {(number|null)[]} root tree in level-order form
 * @param {(number|null)[]} subRoot tree in level-order form
 * @returns {boolean}
 */
export function reference(root, subRoot) {
  const sub = treeFromLevel(subRoot);
  const stack = [treeFromLevel(root)];
  while (stack.length) {
    const node = stack.pop();
    if (!node) continue;
    if (node.val === sub?.val && sameTree(node, sub)) return true;
    stack.push(node.left, node.right);
  }
  return false;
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

/** Random shape in which every node holds `val`: only the shape can tell two subtrees apart. */
function flatTree(seed, n, val, maxHeight = MAX_HEIGHT) {
  return levelTree(n, mulberry32(seed), { shape: 'random', maxHeight, min: val, max: val });
}

/** Subtree sizes of every node, by a post-order pass over the level-order nodes. */
function nodesBySize(root) {
  const order = [root];
  for (let h = 0; h < order.length; h++) {
    if (order[h].left) order.push(order[h].left);
    if (order[h].right) order.push(order[h].right);
  }
  const size = new Map();
  for (let i = order.length - 1; i >= 0; i--) {
    const n = order[i];
    size.set(n, 1 + (size.get(n.left) || 0) + (size.get(n.right) || 0));
  }
  return { order, size };
}

/**
 * The subtree of `level` (as its own level array) whose size is closest to `target`, ties broken
 * by the later node in level order, so the pick sits deep in the tree.
 */
function subtreeNear(level, target) {
  const { order, size } = nodesBySize(treeFromLevel(level));
  let best = order[0];
  for (const n of order) {
    if (Math.abs(size.get(n) - target) <= Math.abs(size.get(best) - target)) best = n;
  }
  return levelFromTree(best);
}

/** The node that comes last in level order: on the deepest level. */
function deepestNode(root) {
  const queue = [root];
  for (let h = 0; h < queue.length; h++) {
    const n = queue[h];
    if (n.left) queue.push(n.left);
    if (n.right) queue.push(n.right);
  }
  return queue[queue.length - 1];
}

/** A copy of `level` with `edit(root, deepestNode)` applied. */
function editDeepest(level, edit) {
  const root = treeFromLevel(level);
  edit(root, deepestNode(root));
  return levelFromTree(root);
}

/** A copy of `level` without its deepest node: the copy ends one leaf early. */
function dropDeepest(level) {
  return editDeepest(level, (root, node) => {
    const stack = [root];
    while (stack.length) {
      const n = stack.pop();
      if (n.left === node) n.left = null;
      else if (n.right === node) n.right = null;
      if (n.left) stack.push(n.left);
      if (n.right) stack.push(n.right);
    }
  });
}

/**
 * A copy of `level` with only the deepest node moved: to the free slot beside it, or else under
 * its sibling. Same values, a different shape at the bottom.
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

/** A left chain of `depth` nodes holding `val`, except the bottom node, which holds `lastVal`. */
function chain(depth, val, lastVal) {
  const root = { val: depth === 1 ? lastVal : val, left: null, right: null };
  let cur = root;
  for (let i = 1; i < depth; i++) {
    cur.left = { val: i === depth - 1 ? lastVal : val, left: null, right: null };
    cur = cur.left;
  }
  return levelFromTree(root);
}

const visible = [
  { args: [[3, 4, 5, 1, 2], [4, 1, 2]], expected: true, note: 'The left child of the root, 4 with children 1 and 2, is an exact copy of subRoot.' },
  { args: [[3, 4, 5, 1, 2, null, null, null, null, 0], [4, 1, 2]], expected: false, note: 'The node 4 starts the same way, but its child 2 has a child 0 that subRoot does not have. A subtree runs all the way down to the leaves.' },
  { args: [[1, null, 2, 3], [2, null, 3]], expected: false, note: 'Node 2 has 3 as its left child; in subRoot, 3 is the right child. Same values, different shape.' },
  { args: [[5, 5, 5, null, 5], [5]], expected: true, note: 'A single node matches any leaf with the same value.' },
  { args: [[1, 2, 3], [1, 2, 3]], expected: true, note: 'The whole tree is a subtree of itself.' },
];

const big1 = randomTree(41, MAX_ROOT);
const big2 = randomTree(43, MAX_ROOT);
const mid = randomTree(47, 2000);
const flat1 = flatTree(53, MAX_ROOT, 1, 60);
const flat2 = flatTree(59, MAX_ROOT, 7, 80);

// Hidden tests: one node; values whose text collides when serialized without separators or
// null markers (122 and 22 contain 2; 1 then 2 reads as 12, and node 1 with a right child 2 reads
// like subRoot without markers); a first candidate with an extra child below, then an exact copy
// beside it (the search must go on after a failure); a copy that stops one leaf early at 10^4
// nodes; a copy with the deepest node moved (same values, different shape); a deep exact copy at
// 10^4 nodes; 10^4-node trees where every value is equal, so only the shape decides, once with a
// true match that ends at root's leaves and once with a near miss at the very bottom (the worst
// case for the O(m * n) search); a height-500 chain whose only match starts at depth 200.
const hiddenInputs = [
  [[-7], [-7]],
  [[12, 22, -2, 122, null, 21], [2]],
  [[5, 3, 1, 12, null, null, 2], [1, 2]],
  [[4, 4, 4, 1, 2, 1, 2, null, null, 3], [4, 1, 2]],
  [mid, moveDeepest(subtreeNear(mid, 300))],
  [big1, dropDeepest(subtreeNear(big1, 600))],
  [big2, subtreeNear(big2, MAX_SUB)],
  [flat1, subtreeNear(flat1, 400)],
  [flat2, editDeepest(subtreeNear(flat2, MAX_SUB), (_, n) => { n.val = 8; })],
  [chain(MAX_HEIGHT, 1, 2), chain(300, 1, 2)],
];

export const problem = {
  id: 'subtree-match',
  title: 'Subtree Match',
  difficulty: 'Easy',
  topics: ['trees'],
  patterns: ['Depth-First Search', 'Recursion', 'String Matching'],
  timeLimitMs: 2000,
  argNames: ['root', 'subRoot'],

  // Statement is trusted, author-written HTML. Never interpolate user input into it.
  statementHtml: `
    <p>You are given the roots <code>root</code> and <code>subRoot</code> of two binary trees.
    Return <code>true</code> if some node of <code>root</code> has a subtree with exactly the same
    shape and the same values as <code>subRoot</code>. Otherwise return <code>false</code>.</p>
    <p>The subtree of a node is that node together with <strong>all</strong> of its descendants,
    down to the leaves. The whole tree counts as a subtree of itself.</p>
    <p>In the examples a tree is written in level order with <code>null</code> for a missing
    child, so <code>[1,null,2]</code> is 1 with a right child 2 and no left child.</p>
    <p>Each tree has height at most 500, so a recursive solution is safe in every language.</p>
  `,
  constraints: [
    '1 <= number of nodes in root <= 10^4 (raised from LeetCode\'s 2000)',
    '1 <= number of nodes in subRoot <= 1000',
    'The height of each tree is at most 500',
    '-10^4 <= Node.val <= 10^4',
    'Target complexity: O(m * n) time for m nodes in root and n in subRoot, O(h) extra space for height h',
  ],
  examples: visible.slice(0, 3).map((t) => ({
    input: `root = ${JSON.stringify(t.args[0])}, subRoot = ${JSON.stringify(t.args[1])}`,
    output: JSON.stringify(t.expected),
    explanation: t.note,
  })),

  // Socratic hint ladder, consumed by the AI Mentor (scripted provider today).
  hints: [
    'If you had a function that tells whether two trees are identical, at which nodes of root would you call it?',
    'When the comparison runs out of subRoot but the node in root still has a child, is that a match?',
    'Should the search stop at the first node whose value equals the root of subRoot, or keep looking when that comparison fails?',
    'If you turned both trees into strings and searched for one inside the other, what would stop the text of 2 from matching inside 22, or [1,2] from matching [1,null,2]?',
  ],

  // Walkthrough prose, shown after a solve (docs/PROBLEM_FORMAT.md).
  explanationHtml: `
    <h4>Idea</h4>
    <p>Visit every node of <code>root</code> and ask whether the tree starting there is identical
    to <code>subRoot</code>, using the lock-step comparison from Twin Trees. Return
    <code>true</code> at the first success, and keep searching both children after a failure.</p>
    <h4>Why it works</h4>
    <p>A subtree is determined by its top node: it is that node and everything below it. So the
    answer is yes exactly when one of the m candidate tops passes the identity check, and the
    search tries all of them.</p>
    <h4>Complexity</h4>
    <p>O(m * n) time in the worst case, since each of the m comparisons stops after at most n
    node pairs; O(h) extra space for the call stack. A faster O(m + n) route serializes both
    trees in pre-order with a marker for every missing child and a separator before every value,
    then looks for the text of <code>subRoot</code> inside the text of <code>root</code> with a
    linear string matcher such as KMP.</p>
    <h4>Pitfall</h4>
    <p>Stopping the comparison when <code>subRoot</code> runs out accepts a candidate that has
    extra children below. Serializing without null markers forgets the shape, and without a
    separator before each value the text of <code>22</code> contains <code>2</code> and
    <code>12</code> reads the same as 1 then 2.</p>
  `,

  // Neutral signature: starter code and harnesses for all 8 languages are generated from it
  // (src/js/engine/codegen.js). Solutions live in ./solutions, one file per language.
  signature: {
    name: 'isSubtree',
    params: [
      { name: 'root', type: 'TreeNode' },
      { name: 'subRoot', type: 'TreeNode' },
    ],
    returns: 'bool',
  },

  /** Exactly 5 visible tests (detailed feedback). */
  visibleTests: visible.map(({ args, expected }) => ({ args, expected })),

  /** Exactly 10 hidden tests (pass/fail only). Expected values come from the reference. */
  hiddenTests: hiddenInputs.map((args) => ({ args, expected: reference(...args) })),

  /**
   * Custom input: two lines, root then subRoot, each the tree in level order as a JSON array.
   * @param {string} raw
   * @returns {{ ok: true, args: unknown[] } | { ok: false, error: string }}
   */
  parseCustomInput(raw) {
    const lines = raw.trim().split('\n').map((l) => l.trim()).filter(Boolean);
    if (lines.length !== 2) return { ok: false, error: 'Enter two lines: root and subRoot, each a JSON array in level order, for example [4,1,2].' };
    const trees = [];
    for (const [i, line] of lines.entries()) {
      const name = i === 0 ? 'root' : 'subRoot';
      const limit = i === 0 ? MAX_ROOT : MAX_SUB;
      let level;
      try {
        level = JSON.parse(line);
      } catch {
        return { ok: false, error: `Tree ${name} must be a JSON array, for example [1,2,3].` };
      }
      const error = checkLevelArray(level);
      if (error) return { ok: false, error: `Tree ${name}: ${error}.` };
      const count = level.filter((v) => v !== null).length;
      if (count < 1) return { ok: false, error: `Tree ${name} must have at least one node.` };
      if (count > limit) return { ok: false, error: `Tree ${name}: at most ${i === 0 ? '10^4' : '1000'} nodes.` };
      if (!level.every((v) => v === null || (v >= -MAX_ABS && v <= MAX_ABS))) return { ok: false, error: `Tree ${name}: values must be from -10^4 to 10^4.` };
      if (height(level) > MAX_HEIGHT) return { ok: false, error: `Tree ${name}: the height must be at most 500.` };
      trees.push(level);
    }
    return { ok: true, args: trees };
  },

  /** Custom inputs have no author-provided answer, so the reference supplies it. */
  solveReference: (args) => reference(args[0], args[1]),

  // Growth estimate after Accepted (docs/adr/0004-complexity-feedback.md). n counts root; subRoot
  // is fixed at 31 nodes, so O(m * n) and the O(m + n) string match both read linear. Every value
  // is 0 except subRoot's deepest node, which holds 1: the answer is false, no solution can stop
  // early, and no comparison can stop at the top node's value, so each one walks into the shape.
  growth: {
    target: 'n',
    n: 'number of nodes in root (subRoot fixed at 31 nodes)',
    sizes: [2000, 4000, 8000, 16000, 32000, 64000, 128000, 256000, 512000],
    input: (n, seed) => {
      const sub = levelTree(31, mulberry32(seed + 1), { shape: 'complete', min: 0, max: 0 });
      sub[sub.length - 1] = 1;
      return [levelTree(n, mulberry32(seed), { shape: 'random', maxHeight: MAX_HEIGHT, min: 0, max: 0 }), sub];
    },
  },
};

export default problem;
