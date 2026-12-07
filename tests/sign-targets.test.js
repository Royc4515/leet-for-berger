import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32 } from '../src/js/engine/rng.js';
import problem, { reference } from '../src/js/problems/sign-targets/problem.js';

// Brute force: try every one of the 2^n sign patterns (exact counts, small n, no modulus).
// Independent of the subset-sum reduction.
function brute(nums, target, i = 0, acc = 0) {
  if (i === nums.length) return acc === target ? 1 : 0;
  return brute(nums, target, i + 1, acc + nums[i]) + brute(nums, target, i + 1, acc - nums[i]);
}

/** Exact count with BigInt over the offset range [-total, total], a second independent check. */
function exactBig(nums, target) {
  const total = nums.reduce((a, b) => a + b, 0);
  if (Math.abs(target) > total) return 0n;
  let row = new Array(2 * total + 1).fill(0n);
  row[total] = 1n;
  for (const x of nums) {
    const next = new Array(2 * total + 1).fill(0n);
    for (let v = 0; v <= 2 * total; v++) {
      if (row[v] === 0n) continue;
      if (v + x <= 2 * total) next[v + x] += row[v];
      if (v - x >= 0) next[v - x] += row[v];
    }
    row = next;
  }
  return row[total + target];
}

test('reference matches brute force on 2000 random cases', () => {
  const rnd = mulberry32(4941);
  for (let t = 0; t < 2000; t++) {
    const n = 1 + Math.floor(rnd() * 12);
    // Small values and plenty of zeros, so parity, zeros and unreachable targets all come up.
    const nums = Array.from({ length: n }, () => (rnd() < 0.3 ? 0 : Math.floor(rnd() * 9)));
    const total = nums.reduce((a, b) => a + b, 0);
    const target = Math.floor(rnd() * (2 * total + 7)) - total - 3;
    assert.equal(reference(nums, target), brute(nums, target), `${JSON.stringify(nums)} ${target}`);
  }
});

test('the modulus matches an exact BigInt count on every shipped case', () => {
  for (const t of [...problem.visibleTests, ...problem.hiddenTests]) {
    assert.equal(t.expected, Number(exactBig(...t.args) % 1000000007n));
  }
  // 200 zeros: 2^200 ways, far past 64 bits.
  const zeros = problem.hiddenTests.find((t) => t.args[0].length === 200 && t.args[0].every((x) => x === 0));
  assert.equal(BigInt(zeros.expected), (2n ** 200n) % 1000000007n);
});

test('visible expectations agree; 15 valid cases; max-size cases cover zeros, unreachable and parity', () => {
  assert.equal(problem.visibleTests.length, 5);
  assert.equal(problem.hiddenTests.length, 10);
  for (const t of problem.visibleTests) assert.equal(reference(...t.args), t.expected);
  const all = [...problem.visibleTests, ...problem.hiddenTests];
  for (const t of all) {
    assert.equal(problem.parseCustomInput(`${JSON.stringify(t.args[0])}\n${t.args[1]}`).ok, true);
  }
  const big = problem.hiddenTests.filter((t) => t.args[0].length === 200);
  assert.ok(big.length >= 2);
  const sum = (a) => a.reduce((x, y) => x + y, 0);
  // Many zeros with a nonzero answer.
  assert.ok(big.some((t) => t.args[0].filter((x) => x === 0).length >= 100 && t.expected > 0));
  // Right parity but unreachable.
  assert.ok(big.some((t) => (sum(t.args[0]) - t.args[1]) % 2 === 0 && Math.abs(t.args[1]) <= sum(t.args[0]) && t.expected === 0));
  // Parity mismatch.
  assert.ok(big.some((t) => (sum(t.args[0]) - t.args[1]) % 2 !== 0));
  // A target beyond the total, and a negative target.
  assert.ok(all.some((t) => Math.abs(t.args[1]) > sum(t.args[0])));
  assert.ok(all.some((t) => t.args[1] < 0 && t.expected > 0));
});

test('growth input respects the value rules', () => {
  const [nums, target] = problem.growth.input(problem.growth.sizes[0], 7);
  assert.equal(nums.length, problem.growth.sizes[0]);
  assert.ok(nums.every((x) => Number.isInteger(x) && x >= 0 && x <= 1000));
  assert.ok(nums.reduce((a, b) => a + b, 0) <= 1000);
  assert.ok(reference(nums, target) > 0);
});

test('custom input parser', () => {
  assert.deepEqual(problem.parseCustomInput('[1,1,1,1,1]\n3').args, [[1, 1, 1, 1, 1], 3]);
  assert.deepEqual(problem.parseCustomInput('[0]\n-5').args, [[0], -5]);
  assert.equal(problem.parseCustomInput('[1,2]').ok, false);
  assert.equal(problem.parseCustomInput('[]\n0').ok, false);
  assert.equal(problem.parseCustomInput(`${JSON.stringify(new Array(201).fill(0))}\n0`).ok, false);
  assert.equal(problem.parseCustomInput('[-1]\n0').ok, false);
  assert.equal(problem.parseCustomInput('[1001]\n0').ok, false);
  assert.equal(problem.parseCustomInput('[600,401]\n0').ok, false);
  assert.equal(problem.parseCustomInput('[1.5]\n0').ok, false);
  assert.equal(problem.parseCustomInput('[1]\n1001').ok, false);
  assert.equal(problem.parseCustomInput('[1]\n-1001').ok, false);
  assert.equal(problem.parseCustomInput('[1]\nx').ok, false);
});
