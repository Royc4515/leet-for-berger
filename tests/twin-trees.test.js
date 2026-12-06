import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32 } from '../src/js/engine/rng.js';
import { treeFromLevel, levelFromTree, checkLevelArray } from '../src/js/engine/structures.js';
import problem, { reference } from '../src/js/problems/twin-trees/problem.js';

// Brute force: serialize each tree pre-order with an explicit marker for every missing child,
// then compare strings. Independent of the reference's lock-step walk.
function brute(p, q) {
  const ser = (n) => (n ? `(${n.val},${ser(n.left)},${ser(n.right)})` : '#');
  return ser(treeFromLevel(p)) === ser(treeFromLevel(q));
}

function randomNodes(rnd, n, maxVal) {
  if (!n) return null;
  const root = { val: Math.floor(rnd() * maxVal), left: null, right: null };
  const nodes = [root];
  while (nodes.length < n) {
    const parent = nodes[Math.floor(rnd() * nodes.length)];
    const side = rnd() < 0.5 ? 'left' : 'right';
    if (!parent[side]) {
      parent[side] = { val: Math.floor(rnd() * maxVal), left: null, right: null };
      nodes.push(parent[side]);
    }
  }
  return root;
}

/** A copy of the tree with one random edit, or none: equal pairs must come up often. */
function mutate(rnd, level) {
  const root = treeFromLevel(level);
  const nodes = [];
  const stack = root ? [root] : [];
  while (stack.length) {
    const n = stack.pop();
    nodes.push(n);
    if (n.left) stack.push(n.left);
    if (n.right) stack.push(n.right);
  }
  const r = rnd();
  if (r < 0.4 || !nodes.length) return levelFromTree(root);
  const node = nodes[Math.floor(rnd() * nodes.length)];
  if (r < 0.6) node.val += 1;
  else if (r < 0.8) [node.left, node.right] = [node.right, node.left];
  else if (!node.left) node.left = { val: 0, left: null, right: null };
  else node.left = null;
  return levelFromTree(root);
}

test('reference matches brute force on 3000 random pairs', () => {
  const rnd = mulberry32(100);
  let equal = 0;
  for (let i = 0; i < 3000; i++) {
    const p = levelFromTree(randomNodes(rnd, Math.floor(rnd() * 12), 3));
    const q = i % 3 === 0 ? levelFromTree(randomNodes(rnd, Math.floor(rnd() * 12), 3)) : mutate(rnd, p);
    const want = brute(p, q);
    if (want) equal++;
    assert.equal(reference(p, q), want, `${JSON.stringify(p)} vs ${JSON.stringify(q)}`);
  }
  assert.ok(equal > 500, 'enough equal pairs to exercise the true branch');
});

test('visible expectations agree; 15 valid cases; max-size and deep-difference cases present', () => {
  assert.equal(problem.visibleTests.length, 5);
  assert.equal(problem.hiddenTests.length, 10);
  for (const t of problem.visibleTests) assert.equal(reference(...t.args), t.expected);
  for (const t of [...problem.visibleTests, ...problem.hiddenTests]) {
    assert.equal(brute(...t.args), t.expected);
    for (const level of t.args) assert.equal(checkLevelArray(level), null);
    const raw = t.args.map((a) => JSON.stringify(a)).join('\n');
    assert.equal(problem.parseCustomInput(raw).ok, true);
  }
  const size = (level) => level.filter((v) => v !== null).length;
  assert.ok(problem.hiddenTests.filter((t) => size(t.args[0]) === 10000).length >= 2);
  assert.ok(problem.hiddenTests.some((t) => t.expected === true && size(t.args[0]) === 10000));
  assert.ok(problem.hiddenTests.some((t) => size(t.args[0]) === 0 && size(t.args[1]) > 0));
  // Equal value sequences, different shapes: same sorted values, answer false.
  const sameValues = (t) => JSON.stringify(t.args[0].filter((v) => v !== null).sort()) === JSON.stringify(t.args[1].filter((v) => v !== null).sort());
  assert.ok(problem.hiddenTests.filter((t) => !t.expected && sameValues(t)).length >= 3);
  assert.ok(problem.hiddenTests.filter((t) => t.expected).length >= 2);
  assert.ok(problem.hiddenTests.filter((t) => !t.expected).length >= 5);
});

test('custom input parser accepts two trees and rejects malformed, oversized and too tall ones', () => {
  assert.deepEqual(problem.parseCustomInput('[1,2]\n[1,null,2]').args, [[1, 2], [1, null, 2]]);
  assert.deepEqual(problem.parseCustomInput('[]\n[]').args, [[], []]);
  assert.equal(problem.parseCustomInput('[1,2]').ok, false);
  assert.equal(problem.parseCustomInput('[1]\n[1]\n[1]').ok, false);
  assert.equal(problem.parseCustomInput('[1]\n{}').ok, false);
  assert.equal(problem.parseCustomInput('[1]\n[null]').ok, false);
  assert.equal(problem.parseCustomInput('[1,null]\n[1]').ok, false);
  assert.equal(problem.parseCustomInput('[10001]\n[1]').ok, false);
  assert.equal(problem.parseCustomInput('[1]\n[-10000]').ok, true);
  const tall = [0];
  for (let i = 1; i < 501; i++) tall.push(0, null);
  tall.pop();
  assert.equal(problem.parseCustomInput(`[1]\n${JSON.stringify(tall)}`).ok, false);
  assert.equal(problem.parseCustomInput(`[1]\n${JSON.stringify(tall.slice(0, -2))}`).ok, true);
  assert.equal(problem.solveReference([[1, 2], [1, null, 2]]), false);
});
