import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32 } from '../src/js/engine/rng.js';
import problem, { reference } from '../src/js/problems/edge-tree-check/problem.js';

// Brute force from the definition, independent of the edge count: every node reachable from 0,
// and no cycle (a DFS that meets a visited node other than its parent).
function brute(n, edges) {
  const adj = Array.from({ length: n }, () => []);
  for (const [a, b] of edges) {
    adj[a].push(b);
    adj[b].push(a);
  }
  const seen = new Array(n).fill(false);
  const stack = [[0, -1]];
  seen[0] = true;
  let reached = 1;
  while (stack.length) {
    const [v, from] = stack.pop();
    for (const w of adj[v]) {
      if (w === from) continue;
      if (seen[w]) return false;
      seen[w] = true;
      reached++;
      stack.push([w, v]);
    }
  }
  return reached === n;
}

/** Random graph on n nodes with a random number of distinct edges, biased near n - 1. */
function randomCase(rnd, n) {
  const maxE = (n * (n - 1)) / 2;
  const target = Math.max(0, Math.min(maxE, n - 1 + Math.floor(rnd() * 3) - 1));
  const edges = [];
  const seen = new Set();
  // Half the time start from a spanning tree, so "true" answers are common.
  if (rnd() < 0.5) {
    for (let v = 1; v < n && edges.length < target; v++) {
      const u = Math.floor(rnd() * v);
      edges.push(rnd() < 0.5 ? [u, v] : [v, u]);
      seen.add(u * n + v);
    }
  }
  while (edges.length < target) {
    const a = Math.floor(rnd() * n);
    const b = Math.floor(rnd() * n);
    const key = Math.min(a, b) * n + Math.max(a, b);
    if (a === b || seen.has(key)) continue;
    seen.add(key);
    edges.push([a, b]);
  }
  for (let i = edges.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [edges[i], edges[j]] = [edges[j], edges[i]];
  }
  return edges;
}

test('reference matches brute force on 3000 random cases', () => {
  const rnd = mulberry32(261);
  let trues = 0;
  for (let i = 0; i < 3000; i++) {
    const n = 1 + Math.floor(rnd() * 9);
    const edges = randomCase(rnd, n);
    const want = brute(n, edges);
    if (want) trues++;
    assert.equal(reference(n, edges), want, JSON.stringify([n, edges]));
  }
  assert.ok(trues > 300, 'random cases should include many trees');
});

test('visible expectations agree; hidden cases cover the edges; inputs are valid', () => {
  for (const t of problem.visibleTests) assert.equal(reference(...t.args), t.expected);
  assert.equal(problem.visibleTests.length, 5);
  assert.equal(problem.hiddenTests.length, 10);
  const hidden = problem.hiddenTests;
  assert.ok(hidden.filter((t) => t.args[0] === 100000).length >= 2);
  assert.ok(hidden.some((t) => t.args[0] === 1 && t.expected === true));
  // n - 1 edges and still false: the edge count alone is not enough.
  assert.ok(hidden.some((t) => t.args[1].length === t.args[0] - 1 && t.expected === false && t.args[0] === 100000));
  assert.ok(hidden.some((t) => t.expected === true && t.args[0] === 100000));
  for (const t of hidden) assert.equal(t.expected, brute(...t.args));
  for (const t of [...problem.visibleTests, ...hidden]) {
    const raw = `${t.args[0]}\n${JSON.stringify(t.args[1])}`;
    assert.equal(problem.parseCustomInput(raw).ok, true);
  }
});

test('custom input parser', () => {
  assert.deepEqual(problem.parseCustomInput('3\n[[0,1],[1,2]]').args, [3, [[0, 1], [1, 2]]]);
  assert.deepEqual(problem.parseCustomInput('1\n[]').args, [1, []]);
  assert.equal(problem.parseCustomInput('[[0,1]]').ok, false);
  assert.equal(problem.parseCustomInput('0\n[]').ok, false);
  assert.equal(problem.parseCustomInput('100001\n[]').ok, false);
  assert.equal(problem.parseCustomInput('3\n[[0,3]]').ok, false);
  assert.equal(problem.parseCustomInput('3\n[[1,1]]').ok, false);
  assert.equal(problem.parseCustomInput('3\n[[0,1],[1,0]]').ok, false);
  assert.equal(problem.parseCustomInput('3\n[[0,1,2]]').ok, false);
  assert.equal(problem.parseCustomInput('3\nnot json').ok, false);
});
