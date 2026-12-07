import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32 } from '../src/js/engine/rng.js';
import problem, { reference } from '../src/js/problems/convoy-count/problem.js';

// Brute force from the definition: a car leads its own convoy when no car ahead of it arrives at
// the same time or later. Times are compared exactly with BigInt cross-multiplication.
function brute(target, position, speed) {
  let convoys = 0;
  for (let i = 0; i < position.length; i++) {
    const di = BigInt(target - position[i]);
    let held = false;
    for (let j = 0; j < position.length; j++) {
      if (position[j] <= position[i]) continue;
      if (BigInt(target - position[j]) * BigInt(speed[i]) >= di * BigInt(speed[j])) held = true;
    }
    if (!held) convoys++;
  }
  return convoys;
}

/** The reference with the arrival time computed by `time(dist, speed)` instead of cross-multiplying. */
function dividing(time) {
  return (target, position, speed) => {
    const order = position.map((_, i) => i).sort((a, b) => position[b] - position[a]);
    let convoys = 0;
    let lead = -Infinity;
    for (const i of order) {
      const t = time(target, position[i], speed[i]);
      if (t > lead) {
        convoys++;
        lead = t;
      }
    }
    return convoys;
  };
}

/** The reference with 32-bit wrapping products, as `int * int` in Java, C, C++ or C#. */
function wrapping(target, position, speed) {
  const order = position.map((_, i) => i).sort((a, b) => position[b] - position[a]);
  let convoys = 0;
  let leadDist = 0;
  let leadSpeed = 1;
  for (const i of order) {
    const dist = target - position[i];
    if (Math.imul(dist, leadSpeed) > Math.imul(leadDist, speed[i])) {
      convoys++;
      leadDist = dist;
      leadSpeed = speed[i];
    }
  }
  return convoys;
}

const allTests = () => [...problem.visibleTests, ...problem.hiddenTests];
const failsSome = (fn) => allTests().some((t) => fn(...t.args) !== t.expected);

test('reference matches the definition on 3000 random inputs', () => {
  const rnd = mulberry32(853);
  for (let k = 0; k < 3000; k++) {
    const target = 1 + Math.floor(rnd() * 30);
    const n = 1 + Math.floor(rnd() * Math.min(target, 9));
    const slots = Array.from({ length: target }, (_, i) => i);
    for (let i = 0; i < n; i++) {
      const j = i + Math.floor(rnd() * (target - i));
      [slots[i], slots[j]] = [slots[j], slots[i]];
    }
    const position = slots.slice(0, n);
    const speed = position.map(() => 1 + Math.floor(rnd() * 6));
    assert.equal(reference(target, position, speed), brute(target, position, speed));
  }
});

test('visible expectations agree; small hidden cases agree with the definition', () => {
  for (const t of problem.visibleTests) assert.equal(reference(...t.args), t.expected);
  for (const t of allTests()) if (t.args[1].length <= 1000) assert.equal(brute(...t.args), t.expected);
});

test('15 valid cases, at least two at max size', () => {
  assert.equal(problem.visibleTests.length, 5);
  assert.equal(problem.hiddenTests.length, 10);
  assert.ok(problem.hiddenTests.filter((t) => t.args[1].length === 100000).length >= 3);
  for (const t of allTests()) {
    const raw = `${t.args[0]}\n${JSON.stringify(t.args[1])}\n${JSON.stringify(t.args[2])}`;
    assert.equal(problem.parseCustomInput(raw).ok, true);
  }
});

test('the cases catch divided times and 32-bit products', () => {
  // A 64-bit double division is exact enough here; these shortcuts are not.
  assert.ok(failsSome(dividing((T, p, s) => Math.trunc((T - p) / s))), 'integer division');
  assert.ok(failsSome(dividing((T, p, s) => Math.fround(Math.fround(T - p) / Math.fround(s)))), '32-bit float');
  assert.ok(failsSome(dividing((T, p, s) => T / s - p / s)), 'target / s - p / s');
  assert.ok(failsSome(wrapping), '32-bit products');
  assert.equal(failsSome(dividing((T, p, s) => (T - p) / s)), false);
});

test('custom input parser', () => {
  assert.equal(problem.parseCustomInput('10\n[0,4]').ok, false);
  assert.equal(problem.parseCustomInput('0\n[0]\n[1]').ok, false);
  assert.equal(problem.parseCustomInput('1000001\n[0]\n[1]').ok, false);
  assert.equal(problem.parseCustomInput('10\n[]\n[]').ok, false);
  assert.equal(problem.parseCustomInput('10\n[10]\n[1]').ok, false);
  assert.equal(problem.parseCustomInput('10\n[-1]\n[1]').ok, false);
  assert.equal(problem.parseCustomInput('10\n[3,3]\n[1,2]').ok, false);
  assert.equal(problem.parseCustomInput('10\n[3,4]\n[1]').ok, false);
  assert.equal(problem.parseCustomInput('10\n[3]\n[0]').ok, false);
  assert.equal(problem.parseCustomInput('10\n[3]\n[1000001]').ok, false);
  assert.equal(problem.parseCustomInput('10\n[3.5]\n[1]').ok, false);
  assert.equal(problem.parseCustomInput('far\n[3]\n[1]').ok, false);
  assert.deepEqual(problem.parseCustomInput('10\n[0,4]\n[1,2]').args, [10, [0, 4], [1, 2]]);
  assert.equal(problem.solveReference([10, [0, 4], [1, 2]]), 2);
});
