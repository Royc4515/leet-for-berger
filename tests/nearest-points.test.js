import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32 } from '../src/js/engine/rng.js';
import problem, { reference } from '../src/js/problems/nearest-points/problem.js';

// Brute force: pick the best remaining point k times, comparing with the rule spelled out.
function brute(points, k) {
  const left = points.map((p) => [p[0], p[1]]);
  const better = (a, b) => {
    const da = a[0] ** 2 + a[1] ** 2;
    const db = b[0] ** 2 + b[1] ** 2;
    if (da !== db) return da < db;
    if (a[0] !== b[0]) return a[0] < b[0];
    return a[1] < b[1];
  };
  const out = [];
  while (out.length < k) {
    let best = 0;
    for (let i = 1; i < left.length; i++) if (better(left[i], left[best])) best = i;
    out.push(left.splice(best, 1)[0]);
  }
  return out;
}

test('reference matches brute force on 1500 random inputs', () => {
  const rnd = mulberry32(5);
  for (let i = 0; i < 1500; i++) {
    // Small coordinates make distance ties, x ties and duplicate points common.
    const range = 1 + Math.floor(rnd() * 5);
    const n = 1 + Math.floor(rnd() * 15);
    const points = Array.from({ length: n }, () => [
      Math.floor(rnd() * (2 * range + 1)) - range,
      Math.floor(rnd() * (2 * range + 1)) - range,
    ]);
    const k = 1 + Math.floor(rnd() * n);
    assert.deepEqual(reference(points, k), brute(points, k));
  }
});

test('reference does not reorder its input', () => {
  const points = [[3, 3], [0, 1], [-1, 0]];
  reference(points, 2);
  assert.deepEqual(points, [[3, 3], [0, 1], [-1, 0]]);
});

test('visible expectations agree; 15 valid cases with max-size ones', () => {
  assert.equal(problem.visibleTests.length, 5);
  assert.equal(problem.hiddenTests.length, 10);
  for (const t of problem.visibleTests) assert.deepEqual(reference(...t.args), t.expected);
  for (const t of [...problem.visibleTests, ...problem.hiddenTests]) {
    assert.equal(problem.parseCustomInput(`${JSON.stringify(t.args[0])}\n${t.args[1]}`).ok, true);
  }
  assert.ok(problem.hiddenTests.filter((t) => t.args[0].length === 10000).length >= 2);
});

test('a max-size hidden case cuts inside a distance tie', () => {
  const d = (p) => p[0] ** 2 + p[1] ** 2;
  const cut = problem.hiddenTests.some(({ args: [points, k], expected }) => {
    if (points.length < 10000 || k === points.length) return false;
    const last = d(expected[k - 1]);
    return points.filter((p) => d(p) === last).length > expected.filter((p) => d(p) === last).length;
  });
  assert.ok(cut);
});

test('custom input enforces the constraints', () => {
  assert.deepEqual(problem.parseCustomInput('[[1,3],[-2,2]]\n1'), { ok: true, args: [[[1, 3], [-2, 2]], 1] });
  assert.equal(problem.parseCustomInput('[[1,3],[-2,2]]\n3').ok, false);
  assert.equal(problem.parseCustomInput('[[1,3]]\n0').ok, false);
  assert.equal(problem.parseCustomInput('[]\n1').ok, false);
  assert.equal(problem.parseCustomInput('[[1,2,3]]\n1').ok, false);
  assert.equal(problem.parseCustomInput('[[10001,0]]\n1').ok, false);
  assert.equal(problem.parseCustomInput('[[1.5,0]]\n1').ok, false);
  assert.equal(problem.parseCustomInput('[[1,0]]').ok, false);
});
