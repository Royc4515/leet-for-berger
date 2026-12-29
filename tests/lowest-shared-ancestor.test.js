import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32 } from '../src/js/engine/rng.js';
import { treeFromLevel, levelFromTree, checkLevelArray } from '../src/js/engine/structures.js';
import problem, { reference } from '../src/js/problems/lowest-shared-ancestor/problem.js';

/** Every node with its depth and the set of values in its subtree. */
function subtrees(level) {
  const out = [];
  const walk = (n, depth) => {
    if (!n) return new Set();
    const vals = new Set([n.val, ...walk(n.left, depth + 1), ...walk(n.right, depth + 1)]);
    out.push({ val: n.val, depth, vals });
    return vals;
  };
  walk(treeFromLevel(level), 0);
  return out;
}

// Brute force: of all nodes whose subtree holds both targets, the deepest one. No parent links and
// no post-order reports.
function brute(level, p, q, all = subtrees(level)) {
  let best = null;
  for (const s of all) {
    if (s.vals.has(p) && s.vals.has(q) && (!best || s.depth > best.depth)) best = s;
  }
  return best.val;
}

/** Random shape by attaching each new node under a random free slot; distinct values with negatives. */
function randomTree(rnd, n) {
  const vals = Array.from({ length: 40 }, (_, i) => i * 7 - 120);
  for (let i = vals.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [vals[i], vals[j]] = [vals[j], vals[i]];
  }
  const root = { val: vals[0], left: null, right: null };
  const all = [root];
  while (all.length < n) {
    const parent = all[Math.floor(rnd() * all.length)];
    const side = rnd() < 0.5 ? 'left' : 'right';
    if (!parent[side]) {
      parent[side] = { val: vals[all.length], left: null, right: null };
      all.push(parent[side]);
    }
  }
  return levelFromTree(root);
}

test('reference matches brute force on 1500 random trees, every pair of targets', () => {
  const rnd = mulberry32(236);
  let selfAncestor = 0;
  let cases = 0;
  for (let i = 0; i < 1500; i++) {
    const n = 2 + Math.floor(rnd() * 25);
    const level = randomTree(rnd, n);
    const vals = level.filter((v) => v !== null);
    const all = subtrees(level);
    for (const p of vals) {
      for (const q of vals) {
        if (p === q) continue;
        const want = brute(level, p, q, all);
        if (want === p || want === q) selfAncestor++;
        cases++;
        assert.equal(reference(level, p, q), want, `${JSON.stringify(level)} p=${p} q=${q}`);
      }
    }
  }
  assert.ok(cases > 100000);
  assert.ok(selfAncestor > 10000);
});

test('5 visible and 10 hidden cases, all valid; every case agrees with brute force', () => {
  assert.equal(problem.visibleTests.length, 5);
  assert.equal(problem.hiddenTests.length, 10);
  for (const t of [...problem.visibleTests, ...problem.hiddenTests]) {
    assert.equal(checkLevelArray(t.args[0]), null);
    const raw = t.args.map((a) => JSON.stringify(a)).join('\n');
    assert.equal(problem.parseCustomInput(raw).ok, true, problem.parseCustomInput(raw).error);
    assert.equal(brute(...t.args), t.expected);
  }
  for (const t of problem.visibleTests) assert.equal(reference(...t.args), t.expected);
  assert.ok(problem.hiddenTests.filter((t) => t.args[0].filter((v) => v !== null).length === 10000).length >= 2);
  // The chain and arm cases land where their comments say.
  assert.equal(problem.hiddenTests[1].expected, 137);
  assert.equal(problem.hiddenTests[2].expected, 0);
  assert.equal(problem.hiddenTests[3].expected, 2);
  assert.equal(problem.hiddenTests[4].expected, 0);
  assert.equal(problem.hiddenTests[5].expected, 0);
});

test('the classic mistakes each fail a case', () => {
  const all = [...problem.visibleTests, ...problem.hiddenTests];
  const fails = (fn) => all.some((t) => fn(...t.args) !== t.expected);
  // Treating the tree as a search tree: walk down while both targets are on the same side by value.
  const bstWalk = (level, p, q) => {
    let n = treeFromLevel(level);
    for (;;) {
      if (p < n.val && q < n.val && n.left) n = n.left;
      else if (p > n.val && q > n.val && n.right) n = n.right;
      else return n.val;
    }
  };
  assert.ok(fails(bstWalk), 'search-tree walk');
  // Forgetting that a node is its own ancestor: the answer is always a proper ancestor of both.
  const strict = (level, p, q) => {
    let best = null;
    for (const s of subtrees(level)) {
      if (s.val !== p && s.val !== q && s.vals.has(p) && s.vals.has(q) && (!best || s.depth > best.depth)) best = s;
    }
    return best ? best.val : null;
  };
  assert.ok(fails(strict), 'not its own ancestor');
  // Returning whichever target the search meets first.
  const firstFound = (level, p, q) => {
    const find = (n) => (!n ? null : n.val === p || n.val === q ? n.val : find(n.left) ?? find(n.right));
    return find(treeFromLevel(level));
  };
  assert.ok(fails(firstFound), 'first target found');
});

test('custom input parser', () => {
  assert.deepEqual(problem.parseCustomInput('[6,2,9]\n2\n9').args, [[6, 2, 9], 2, 9]);
  assert.equal(problem.parseCustomInput('[6,2,9]\n2').ok, false);
  assert.equal(problem.parseCustomInput('[6,2,9]\n2\n5').ok, false, 'q not in the tree');
  assert.equal(problem.parseCustomInput('[6,2,9]\n2\n2').ok, false, 'p equals q');
  assert.equal(problem.parseCustomInput('[6,2,2]\n6\n2').ok, false, 'duplicate values');
  assert.equal(problem.parseCustomInput('[6]\n6\n6').ok, false, 'one node');
  assert.equal(problem.parseCustomInput('[6,2,9]\n2.5\n9').ok, false);
  assert.equal(problem.parseCustomInput('[6,null,9,null,1000000001]\n6\n9').ok, false, 'value out of range');
  assert.equal(problem.parseCustomInput('[6,2,9\n2\n9').ok, false, 'bad JSON');
  const chainLevel = [0];
  for (let i = 1; i < 501; i++) chainLevel.push(i, null);
  chainLevel.pop();
  assert.equal(checkLevelArray(chainLevel), null);
  assert.equal(problem.parseCustomInput(`${JSON.stringify(chainLevel)}\n0\n1`).ok, false, 'height 501');
  assert.equal(problem.parseCustomInput(`${JSON.stringify(chainLevel.slice(0, -2))}\n0\n499`).ok, true, 'height 500');
});
