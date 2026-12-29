import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32 } from '../src/js/engine/rng.js';
import problem, { reference, countValidStarts } from '../src/js/problems/fuel-loop/problem.js';

// Brute force: drive the loop from every start. Independent of the reference. Returns every
// working start so the uniqueness helper can be checked too.
function bruteStarts(gas, cost) {
  const n = gas.length;
  const ok = [];
  for (let s = 0; s < n; s++) {
    let tank = 0;
    let good = true;
    for (let k = 0; k < n && good; k++) {
      const i = (s + k) % n;
      tank += gas[i] - cost[i];
      if (tank < 0) good = false;
    }
    if (good) ok.push(s);
  }
  return ok;
}

function randomRing(rnd) {
  const n = 1 + Math.floor(rnd() * 9);
  const hi = 1 + Math.floor(rnd() * 6);
  const gas = Array.from({ length: n }, () => Math.floor(rnd() * (hi + 1)));
  const cost = Array.from({ length: n }, () => Math.floor(rnd() * (hi + 1)));
  return [gas, cost];
}

test('reference matches brute force on 5000 random rings with a unique answer', () => {
  const rnd = mulberry32(134);
  let checked = 0;
  let answers = 0;
  for (let t = 0; t < 20000 && checked < 5000; t++) {
    const [gas, cost] = randomRing(rnd);
    const starts = bruteStarts(gas, cost);
    assert.equal(countValidStarts(gas, cost), starts.length);
    if (starts.length > 1) continue;
    checked++;
    if (starts.length === 1) answers++;
    assert.equal(reference(gas, cost), starts.length ? starts[0] : -1);
  }
  assert.equal(checked, 5000);
  assert.ok(answers > 1000);
});

test('visible expectations agree; every case has at most one start; max-size cases are hard', () => {
  assert.equal(problem.visibleTests.length, 5);
  assert.equal(problem.hiddenTests.length, 10);
  for (const t of problem.visibleTests) assert.equal(reference(...t.args), t.expected);
  const all = [...problem.visibleTests, ...problem.hiddenTests];
  for (const t of all) {
    assert.ok(countValidStarts(...t.args) <= 1);
    assert.equal(problem.parseCustomInput(`${JSON.stringify(t.args[0])}\n${JSON.stringify(t.args[1])}`).ok, true);
  }
  for (const t of problem.hiddenTests.filter((h) => h.args[0].length <= 1000)) {
    const starts = bruteStarts(...t.args);
    assert.equal(t.expected, starts.length ? starts[0] : -1);
  }
  const big = problem.hiddenTests.filter((t) => t.args[0].length === 100000);
  assert.ok(big.length >= 2);
  // A valid start in the back half means trying starts in order drives about n^2 / 8 steps or more.
  assert.ok(big.filter((t) => t.expected >= 50000).length >= 3);
  assert.ok(big.some((t) => t.expected === -1));
  assert.ok(problem.hiddenTests.some((t) => t.expected === -1));
  assert.ok(problem.hiddenTests.some((t) => t.expected === 0));
});

test('growth input has exactly one start, found late', () => {
  for (const n of [problem.growth.sizes[0], 100000]) {
    const args = problem.growth.input(n, 7);
    assert.equal(countValidStarts(...args), 1);
    assert.equal(reference(...args), n - 2);
    assert.ok(args.flat().every((v) => Number.isInteger(v) && v >= 0 && v <= 10000));
  }
});

test('custom input parser rejects bad input', () => {
  assert.equal(problem.parseCustomInput('[1,2]').ok, false);
  assert.equal(problem.parseCustomInput('[]\n[]').ok, false);
  assert.equal(problem.parseCustomInput('[1,2]\n[1]').ok, false);
  assert.equal(problem.parseCustomInput('[-1]\n[0]').ok, false);
  assert.equal(problem.parseCustomInput('[10001]\n[0]').ok, false);
  assert.equal(problem.parseCustomInput('[1.5]\n[0]').ok, false);
  assert.equal(problem.parseCustomInput('[1,\n[0]').ok, false);
  // Two starts work here, which the statement rules out.
  assert.equal(problem.parseCustomInput('[1,1]\n[1,1]').ok, false);
  assert.deepEqual(problem.parseCustomInput('[1,2,3,4,5]\n[3,4,5,1,2]').args, [[1, 2, 3, 4, 5], [3, 4, 5, 1, 2]]);
  assert.equal(problem.solveReference([[2, 3, 4], [3, 4, 3]]), -1);
});
