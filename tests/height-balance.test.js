import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32 } from '../src/js/engine/rng.js';
import { treeFromLevel, levelFromTree, checkLevelArray } from '../src/js/engine/structures.js';
import problem, { reference } from '../src/js/problems/height-balance/problem.js';

// Brute force: top-down, measuring both subtrees from scratch at every node. Independent of the
// iterative post-order reference.
function brute(level) {
  const h = (n) => (n ? 1 + Math.max(h(n.left), h(n.right)) : 0);
  const ok = (n) => !n || (Math.abs(h(n.left) - h(n.right)) <= 1 && ok(n.left) && ok(n.right));
  return ok(treeFromLevel(level));
}

// Half the trees grow by attaching to a random free slot (mostly unbalanced); the other half
// attach to the shallowest free slots with some noise, so balanced trees come up often too.
function randomTree(rnd, n) {
  if (!n) return [];
  const root = { val: 0, left: null, right: null };
  const slots = [[root, 'left', 1], [root, 'right', 1]];
  const shallow = rnd() < 0.5;
  for (let k = 1; k < n; k++) {
    if (shallow) slots.sort((a, b) => a[2] - b[2]);
    const s = shallow ? Math.floor(rnd() * Math.min(slots.length, 3)) : Math.floor(rnd() * slots.length);
    const [parent, side, depth] = slots.splice(s, 1)[0];
    const child = { val: Math.floor(rnd() * 201) - 100, left: null, right: null };
    parent[side] = child;
    slots.push([child, 'left', depth + 1], [child, 'right', depth + 1]);
  }
  return levelFromTree(root);
}

test('reference matches brute force on 2000 random trees, both answers well represented', () => {
  const rnd = mulberry32(110);
  const seen = { true: 0, false: 0 };
  for (let i = 0; i < 2000; i++) {
    const level = randomTree(rnd, Math.floor(rnd() * 40));
    const want = brute(level);
    seen[want]++;
    assert.equal(reference(level), want, JSON.stringify(level));
  }
  assert.ok(seen.true > 300 && seen.false > 300, JSON.stringify(seen));
});

test('visible expectations agree; 15 valid cases; both answers; 10^4-node trees, two of them deep', () => {
  assert.equal(problem.visibleTests.length, 5);
  assert.equal(problem.hiddenTests.length, 10);
  for (const t of problem.visibleTests) assert.equal(reference(...t.args), t.expected);
  const all = [...problem.visibleTests, ...problem.hiddenTests];
  for (const t of all) {
    assert.equal(checkLevelArray(t.args[0]), null);
    assert.equal(problem.parseCustomInput(JSON.stringify(t.args[0])).ok, true);
    assert.equal(brute(t.args[0]), t.expected);
  }
  assert.ok(problem.hiddenTests.some((t) => t.expected) && problem.hiddenTests.some((t) => !t.expected));
  const size = (t) => t.args[0].filter((v) => v !== null).length;
  const max = problem.hiddenTests.filter((t) => size(t) === 10000);
  assert.ok(max.length >= 2);
  assert.ok(max.some((t) => t.expected));
  // The deep cases: the sum of node depths is what a top-down check pays, here over 4 * 10^6.
  const depthSum = (level) => {
    let sum = 0;
    let frontier = [treeFromLevel(level)];
    for (let d = 1; frontier.length; d++) {
      sum += d * frontier.length;
      frontier = frontier.flatMap((n) => [n.left, n.right].filter(Boolean));
    }
    return sum;
  };
  assert.ok(max.filter((t) => depthSum(t.args[0]) > 4e6).length >= 2);
});

test('a -1 sentinel used as a height would pass the first hidden tree', () => {
  // Left subtree is broken (-1), right is empty (0): |-1 - 0| = 1 is the trap.
  const [first] = problem.hiddenTests;
  assert.deepEqual(first.args[0], [1, 2, null, 3, null, 4]);
  assert.equal(first.expected, false);
});

test('custom input parser rejects malformed, oversized and too tall trees', () => {
  assert.deepEqual(problem.parseCustomInput('[3,9,20,null,null,15,7]').args, [[3, 9, 20, null, null, 15, 7]]);
  assert.equal(problem.parseCustomInput('[]').ok, true);
  assert.equal(problem.parseCustomInput('[null]').ok, false);
  assert.equal(problem.parseCustomInput('[1,null]').ok, false);
  assert.equal(problem.parseCustomInput('[10001]').ok, false);
  assert.equal(problem.parseCustomInput('[-10000]').ok, true);
  assert.equal(problem.parseCustomInput('{}').ok, false);
  assert.equal(problem.parseCustomInput(JSON.stringify(Array.from({ length: 10001 }, () => 0))).ok, false);
  const tall = [0];
  for (let i = 1; i < 501; i++) tall.push(0, null);
  tall.pop();
  assert.equal(problem.parseCustomInput(JSON.stringify(tall)).ok, false);
  assert.equal(problem.parseCustomInput(JSON.stringify(tall.slice(0, -2))).ok, true);
  assert.equal(problem.solveReference([tall.slice(0, -2)]), false);
});
