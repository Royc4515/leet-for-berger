import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32 } from '../src/js/engine/rng.js';
import problem, { reference } from '../src/js/problems/digit-increment/problem.js';

// Brute force: arbitrary precision arithmetic, independent of the carry walk.
function brute(digits) {
  return (BigInt(digits.join('')) + 1n).toString().split('').map(Number);
}

// Classic wrong answers.
const noCarry = (digits) => [...digits.slice(0, -1), digits[digits.length - 1] + 1];
const noGrowth = (digits) => {
  const out = digits.slice();
  for (let i = out.length - 1; i >= 0; i--) {
    if (out[i] < 9) {
      out[i] += 1;
      return out;
    }
    out[i] = 0;
  }
  return out;
};
const viaNumber = (digits) => String(Number(digits.join('')) + 1).split('').map(Number);

/** A seeded valid digit array, biased toward 9s so carries of every length appear. */
function randomCase(rnd) {
  const n = 1 + Math.floor(rnd() * 30);
  const nineBias = rnd();
  const d = Array.from({ length: n }, () => (rnd() < nineBias ? 9 : Math.floor(rnd() * 10)));
  if (n > 1 && d[0] === 0) d[0] = 1 + Math.floor(rnd() * 9);
  return d;
}

test('reference matches BigInt brute force on 2000 seeded arrays', () => {
  const rnd = mulberry32(66);
  for (let i = 0; i < 2000; i++) {
    const d = randomCase(rnd);
    assert.deepEqual(reference(d), brute(d), JSON.stringify(d));
  }
  for (let n = 1; n <= 40; n++) assert.deepEqual(reference(Array(n).fill(9)), brute(Array(n).fill(9)));
});

test('reference does not modify its input', () => {
  const d = [1, 9, 9];
  reference(d);
  assert.deepEqual(d, [1, 9, 9]);
});

test('visible expectations agree; 15 valid cases; at least 2 at 10^5 digits, all 9s among them', () => {
  assert.equal(problem.visibleTests.length, 5);
  assert.equal(problem.hiddenTests.length, 10);
  for (const t of [...problem.visibleTests, ...problem.hiddenTests]) {
    assert.deepEqual(reference(...t.args), t.expected);
    assert.equal(problem.parseCustomInput(JSON.stringify(t.args[0])).ok, true);
  }
  for (const t of [...problem.visibleTests, ...problem.hiddenTests.slice(0, 4)]) {
    assert.deepEqual(t.expected, brute(t.args[0]));
  }
  const max = problem.hiddenTests.filter((t) => t.args[0].length === 100000);
  assert.ok(max.length >= 2);
  assert.ok(max.some((t) => t.args[0].every((v) => v === 9) && t.expected.length === 100001));
});

test('hidden tests catch the classic wrong answers', () => {
  for (const wrong of [noCarry, noGrowth, viaNumber]) {
    assert.ok(
      problem.hiddenTests.some((t) => JSON.stringify(wrong(...t.args)) !== JSON.stringify(t.expected)),
      `${wrong.name} passes every hidden case`,
    );
  }
});

test('growth input is all 9s at the requested length', () => {
  const [d] = problem.growth.input(1000, 1);
  assert.equal(d.length, 1000);
  assert.ok(d.every((v) => v === 9));
});

test('custom input parser rejects malformed arrays', () => {
  assert.deepEqual(problem.parseCustomInput('[1, 2, 9]').args, [[1, 2, 9]]);
  assert.deepEqual(problem.parseCustomInput('[0]').args, [[0]]);
  assert.equal(problem.parseCustomInput('[]').ok, false);
  assert.equal(problem.parseCustomInput('[0, 1]').ok, false);
  assert.equal(problem.parseCustomInput('[10]').ok, false);
  assert.equal(problem.parseCustomInput('[-1]').ok, false);
  assert.equal(problem.parseCustomInput('[1.5]').ok, false);
  assert.equal(problem.parseCustomInput('5').ok, false);
  assert.equal(problem.parseCustomInput('nope').ok, false);
  assert.equal(problem.parseCustomInput(JSON.stringify(Array(100001).fill(9))).ok, false);
});
