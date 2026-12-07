import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32 } from '../src/js/engine/rng.js';
import problem, { reference } from '../src/js/problems/triplet-target/problem.js';

// Brute force: simulate the operation itself. Breadth-first search over the multiset of triplets
// reachable by merges, stopping when the target shows up. Independent of the reference's filter.
function brute(triplets, target) {
  const key = (list) => JSON.stringify(list.map((t) => t.join(',')).sort());
  const goal = target.join(',');
  const seen = new Set([key(triplets)]);
  const queue = [triplets];
  while (queue.length) {
    const list = queue.shift();
    if (list.some((t) => t.join(',') === goal)) return true;
    for (let i = 0; i < list.length; i++) {
      for (let j = 0; j < list.length; j++) {
        if (i === j) continue;
        const next = list.slice();
        next[j] = list[j].map((v, k) => Math.max(v, list[i][k]));
        const k = key(next);
        if (!seen.has(k)) {
          seen.add(k);
          queue.push(next);
        }
      }
    }
  }
  return false;
}

test('reference matches a merge-simulating brute force on 1200 random sets', () => {
  const rnd = mulberry32(83);
  let trues = 0;
  for (let t = 0; t < 1200; t++) {
    const n = 1 + Math.floor(rnd() * 4);
    const v = () => 1 + Math.floor(rnd() * 3);
    const triplets = Array.from({ length: n }, () => [v(), v(), v()]);
    const target = [v(), v(), v()];
    const want = brute(triplets, target);
    if (want) trues++;
    assert.equal(reference(triplets, target), want, JSON.stringify([triplets, target]));
  }
  // Both answers must be well represented, or the comparison proves little.
  assert.ok(trues > 100 && trues < 1100, `trues = ${trues}`);
});

test('reference does not mutate its input', () => {
  const triplets = [[2, 5, 3], [1, 8, 4]];
  const target = [2, 7, 5];
  reference(triplets, target);
  assert.deepEqual(triplets, [[2, 5, 3], [1, 8, 4]]);
  assert.deepEqual(target, [2, 7, 5]);
});

test('visible expectations agree; two max-size cases; every test parses', () => {
  assert.equal(problem.visibleTests.length, 5);
  assert.equal(problem.hiddenTests.length, 10);
  for (const t of problem.visibleTests) assert.equal(reference(...t.args), t.expected);
  const big = problem.hiddenTests.filter((t) => t.args[0].length === 100000);
  assert.ok(big.length >= 2);
  // Max-size cases must not all share one answer, so neither constant guess passes them.
  assert.ok(big.some((t) => t.expected) && big.some((t) => !t.expected));
  const all = [...problem.visibleTests, ...problem.hiddenTests];
  for (const t of all) {
    const parsed = problem.parseCustomInput(`${JSON.stringify(t.args[0])}\n${JSON.stringify(t.args[1])}`);
    assert.equal(parsed.ok, true);
  }
});

test('the hidden tests defeat "each target value appears somewhere"', () => {
  // The classic wrong answer: look for each target value without discarding overshooting triplets.
  const naive = (triplets, target) => [0, 1, 2].every((k) => triplets.some((t) => t[k] === target[k]));
  assert.ok(problem.hiddenTests.some((t) => naive(...t.args) !== t.expected));
});

test('custom input parser rejects bad input', () => {
  assert.equal(problem.parseCustomInput('[[1,2,3]]').ok, false);
  assert.equal(problem.parseCustomInput('[]\n[1,2,3]').ok, false);
  assert.equal(problem.parseCustomInput('[[1,2]]\n[1,2,3]').ok, false);
  assert.equal(problem.parseCustomInput('[[0,2,3]]\n[1,2,3]').ok, false);
  assert.equal(problem.parseCustomInput('[[1,2,1001]]\n[1,2,3]').ok, false);
  assert.equal(problem.parseCustomInput('[[1,2,3]]\n[1,2]').ok, false);
  assert.equal(problem.parseCustomInput('[[1,2,3]]\n[1,2,3.5]').ok, false);
  assert.equal(problem.parseCustomInput('[[1,2,3]\n[1,2,3]').ok, false);
  assert.deepEqual(problem.parseCustomInput(' [[2,5,3],[1,7,5]] \n [2,7,5] ').args, [[[2, 5, 3], [1, 7, 5]], [2, 7, 5]]);
});
