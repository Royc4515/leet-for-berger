import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32 } from '../src/js/engine/rng.js';
import { treeFromLevel, levelFromTree, checkLevelArray } from '../src/js/engine/structures.js';
import problem, { reference } from '../src/js/problems/tree-mirror/problem.js';

// Brute force: build a mirrored copy recursively, never touching the input. Independent of the
// in-place, breadth-first reference.
function brute(level) {
  const mirror = (n) => (n ? { val: n.val, left: mirror(n.right), right: mirror(n.left) } : null);
  return levelFromTree(mirror(treeFromLevel(level)));
}

function randomTree(rnd, n) {
  if (!n) return [];
  const root = { val: 0, left: null, right: null };
  const nodes = [root];
  while (nodes.length < n) {
    const parent = nodes[Math.floor(rnd() * nodes.length)];
    const side = rnd() < 0.5 ? 'left' : 'right';
    if (!parent[side]) {
      parent[side] = { val: Math.floor(rnd() * 201) - 100, left: null, right: null };
      nodes.push(parent[side]);
    }
  }
  return levelFromTree(root);
}

const height = (level) => {
  const h = (n) => (n ? 1 + Math.max(h(n.left), h(n.right)) : 0);
  return h(treeFromLevel(level));
};

test('reference matches brute force on 1000 random trees, and mirroring twice is the identity', () => {
  const rnd = mulberry32(226);
  for (let i = 0; i < 1000; i++) {
    const level = randomTree(rnd, Math.floor(rnd() * 40));
    const got = reference(level);
    assert.deepEqual(got, brute(level), JSON.stringify(level));
    assert.deepEqual(reference(got), level, JSON.stringify(level));
  }
});

test('visible expectations agree; 15 valid cases; empty tree, height-500 chains and two 10^4-node trees', () => {
  assert.equal(problem.visibleTests.length, 5);
  assert.equal(problem.hiddenTests.length, 10);
  for (const t of problem.visibleTests) assert.deepEqual(reference(...t.args), t.expected);
  for (const t of [...problem.visibleTests, ...problem.hiddenTests]) {
    assert.equal(checkLevelArray(t.args[0]), null);
    assert.equal(checkLevelArray(t.expected), null);
    assert.equal(problem.parseCustomInput(JSON.stringify(t.args[0])).ok, true);
  }
  const hidden = problem.hiddenTests;
  assert.ok(hidden.some((t) => t.args[0].length === 0), 'empty tree');
  assert.ok(hidden.filter((t) => height(t.args[0]) === 500).length >= 2, 'chains at the height cap');
  assert.ok(hidden.filter((t) => t.args[0].filter((v) => v !== null).length === 10000).length >= 2, 'two max-size trees');
  // Returning the input unchanged must fail: only the empty and single-node cases are symmetric.
  assert.ok(hidden.filter((t) => JSON.stringify(t.expected) !== JSON.stringify(t.args[0])).length >= 8);
});

test('a root-only swap fails at least one visible and several hidden cases', () => {
  const rootOnly = (level) => {
    const root = treeFromLevel(level);
    if (root) [root.left, root.right] = [root.right, root.left];
    return levelFromTree(root);
  };
  assert.ok(problem.visibleTests.some((t) => JSON.stringify(rootOnly(t.args[0])) !== JSON.stringify(t.expected)));
  assert.ok(problem.hiddenTests.filter((t) => JSON.stringify(rootOnly(t.args[0])) !== JSON.stringify(t.expected)).length >= 5);
});

test('custom input parser rejects malformed, oversized and too tall trees', () => {
  assert.deepEqual(problem.parseCustomInput('[4,2,7,1,3,6,9]').args, [[4, 2, 7, 1, 3, 6, 9]]);
  assert.equal(problem.parseCustomInput('[]').ok, true);
  assert.equal(problem.parseCustomInput('[null]').ok, false);
  assert.equal(problem.parseCustomInput('[1,null]').ok, false);
  assert.equal(problem.parseCustomInput('[101]').ok, false);
  assert.equal(problem.parseCustomInput('[-101]').ok, false);
  assert.equal(problem.parseCustomInput('{}').ok, false);
  assert.equal(problem.parseCustomInput('not json').ok, false);
  assert.equal(problem.parseCustomInput(JSON.stringify(Array(10001).fill(1))).ok, false);
  const tall = [0];
  for (let i = 1; i < 501; i++) tall.push(0, null);
  tall.pop();
  assert.equal(problem.parseCustomInput(JSON.stringify(tall)).ok, false);
  assert.equal(problem.parseCustomInput(JSON.stringify(tall.slice(0, -2))).ok, true);
});
