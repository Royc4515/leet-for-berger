import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32 } from '../src/js/engine/rng.js';
import problem, { reference } from '../src/js/problems/even-split/problem.js';

// Brute force: try every assignment of elements to group A (bitmask), independent of the table.
function brute(nums) {
  const total = nums.reduce((a, b) => a + b, 0);
  for (let mask = 0; mask < 1 << nums.length; mask++) {
    let sum = 0;
    for (let i = 0; i < nums.length; i++) if (mask & (1 << i)) sum += nums[i];
    if (2 * sum === total) return true;
  }
  return false;
}

test('reference matches brute force on 3000 random cases', () => {
  const rnd = mulberry32(4157);
  let yes = 0;
  for (let t = 0; t < 3000; t++) {
    const n = 1 + Math.floor(rnd() * 12);
    const hi = 1 + Math.floor(rnd() * 20);
    const nums = Array.from({ length: n }, () => 1 + Math.floor(rnd() * hi));
    const want = brute(nums);
    if (want) yes++;
    assert.equal(reference(nums), want, JSON.stringify(nums));
  }
  // Both answers must be well represented, or the comparison proves little.
  assert.ok(yes > 500 && yes < 2500, `yes = ${yes}`);
});

test('visible expectations agree; 15 valid cases; both answers at n = 200', () => {
  assert.equal(problem.visibleTests.length, 5);
  assert.equal(problem.hiddenTests.length, 10);
  for (const t of problem.visibleTests) assert.equal(reference(...t.args), t.expected);
  for (const t of [...problem.visibleTests, ...problem.hiddenTests]) {
    assert.equal(problem.parseCustomInput(JSON.stringify(t.args[0])).ok, true);
  }
  const max = problem.hiddenTests.filter((t) => t.args[0].length === 200);
  assert.ok(max.length >= 2);
  assert.ok(max.some((t) => t.expected === true));
  // An even total that still cannot split, and an odd total, both at full size.
  const total = (t) => t.args[0].reduce((a, b) => a + b, 0);
  assert.ok(max.some((t) => t.expected === false && total(t) % 2 === 0));
  assert.ok(max.some((t) => total(t) % 2 === 1));
});

test('the classic wrong answers fail some case', () => {
  const all = [...problem.visibleTests, ...problem.hiddenTests];
  const upward = (nums) => {
    const total = nums.reduce((a, b) => a + b, 0);
    if (total % 2) return false;
    const reach = new Uint8Array(total / 2 + 1);
    reach[0] = 1;
    for (const x of nums) for (let s = x; s <= total / 2; s++) if (reach[s - x]) reach[s] = 1;
    return reach[total / 2] === 1;
  };
  const greedy = (nums) => {
    let a = 0;
    let b = 0;
    for (const x of [...nums].sort((p, q) => q - p)) if (a <= b) a += x; else b += x;
    return a === b;
  };
  const evenTotal = (nums) => nums.reduce((p, q) => p + q, 0) % 2 === 0;
  for (const wrong of [upward, greedy, evenTotal]) {
    assert.ok(all.some((t) => wrong(t.args[0]) !== t.expected), wrong.name);
  }
});

test('custom input parser', () => {
  assert.deepEqual(problem.parseCustomInput('[1,5,11,5]').args, [[1, 5, 11, 5]]);
  assert.equal(problem.parseCustomInput('[]').ok, false);
  assert.equal(problem.parseCustomInput('[0]').ok, false);
  assert.equal(problem.parseCustomInput('[101]').ok, false);
  assert.equal(problem.parseCustomInput('[1.5]').ok, false);
  assert.equal(problem.parseCustomInput('nope').ok, false);
  assert.equal(problem.parseCustomInput(JSON.stringify(Array(201).fill(1))).ok, false);
  assert.equal(problem.parseCustomInput(JSON.stringify(Array(200).fill(100))).ok, true);
});
