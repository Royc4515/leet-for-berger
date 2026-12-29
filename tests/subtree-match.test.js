import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32 } from '../src/js/engine/rng.js';
import { treeFromLevel, levelFromTree, checkLevelArray } from '../src/js/engine/structures.js';
import problem, { reference } from '../src/js/problems/subtree-match/problem.js';

// Brute force: serialize pre-order with a separator before every value and a marker for every
// missing child, then look for subRoot's text inside root's. Independent of the reference's
// node-by-node search, and the separators keep 2 from matching inside 22.
function brute(root, subRoot) {
  const ser = (n) => (n ? `,${n.val}${ser(n.left)}${ser(n.right)}` : ',#');
  return ser(treeFromLevel(root)).includes(ser(treeFromLevel(subRoot)));
}

function randomNodes(rnd, n, values) {
  if (!n) return null;
  const pick = () => values[Math.floor(rnd() * values.length)];
  const root = { val: pick(), left: null, right: null };
  const nodes = [root];
  while (nodes.length < n) {
    const parent = nodes[Math.floor(rnd() * nodes.length)];
    const side = rnd() < 0.5 ? 'left' : 'right';
    if (!parent[side]) {
      parent[side] = { val: pick(), left: null, right: null };
      nodes.push(parent[side]);
    }
  }
  return root;
}

/** All nodes of a tree, so a test can copy one subtree out and maybe edit it. */
function allNodes(root) {
  const out = [];
  const stack = root ? [root] : [];
  while (stack.length) {
    const n = stack.pop();
    out.push(n);
    if (n.left) stack.push(n.left);
    if (n.right) stack.push(n.right);
  }
  return out;
}

/** A copy of one of root's subtrees, sometimes with one small edit: true answers come up often. */
function pickSub(rnd, rootLevel, values) {
  const nodes = allNodes(treeFromLevel(rootLevel));
  const sub = treeFromLevel(levelFromTree(nodes[Math.floor(rnd() * nodes.length)]));
  const subNodes = allNodes(sub);
  const node = subNodes[Math.floor(rnd() * subNodes.length)];
  const r = rnd();
  if (r < 0.15) node.val = values[Math.floor(rnd() * values.length)];
  else if (r < 0.3) [node.left, node.right] = [node.right, node.left];
  else if (r < 0.4 && !node.left) node.left = { val: values[0], left: null, right: null };
  else if (r < 0.5 && node.left) node.left = null;
  return levelFromTree(sub);
}

test('reference matches brute force on 3000 random pairs, including colliding digits', () => {
  const rnd = mulberry32(572);
  const valueSets = [[1], [1, 2], [2, 22, 12, 1, -2], [0, 1, 2]];
  let found = 0;
  for (let i = 0; i < 3000; i++) {
    const values = valueSets[i % valueSets.length];
    const root = levelFromTree(randomNodes(rnd, 1 + Math.floor(rnd() * 14), values));
    const sub = i % 4 === 3 ? levelFromTree(randomNodes(rnd, 1 + Math.floor(rnd() * 4), values)) : pickSub(rnd, root, values);
    if (!sub.length) continue;
    const want = brute(root, sub);
    if (want) found++;
    assert.equal(reference(root, sub), want, `${JSON.stringify(root)} vs ${JSON.stringify(sub)}`);
  }
  assert.ok(found > 800 && found < 2500, `both answers come up often (${found} true)`);
});

test('visible expectations agree; 15 valid cases; the required hidden cases are present', () => {
  assert.equal(problem.visibleTests.length, 5);
  assert.equal(problem.hiddenTests.length, 10);
  for (const t of problem.visibleTests) assert.equal(reference(...t.args), t.expected);
  for (const t of [...problem.visibleTests, ...problem.hiddenTests]) {
    assert.equal(brute(...t.args), t.expected);
    for (const level of t.args) assert.equal(checkLevelArray(level), null);
    const raw = t.args.map((a) => JSON.stringify(a)).join('\n');
    assert.equal(problem.parseCustomInput(raw).ok, true);
  }
  const hidden = problem.hiddenTests;
  const size = (level) => level.filter((v) => v !== null).length;
  assert.ok(hidden.filter((t) => size(t.args[0]) === 10000).length >= 2);
  assert.ok(hidden.some((t) => t.expected && size(t.args[0]) === 10000));
  assert.ok(hidden.some((t) => !t.expected && size(t.args[0]) === 10000));
  assert.ok(hidden.some((t) => size(t.args[1]) >= 900));

  // Wrong answers that the hidden cases must catch, each on some hidden case.
  const loose = (root, sub) => {
    // Stops when subRoot runs out: accepts a candidate with extra children below.
    const prefix = (p, q) => !q || (!!p && p.val === q.val && prefix(p.left, q.left) && prefix(p.right, q.right));
    return allNodes(treeFromLevel(root)).some((n) => prefix(n, treeFromLevel(sub)));
  };
  const noMarkers = (root, sub) => {
    const ser = (n) => (n ? `,${n.val}${ser(n.left)}${ser(n.right)}` : '');
    return ser(treeFromLevel(root)).includes(ser(treeFromLevel(sub)));
  };
  const noSeparators = (root, sub) => {
    const ser = (n) => (n ? `${n.val}${ser(n.left)}${ser(n.right)}` : '#');
    return ser(treeFromLevel(root)).includes(ser(treeFromLevel(sub)));
  };
  const trailingSeparator = (root, sub) => {
    const ser = (n) => (n ? `${n.val},${ser(n.left)}${ser(n.right)}` : '#,');
    return ser(treeFromLevel(root)).includes(ser(treeFromLevel(sub)));
  };
  // Stops at the first node (level order) whose value equals subRoot's root: in [4,4,4,...] the
  // root and its left child fail, and only the right child matches.
  const firstCandidate = (root, sub) => {
    const s = treeFromLevel(sub);
    const queue = [treeFromLevel(root)];
    for (let h = 0; h < queue.length; h++) {
      const n = queue[h];
      if (n.val === s.val) return JSON.stringify(levelFromTree(n)) === JSON.stringify(sub);
      if (n.left) queue.push(n.left);
      if (n.right) queue.push(n.right);
    }
    return false;
  };
  for (const [name, wrong] of Object.entries({ loose, noMarkers, noSeparators, trailingSeparator, firstCandidate })) {
    assert.ok(hidden.some((t) => wrong(...t.args) !== t.expected), `${name} fails a hidden case`);
  }
});

test('custom input parser accepts two trees and rejects malformed, empty, oversized and too tall ones', () => {
  assert.deepEqual(problem.parseCustomInput('[3,4,5,1,2]\n[4,1,2]').args, [[3, 4, 5, 1, 2], [4, 1, 2]]);
  assert.equal(problem.parseCustomInput('[1,2]').ok, false);
  assert.equal(problem.parseCustomInput('[1]\n[1]\n[1]').ok, false);
  assert.equal(problem.parseCustomInput('[1]\n{}').ok, false);
  assert.equal(problem.parseCustomInput('[1]\n[null]').ok, false);
  assert.equal(problem.parseCustomInput('[]\n[1]').ok, false);
  assert.equal(problem.parseCustomInput('[1]\n[]').ok, false);
  assert.equal(problem.parseCustomInput('[1,null]\n[1]').ok, false);
  assert.equal(problem.parseCustomInput('[10001]\n[1]').ok, false);
  assert.equal(problem.parseCustomInput('[1]\n[-10000]').ok, true);
  assert.equal(problem.parseCustomInput(`[1]\n${JSON.stringify(Array(1001).fill(1))}`).ok, false);
  assert.equal(problem.parseCustomInput(`[1]\n${JSON.stringify(Array(1000).fill(1))}`).ok, true);
  assert.equal(problem.parseCustomInput(`${JSON.stringify(Array(10001).fill(1))}\n[1]`).ok, false);
  const tall = [0];
  for (let i = 1; i < 501; i++) tall.push(0, null);
  tall.pop();
  assert.equal(problem.parseCustomInput(`${JSON.stringify(tall)}\n[0]`).ok, false);
  assert.equal(problem.parseCustomInput(`${JSON.stringify(tall.slice(0, -2))}\n[0]`).ok, true);
  assert.equal(problem.solveReference([[1, null, 2, 3], [2, null, 3]]), false);
  assert.equal(problem.solveReference([[12], [2]]), false);
});
