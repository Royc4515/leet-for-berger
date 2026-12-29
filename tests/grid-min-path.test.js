import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32 } from '../src/js/engine/rng.js';
import problem, { reference } from '../src/js/problems/grid-min-path/problem.js';

// Brute force: walk every right/down path recursively and keep the cheapest total. Exponential,
// fine on tiny grids, and independent of the rolling-row reference.
function brute(g) {
  const m = g.length;
  const n = g[0].length;
  const walk = (i, j) => {
    if (i === m - 1 && j === n - 1) return g[i][j];
    let best = Infinity;
    if (i + 1 < m) best = Math.min(best, walk(i + 1, j));
    if (j + 1 < n) best = Math.min(best, walk(i, j + 1));
    return g[i][j] + best;
  };
  return walk(0, 0);
}

test('reference matches brute force on 1500 random small grids', () => {
  const rnd = mulberry32(463);
  for (let t = 0; t < 1500; t++) {
    const m = 1 + Math.floor(rnd() * 6);
    const n = 1 + Math.floor(rnd() * 6);
    const hi = t % 3 === 0 ? 2 : 200;
    const g = Array.from({ length: m }, () => Array.from({ length: n }, () => Math.floor(rnd() * (hi + 1))));
    assert.equal(reference(g), brute(g), JSON.stringify(g));
  }
});

test('visible expectations agree; 15 valid cases; max-size grids', () => {
  assert.equal(problem.visibleTests.length, 5);
  assert.equal(problem.hiddenTests.length, 10);
  for (const t of problem.visibleTests) assert.equal(reference(...t.args), t.expected);
  for (const t of [...problem.visibleTests, ...problem.hiddenTests]) assert.equal(problem.parseCustomInput(JSON.stringify(t.args[0])).ok, true);
  const full = problem.hiddenTests.filter((t) => t.args[0].length === 200 && t.args[0][0].length === 200);
  assert.ok(full.length >= 2, 'at least two 200 x 200 grids, where recursion without memo times out');
  assert.ok(full.some((t) => t.expected === 399 * 200), 'all-max grid reaches the largest possible sum');
});

test('greedy cheaper-neighbor walk fails a visible case', () => {
  const greedy = (g) => {
    let i = 0;
    let j = 0;
    let sum = g[0][0];
    while (i < g.length - 1 || j < g[0].length - 1) {
      if (i === g.length - 1) j++;
      else if (j === g[0].length - 1) i++;
      else if (g[i][j + 1] <= g[i + 1][j]) j++;
      else i++;
      sum += g[i][j];
    }
    return sum;
  };
  assert.ok(problem.visibleTests.some((t) => greedy(t.args[0]) !== t.expected));
});

test('custom input parser', () => {
  assert.deepEqual(problem.parseCustomInput('[[1,2],[4,3]]').args, [[[1, 2], [4, 3]]]);
  assert.equal(problem.parseCustomInput('[]').ok, false);
  assert.equal(problem.parseCustomInput('[[]]').ok, false);
  assert.equal(problem.parseCustomInput('[[1,2],[3]]').ok, false);
  assert.equal(problem.parseCustomInput('[[-1]]').ok, false);
  assert.equal(problem.parseCustomInput('[[201]]').ok, false);
  assert.equal(problem.parseCustomInput('[[1.5]]').ok, false);
  assert.equal(problem.parseCustomInput(JSON.stringify([Array(201).fill(0)])).ok, false);
  assert.equal(problem.parseCustomInput(JSON.stringify(Array.from({ length: 201 }, () => [0]))).ok, false);
  assert.equal(problem.parseCustomInput('[1,2]').ok, false);
  assert.equal(problem.parseCustomInput('not json').ok, false);
});
