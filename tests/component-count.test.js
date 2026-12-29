import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32 } from '../src/js/engine/rng.js';
import problem, { reference } from '../src/js/problems/component-count/problem.js';

// Brute force: label each node by a full flood fill over the raw edge list, rescanning every edge
// until nothing changes, and count the distinct starting points.
function brute(n, edges) {
  const comp = Array(n).fill(-1);
  let count = 0;
  for (let s = 0; s < n; s++) {
    if (comp[s] !== -1) continue;
    comp[s] = s;
    count++;
    for (let changed = true; changed; ) {
      changed = false;
      for (const [a, b] of edges) {
        if (comp[a] === s && comp[b] !== s) { comp[b] = s; changed = true; }
        if (comp[b] === s && comp[a] !== s) { comp[a] = s; changed = true; }
      }
    }
  }
  return count;
}

function randomCase(rnd) {
  const n = 1 + Math.floor(rnd() * 9);
  const edges = [];
  const tries = Math.floor(rnd() * 12);
  for (let t = 0; t < tries; t++) {
    const a = Math.floor(rnd() * n);
    const b = Math.floor(rnd() * n);
    // Duplicates are kept on purpose: they are allowed and must not merge twice.
    if (a !== b) edges.push([a, b]);
  }
  return [n, edges];
}

test('reference matches brute force on 3000 random graphs with a spread of answers', () => {
  const rnd = mulberry32(323);
  const seen = new Set();
  for (let i = 0; i < 3000; i++) {
    const [n, edges] = randomCase(rnd);
    const want = brute(n, edges);
    assert.equal(reference(n, edges), want);
    seen.add(want);
  }
  assert.ok(seen.size >= 8);
});

test('visible expectations agree; 15 valid cases; two or more at max size', () => {
  assert.equal(problem.visibleTests.length, 5);
  assert.equal(problem.hiddenTests.length, 10);
  for (const t of problem.visibleTests) assert.equal(reference(...t.args), t.expected);
  const big = problem.hiddenTests.filter((t) => t.args[0] === 100000);
  assert.ok(big.length >= 2);
  assert.ok(big.some((t) => t.args[1].length >= 99999));
  // Answers vary at max size, so a constant cannot pass.
  assert.ok(new Set(big.map((t) => t.expected)).size >= 3);
  for (const t of [...problem.visibleTests, ...problem.hiddenTests]) {
    assert.equal(problem.parseCustomInput(`${t.args[0]}\n${JSON.stringify(t.args[1])}`).ok, true);
  }
});

test('hidden tests cover isolated nodes, duplicates and a long path', () => {
  const hidden = problem.hiddenTests;
  assert.ok(hidden.some((t) => t.args[1].length === 0 && t.expected === t.args[0] && t.args[0] > 1));
  assert.ok(hidden.some((t) => {
    const keys = t.args[1].map(([a, b]) => `${Math.min(a, b)},${Math.max(a, b)}`);
    return new Set(keys).size < keys.length;
  }));
  assert.ok(hidden.some((t) => t.args[0] === 100000 && t.expected === 1));
});

test('custom input parser', () => {
  assert.equal(problem.parseCustomInput('2').ok, false);
  assert.equal(problem.parseCustomInput('0\n[]').ok, false);
  assert.equal(problem.parseCustomInput('2\n[[1,2]]').ok, false);
  assert.equal(problem.parseCustomInput('2\n[[1,1]]').ok, false);
  assert.equal(problem.parseCustomInput('2\n[[1]]').ok, false);
  assert.equal(problem.parseCustomInput('100001\n[]').ok, false);
  assert.equal(problem.parseCustomInput('2\nnope').ok, false);
  assert.deepEqual(problem.parseCustomInput('2\n[[1,0],[0,1]]').args, [2, [[1, 0], [0, 1]]]);
  assert.deepEqual(problem.parseCustomInput('1\n[]').args, [1, []]);
  assert.equal(problem.solveReference([3, [[0, 1], [1, 0]]]), 2);
});
