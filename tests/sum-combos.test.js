import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32 } from '../src/js/engine/rng.js';
import problem, { reference } from '../src/js/problems/sum-combos/problem.js';

// Brute force: enumerate every count vector (how many times each value is used) with sum at most
// target, keep those that hit it exactly, expand each to a sorted list, then sort the list with an
// explicit lexicographic comparator. Independent of the search order and its pruning.
function brute(candidates, target) {
  const vals = [...candidates];
  const all = [];
  const counts = new Array(vals.length).fill(0);
  const walk = (k, sum) => {
    if (k === vals.length) {
      if (sum === target) {
        const combo = [];
        vals.forEach((v, i) => {
          for (let c = 0; c < counts[i]; c++) combo.push(v);
        });
        all.push(combo.sort((x, y) => x - y));
      }
      return;
    }
    for (let c = 0; sum + c * vals[k] <= target; c++) {
      counts[k] = c;
      walk(k + 1, sum + c * vals[k]);
    }
    counts[k] = 0;
  };
  walk(0, 0);
  const lex = (p, q) => {
    for (let i = 0; i < Math.min(p.length, q.length); i++) if (p[i] !== q[i]) return p[i] - q[i];
    return p.length - q.length;
  };
  return all.sort(lex);
}

test('reference matches brute force on 1200 random inputs', () => {
  const rnd = mulberry32(39);
  for (let t = 0; t < 1200; t++) {
    const n = 1 + Math.floor(rnd() * 6);
    const pool = Array.from({ length: 39 }, (_, i) => i + 2);
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const candidates = pool.slice(0, n);
    const target = 1 + Math.floor(rnd() * 40);
    assert.deepEqual(reference(candidates, target), brute(candidates, target), JSON.stringify([candidates, target]));
  }
});

test('visible expectations agree; max-size cases; inputs are valid', () => {
  assert.equal(problem.visibleTests.length, 5);
  assert.equal(problem.hiddenTests.length, 10);
  for (const t of problem.visibleTests) assert.deepEqual(reference(...t.args), t.expected);
  for (const t of problem.hiddenTests) assert.deepEqual(t.expected, brute(...t.args));
  assert.ok(problem.hiddenTests.filter((t) => t.args[0].length === 30).length >= 2);
  for (const t of [...problem.visibleTests, ...problem.hiddenTests]) {
    assert.ok(t.expected.length < 150);
    const parsed = problem.parseCustomInput(`${JSON.stringify(t.args[0])}\n${t.args[1]}`);
    assert.equal(parsed.ok, true, JSON.stringify(t.args));
    assert.deepEqual(parsed.args, t.args);
  }
});

test('custom input parser', () => {
  assert.equal(problem.parseCustomInput('[2,3]').ok, false);
  assert.equal(problem.parseCustomInput('[]\n5').ok, false);
  assert.equal(problem.parseCustomInput('[1,2]\n5').ok, false);
  assert.equal(problem.parseCustomInput('[41]\n5').ok, false);
  assert.equal(problem.parseCustomInput('[2,2]\n5').ok, false);
  assert.equal(problem.parseCustomInput('[2.5]\n5').ok, false);
  assert.equal(problem.parseCustomInput('[2,3]\n0').ok, false);
  assert.equal(problem.parseCustomInput('[2,3]\n41').ok, false);
  assert.equal(problem.parseCustomInput('[2,3]\nx').ok, false);
  assert.equal(problem.parseCustomInput(`${JSON.stringify(Array.from({ length: 31 }, (_, i) => i + 2))}\n10`).ok, false);
  // Every value from 2 to 31 against 40 has far more than 150 answers.
  assert.equal(problem.parseCustomInput(`${JSON.stringify(Array.from({ length: 30 }, (_, i) => i + 2))}\n40`).ok, false);
  assert.deepEqual(problem.parseCustomInput('[7,3,2]\n7').args, [[7, 3, 2], 7]);
  assert.deepEqual(problem.solveReference([[7, 3, 2], 7]), [[2, 2, 3], [7]]);
});
