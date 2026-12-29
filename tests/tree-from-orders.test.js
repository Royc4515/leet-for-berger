import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32 } from '../src/js/engine/rng.js';
import { levelFromTree, checkLevelArray } from '../src/js/engine/structures.js';
import problem, { reference, checkOrders } from '../src/js/problems/tree-from-orders/problem.js';

// Brute force: the textbook recursion on copied slices, finding each root with indexOf. Returns
// null when a root is missing from its inorder slice (the arrays cannot be one tree's orders).
// Independent of the stack-based reference and of the range check in checkOrders.
function bruteTree(pre, ino) {
  if (!pre.length) return ino.length ? undefined : null;
  const k = ino.indexOf(pre[0]);
  if (k === -1) return undefined;
  const left = bruteTree(pre.slice(1, k + 1), ino.slice(0, k));
  const right = bruteTree(pre.slice(k + 1), ino.slice(k + 1));
  if (left === undefined || right === undefined) return undefined;
  return { val: pre[0], left, right };
}

function orders(root, pre = [], ino = []) {
  if (!root) return [pre, ino];
  pre.push(root.val);
  orders(root.left, pre, ino);
  ino.push(root.val);
  orders(root.right, pre, ino);
  return [pre, ino];
}

const height = (n) => (n ? 1 + Math.max(height(n.left), height(n.right)) : 0);

/** A random tree of n distinct values, grown by attaching each node to a random free slot. */
function randomTree(rnd, n) {
  const pool = Array.from({ length: 4 * n + 4 }, (_, i) => i - 2 * n);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const root = { val: pool[0], left: null, right: null };
  const nodes = [root];
  while (nodes.length < n) {
    const parent = nodes[Math.floor(rnd() * nodes.length)];
    const side = rnd() < 0.5 ? 'left' : 'right';
    if (!parent[side]) {
      parent[side] = { val: pool[nodes.length], left: null, right: null };
      nodes.push(parent[side]);
    }
  }
  return root;
}

test('reference matches brute force on 1000 random trees, and checkOrders accepts them with the right height', () => {
  const rnd = mulberry32(105);
  for (let i = 0; i < 1000; i++) {
    const tree = randomTree(rnd, 1 + Math.floor(rnd() * 40));
    const [pre, ino] = orders(tree);
    const want = levelFromTree(tree);
    assert.deepEqual(reference(pre, ino), want, JSON.stringify([pre, ino]));
    assert.deepEqual(levelFromTree(bruteTree(pre, ino)), want);
    assert.deepEqual(checkOrders(pre, ino), { height: height(tree) });
  }
});

test('checkOrders rejects exactly the pairs that are not one tree\'s orders (1000 shuffled pairs)', () => {
  const rnd = mulberry32(106);
  let rejected = 0;
  for (let i = 0; i < 1000; i++) {
    const [pre, ino] = orders(randomTree(rnd, 1 + Math.floor(rnd() * 8)));
    // Swap two inorder values: sometimes still a valid pair (another tree), usually not.
    const a = Math.floor(rnd() * ino.length);
    const b = Math.floor(rnd() * ino.length);
    [ino[a], ino[b]] = [ino[b], ino[a]];
    const tree = bruteTree(pre, ino);
    const valid = tree !== undefined && JSON.stringify(orders(tree)) === JSON.stringify([pre, ino]);
    assert.equal('height' in checkOrders(pre, ino), valid, JSON.stringify([pre, ino]));
    if (valid) assert.deepEqual(reference(pre, ino), levelFromTree(tree));
    else rejected++;
  }
  assert.ok(rejected > 200, `the swaps produce many invalid pairs (${rejected})`);
});

test('visible expectations agree; 15 valid cases; two-node trees, height-cap chains and four 10^5-node trees', () => {
  assert.equal(problem.visibleTests.length, 5);
  assert.equal(problem.hiddenTests.length, 10);
  for (const t of problem.visibleTests) assert.deepEqual(reference(...t.args), t.expected);
  const heights = [];
  for (const t of [...problem.visibleTests, ...problem.hiddenTests]) {
    assert.equal(checkLevelArray(t.expected), null);
    const check = checkOrders(...t.args);
    assert.ok('height' in check && check.height <= 500, JSON.stringify(check));
    heights.push(check.height);
    assert.ok(t.args.flat().every((v) => Math.abs(v) <= 1e6));
  }
  for (const t of problem.hiddenTests.filter((c) => c.args[0].length <= 3000)) {
    assert.equal(problem.parseCustomInput(t.args.map((a) => JSON.stringify(a)).join('\n')).ok, true);
  }
  const hidden = problem.hiddenTests;
  assert.ok(hidden.some((t) => t.args[0].length === 2 && t.expected[1] === null), 'a lone right child');
  assert.ok(hidden.some((t) => t.args[0].length === 2 && t.expected[1] !== null), 'a lone left child');
  assert.ok(heights.filter((h) => h === 500).length >= 2, 'chains at the height cap');
  const big = hidden.filter((t) => t.args[0].length === 100000);
  assert.ok(big.length >= 4, 'max-size trees');
  // A deep spine above most of the nodes: a scan bounded by the current range walks about
  // n * 450 steps here, on whichever end it starts from.
  assert.ok(big.filter((t) => checkOrders(...t.args).height >= 450).length >= 2);
});

test('custom input parser enforces shapes, ranges, distinct values, a valid pair and the height cap', () => {
  const parse = (pre, ino) => problem.parseCustomInput(`${JSON.stringify(pre)}\n${JSON.stringify(ino)}`);
  assert.deepEqual(parse([3, 9, 20, 15, 7], [9, 3, 15, 20, 7]).args, [[3, 9, 20, 15, 7], [9, 3, 15, 20, 7]]);
  assert.equal(parse([1], [1]).ok, true);
  assert.equal(parse([], []).ok, false);
  assert.equal(parse([1, 2], [1]).ok, false);
  assert.equal(parse([1, 1], [1, 1]).ok, false);
  assert.equal(parse([1, 2], [1, 3]).ok, false);
  // Preorder [1,2,3] fits five tree shapes; the sixth ordering of inorder puts 3 left of the root
  // and 2 right of it, but preorder needs 2 right after the root, inside the left subtree.
  for (const ino of [[3, 2, 1], [2, 3, 1], [2, 1, 3], [1, 3, 2], [1, 2, 3]]) assert.equal(parse([1, 2, 3], ino).ok, true);
  assert.equal(parse([1, 2, 3], [3, 1, 2]).ok, false);
  assert.equal(parse([1, 2, 3, 4], [2, 4, 1, 3]).ok, false);
  assert.equal(parse([1000001], [1000001]).ok, false);
  assert.equal(parse([1.5], [1.5]).ok, false);
  assert.equal(parse(['1'], ['1']).ok, false);
  assert.equal(problem.parseCustomInput('[1]').ok, false);
  assert.equal(problem.parseCustomInput('[1]\nnope').ok, false);
  assert.equal(problem.parseCustomInput('{}\n{}').ok, false);
  const ids = (n) => Array.from({ length: n }, (_, i) => i);
  assert.equal(parse(ids(100001), ids(100001)).ok, false);
  // A right chain: preorder and inorder are equal, the height is n.
  assert.equal(parse(ids(500), ids(500)).ok, true);
  assert.equal(parse(ids(501), ids(501)).ok, false);
  // A 10^5-node chain must be rejected without overflowing the stack.
  assert.equal(parse(ids(100000), ids(100000).reverse()).ok, false);
});

test('growth input is a valid pair inside the value range', () => {
  const [pre, ino] = problem.growth.input(2000, 7);
  const check = checkOrders(pre, ino);
  assert.ok('height' in check && check.height <= 500);
  assert.equal(pre.length, 2000);
  assert.ok(pre.every((v) => Math.abs(v) <= 1e6));
  assert.notDeepEqual(ino, [...ino].sort((a, b) => a - b), 'inorder is not sorted');
});
