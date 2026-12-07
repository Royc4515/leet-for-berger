import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32 } from '../src/js/engine/rng.js';
import problem, { reference } from '../src/js/problems/stair-fees/problem.js';

// Brute force: try every route literally, from stair 0 and from stair 1, paying each stair stepped
// on. Exponential, small n only, and independent of the reference's rolling DP.
function brute(cost) {
  const n = cost.length;
  const from = (i) => (i >= n ? 0 : cost[i] + Math.min(from(i + 1), from(i + 2)));
  return Math.min(from(0), from(1));
}

// The greedy that steps onto the cheaper of the next two stairs, the classic wrong answer.
function greedy(cost) {
  let i = cost[0] <= cost[1] ? 0 : 1;
  let total = cost[i];
  while (i + 1 < cost.length) {
    i = i + 2 >= cost.length || cost[i + 1] <= cost[i + 2] ? i + 1 : i + 2;
    total += cost[i];
  }
  return total;
}

test('reference matches brute force on 2000 seeded random rows', () => {
  const rnd = mulberry32(229);
  for (let t = 0; t < 2000; t++) {
    const n = 2 + Math.floor(rnd() * 15);
    const hi = rnd() < 0.5 ? 10 : 1000;
    const cost = Array.from({ length: n }, () => Math.floor(rnd() * hi));
    assert.equal(reference(cost), brute(cost));
  }
});

test('visible expectations agree; two max-size cases; every test parses', () => {
  assert.equal(problem.visibleTests.length, 5);
  assert.equal(problem.hiddenTests.length, 10);
  for (const t of problem.visibleTests) assert.equal(reference(...t.args), t.expected);
  for (const t of problem.hiddenTests) assert.equal(reference(...t.args), t.expected);
  assert.ok(problem.hiddenTests.filter((t) => t.args[0].length === 100000).length >= 2);
  for (const t of [...problem.visibleTests, ...problem.hiddenTests]) assert.equal(problem.parseCustomInput(JSON.stringify(t.args[0])).ok, true);
});

test('the greedy wrong answer fails a visible and a hidden case', () => {
  const fails = (tests) => tests.some((t) => greedy(t.args[0]) !== t.expected);
  assert.ok(fails(problem.visibleTests));
  assert.ok(fails(problem.hiddenTests));
});

test('custom input parser rejects bad input', () => {
  assert.equal(problem.parseCustomInput('[]').ok, false);
  assert.equal(problem.parseCustomInput('[5]').ok, false);
  assert.equal(problem.parseCustomInput('[1,-1]').ok, false);
  assert.equal(problem.parseCustomInput('[1,1000]').ok, false);
  assert.equal(problem.parseCustomInput('[1,"2"]').ok, false);
  assert.equal(problem.parseCustomInput('[1,2.5]').ok, false);
  assert.equal(problem.parseCustomInput('nope').ok, false);
  assert.equal(problem.parseCustomInput(JSON.stringify(Array(100001).fill(0))).ok, false);
  assert.deepEqual(problem.parseCustomInput(' [10,15,20] ').args, [[10, 15, 20]]);
});
