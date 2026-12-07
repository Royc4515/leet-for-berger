import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32 } from '../src/js/engine/rng.js';
import problem, { reference, digitSquareSum } from '../src/js/problems/digit-square-loop/problem.js';

// Brute force: walk the sequence and remember every value in a set; a repeat without 1 is a loop.
const brute = (n) => {
  const seen = new Set();
  let x = n;
  while (x !== 1 && !seen.has(x)) {
    seen.add(x);
    x = String(x).split('').reduce((s, c) => s + Number(c) ** 2, 0);
  }
  return x === 1;
};

// Classic wrong answers.
const stopAtOneDigit = (n) => {
  let x = n;
  while (x >= 10) x = digitSquareSum(x);
  return x === 1;
};
const smallCap = (n) => {
  let x = n;
  for (let i = 0; i < 3 && x !== 1; i++) x = digitSquareSum(x);
  return x === 1;
};

test('digitSquareSum adds the squared digits', () => {
  assert.equal(digitSquareSum(82), 68);
  assert.equal(digitSquareSum(1999999999), 1 + 9 * 81);
  assert.equal(digitSquareSum(2147483647), 4 + 1 + 16 + 49 + 16 + 64 + 9 + 36 + 16 + 49);
});

test('reference matches brute force on every value up to 20000 and 5000 seeded values', () => {
  for (let n = 1; n <= 20000; n++) assert.equal(reference(n), brute(n), String(n));
  const rnd = mulberry32(202);
  for (let i = 0; i < 5000; i++) {
    const n = 1 + Math.floor(rnd() * 2147483647);
    assert.equal(reference(n), brute(n), String(n));
  }
  assert.equal(reference(2147483647), brute(2147483647));
});

test('visible expectations agree; 15 valid cases; both answers and the largest n appear', () => {
  assert.equal(problem.visibleTests.length, 5);
  assert.equal(problem.hiddenTests.length, 10);
  for (const t of problem.visibleTests) {
    assert.equal(reference(...t.args), t.expected);
    assert.equal(brute(...t.args), t.expected);
  }
  for (const t of [...problem.visibleTests, ...problem.hiddenTests]) {
    assert.equal(problem.parseCustomInput(String(t.args[0])).ok, true);
    assert.equal(brute(...t.args), t.expected);
  }
  const hidden = problem.hiddenTests;
  assert.ok(hidden.some((t) => t.args[0] === 2147483647));
  assert.ok(hidden.filter((t) => t.args[0] >= 1000000000).length >= 2, 'at least 2 max-size (10-digit) inputs');
  assert.ok(hidden.some((t) => t.expected === true) && hidden.some((t) => t.expected === false));
});

test('hidden tests are deterministic', async () => {
  const again = await import(`../src/js/problems/digit-square-loop/problem.js?again=${Date.now()}`);
  assert.deepEqual(again.problem.hiddenTests, problem.hiddenTests);
});

test('hidden tests catch the classic wrong answers', () => {
  for (const wrong of [stopAtOneDigit, smallCap]) {
    assert.ok(problem.hiddenTests.some((t) => wrong(...t.args) !== t.expected), `${wrong.name} passes every hidden case`);
  }
});

test('custom input parser rejects out-of-range and malformed values', () => {
  assert.deepEqual(problem.parseCustomInput(' 19 ').args, [19]);
  assert.deepEqual(problem.parseCustomInput('2147483647').args, [2147483647]);
  assert.equal(problem.parseCustomInput('0').ok, false);
  assert.equal(problem.parseCustomInput('-7').ok, false);
  assert.equal(problem.parseCustomInput('2147483648').ok, false);
  assert.equal(problem.parseCustomInput('2.5').ok, false);
  assert.equal(problem.parseCustomInput('').ok, false);
  assert.equal(problem.solveReference([19]), true);
});
