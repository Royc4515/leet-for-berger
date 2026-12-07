import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32 } from '../src/js/engine/rng.js';
import { treeFromLevel, levelFromTree, checkLevelArray } from '../src/js/engine/structures.js';
import problem, { reference } from '../src/js/problems/path-leaders/problem.js';

// Brute force: record every node's parent, then for each node walk all the way up to the root
// and check no ancestor is larger. O(n * h), independent of the reference's carried maximum.
function brute(level) {
  const nodes = [];
  const parent = new Map();
  const stack = [[treeFromLevel(level), null]];
  while (stack.length) {
    const [n, p] = stack.pop();
    if (!n) continue;
    nodes.push(n);
    parent.set(n, p);
    stack.push([n.left, n], [n.right, n]);
  }
  let count = 0;
  for (const n of nodes) {
    let ok = true;
    for (let a = parent.get(n); a; a = parent.get(a)) if (a.val > n.val) ok = false;
    if (ok) count++;
  }
  return count;
}

function randomTree(rnd, n, lo, hi) {
  const root = { val: lo + Math.floor(rnd() * (hi - lo + 1)), left: null, right: null };
  const nodes = [root];
  while (nodes.length < n) {
    const parent = nodes[Math.floor(rnd() * nodes.length)];
    const side = rnd() < 0.5 ? 'left' : 'right';
    if (!parent[side]) {
      parent[side] = { val: lo + Math.floor(rnd() * (hi - lo + 1)), left: null, right: null };
      nodes.push(parent[side]);
    }
  }
  return levelFromTree(root);
}

test('reference matches brute force on 1500 random trees', () => {
  const rnd = mulberry32(1448);
  for (let i = 0; i < 1500; i++) {
    const n = 1 + Math.floor(rnd() * 20);
    // Narrow ranges make ties common, so a strict comparison would be caught.
    const level = i % 3 === 0 ? randomTree(rnd, n, -3, 3) : randomTree(rnd, n, -10000, 10000);
    assert.equal(reference(level), brute(level), JSON.stringify(level));
  }
});

test('visible expectations agree; 15 valid cases; 10^5-node trees', () => {
  assert.equal(problem.visibleTests.length, 5);
  assert.equal(problem.hiddenTests.length, 10);
  for (const t of problem.visibleTests) assert.equal(reference(...t.args), t.expected);
  for (const t of [...problem.visibleTests, ...problem.hiddenTests]) {
    assert.equal(checkLevelArray(t.args[0]), null);
    assert.equal(problem.parseCustomInput(JSON.stringify(t.args[0])).ok, true);
  }
  assert.ok(problem.hiddenTests.filter((t) => t.args[0].filter((v) => v !== null).length === 100000).length >= 2);
});

test('hidden tests catch the classic wrong answers', () => {
  // Compares each node with its parent only.
  const parentOnly = (level) => {
    let count = 0;
    const stack = [[treeFromLevel(level), -Infinity]];
    while (stack.length) {
      const [n, p] = stack.pop();
      if (!n) continue;
      if (n.val >= p) count++;
      stack.push([n.left, n.val], [n.right, n.val]);
    }
    return count;
  };
  // Strict comparison: ties do not count.
  const strict = (level) => {
    let count = 0;
    const stack = [[treeFromLevel(level), -Infinity]];
    while (stack.length) {
      const [n, m] = stack.pop();
      if (!n) continue;
      if (n.val > m) count++;
      stack.push([n.left, Math.max(m, n.val)], [n.right, Math.max(m, n.val)]);
    }
    return count;
  };
  // One shared running maximum, updated in pre-order and never restored.
  const shared = (level) => {
    let count = 0;
    let max = -Infinity;
    const walk = (n) => {
      if (!n) return;
      if (n.val >= max) {
        count++;
        max = n.val;
      }
      walk(n.left);
      walk(n.right);
    };
    walk(treeFromLevel(level));
    return count;
  };
  for (const wrong of [parentOnly, strict, shared]) {
    assert.ok(problem.hiddenTests.some((t) => wrong(t.args[0]) !== t.expected), wrong.name);
  }
});

test('custom input parser', () => {
  assert.deepEqual(problem.parseCustomInput('[3,1,4,3,null,1,5]').args, [[3, 1, 4, 3, null, 1, 5]]);
  assert.equal(problem.parseCustomInput('[]').ok, false);
  assert.equal(problem.parseCustomInput('[10001]').ok, false);
  assert.equal(problem.parseCustomInput('[-10001]').ok, false);
  assert.equal(problem.parseCustomInput('[1,null,null,2]').ok, false);
  assert.equal(problem.parseCustomInput('[1.5]').ok, false);
  assert.equal(problem.parseCustomInput('nope').ok, false);
  const deep = [0];
  for (let i = 1; i <= 500; i++) deep.push(null, i);
  assert.equal(problem.parseCustomInput(JSON.stringify(deep)).ok, false, 'height 501 is rejected');
  assert.equal(problem.parseCustomInput(JSON.stringify(deep.slice(0, -2))).ok, true, 'height 500 is accepted');
});
