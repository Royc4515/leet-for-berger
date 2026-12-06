import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32 } from '../src/js/engine/rng.js';
import problem, { reference } from '../src/js/problems/two-ocean-flow/problem.js';

// Brute force: follow the water forward from every cell (depth-first, explicit stack) and note
// which edges it touches. Quadratic, fine on small grids, and independent of the reversed-climb
// reference.
function brute(g) {
  const m = g.length;
  const n = g[0].length;
  const out = [];
  for (let i = 0; i < m; i++) {
    for (let j = 0; j < n; j++) {
      const seen = new Set([i * n + j]);
      const stack = [[i, j]];
      let pacific = false;
      let atlantic = false;
      while (stack.length) {
        const [r, c] = stack.pop();
        if (r === 0 || c === 0) pacific = true;
        if (r === m - 1 || c === n - 1) atlantic = true;
        for (const [x, y] of [[r + 1, c], [r - 1, c], [r, c + 1], [r, c - 1]]) {
          if (x >= 0 && x < m && y >= 0 && y < n && g[x][y] <= g[r][c] && !seen.has(x * n + y)) {
            seen.add(x * n + y);
            stack.push([x, y]);
          }
        }
      }
      if (pacific && atlantic) out.push([i, j]);
    }
  }
  return out;
}

test('reference matches brute force on 1500 random small grids', () => {
  const rnd = mulberry32(417);
  for (let t = 0; t < 1500; t++) {
    const m = 1 + Math.floor(rnd() * 6);
    const n = 1 + Math.floor(rnd() * 6);
    const hi = t % 3 === 0 ? 2 : 10;
    const g = Array.from({ length: m }, () => Array.from({ length: n }, () => Math.floor(rnd() * hi)));
    assert.deepEqual(reference(g), brute(g), JSON.stringify(g));
  }
});

test('visible expectations agree with brute force; 15 valid cases; max-size grids', () => {
  assert.equal(problem.visibleTests.length, 5);
  assert.equal(problem.hiddenTests.length, 10);
  for (const t of problem.visibleTests) assert.deepEqual(brute(t.args[0]), t.expected);
  for (const t of problem.hiddenTests.filter((h) => h.args[0].length * h.args[0][0].length <= 2500)) {
    assert.deepEqual(brute(t.args[0]), t.expected);
  }
  for (const t of [...problem.visibleTests, ...problem.hiddenTests]) assert.equal(problem.parseCustomInput(JSON.stringify(t.args[0])).ok, true);
  const full = problem.hiddenTests.filter((t) => t.args[0].length === 200 && t.args[0][0].length === 200);
  assert.ok(full.length >= 2);
  // The level plain: every cell drains everywhere, so a per-cell search floods 40,000 cells each time.
  assert.ok(full.some((t) => t.expected.length === 40000));
});

test('output is sorted by row, then column', () => {
  for (const t of [...problem.visibleTests, ...problem.hiddenTests]) {
    for (let i = 1; i < t.expected.length; i++) {
      const [r0, c0] = t.expected[i - 1];
      const [r1, c1] = t.expected[i];
      assert.ok(r0 < r1 || (r0 === r1 && c0 < c1));
    }
  }
});

test('custom input parser', () => {
  assert.deepEqual(problem.parseCustomInput('[[1,2],[4,3]]').args, [[[1, 2], [4, 3]]]);
  assert.equal(problem.parseCustomInput('[]').ok, false);
  assert.equal(problem.parseCustomInput('[[]]').ok, false);
  assert.equal(problem.parseCustomInput('[[1,2],[3]]').ok, false);
  assert.equal(problem.parseCustomInput('[[-1]]').ok, false);
  assert.equal(problem.parseCustomInput('[[100001]]').ok, false);
  assert.equal(problem.parseCustomInput('[[1.5]]').ok, false);
  assert.equal(problem.parseCustomInput(JSON.stringify([Array(201).fill(0)])).ok, false);
  assert.equal(problem.parseCustomInput('[1,2]').ok, false);
  assert.equal(problem.parseCustomInput('nope').ok, false);
});
