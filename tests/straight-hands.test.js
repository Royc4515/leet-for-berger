import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32 } from '../src/js/engine/rng.js';
import problem, { reference } from '../src/js/problems/straight-hands/problem.js';

// Brute force: try every way to pick a group containing the first remaining card. Independent of
// the greedy: it never assumes the smallest card must start its group.
function brute(hand, size) {
  if (hand.length === 0) return true;
  if (hand.length % size !== 0) return false;
  const first = hand[0];
  // The first card sits at some position p in its group, so the group starts at first - p.
  for (let p = 0; p < size; p++) {
    const rest = [...hand];
    let ok = true;
    for (let v = first - p; v < first - p + size; v++) {
      const i = rest.indexOf(v);
      if (i < 0) { ok = false; break; }
      rest.splice(i, 1);
    }
    if (ok && brute(rest, size)) return true;
  }
  return false;
}

test('reference matches brute force on 3000 random hands', () => {
  const rnd = mulberry32(97);
  for (let t = 0; t < 3000; t++) {
    const n = 1 + Math.floor(rnd() * 9);
    const hand = Array.from({ length: n }, () => Math.floor(rnd() * 6));
    const size = 1 + Math.floor(rnd() * Math.min(n, 4));
    assert.equal(reference(hand, size), brute(hand, size), JSON.stringify([hand, size]));
  }
});

test('visible expectations agree; max-size cases; both answers hidden; every test parses', () => {
  assert.equal(problem.visibleTests.length, 5);
  assert.equal(problem.hiddenTests.length, 10);
  for (const t of problem.visibleTests) assert.equal(reference(...t.args), t.expected);
  const max = problem.hiddenTests.filter((t) => t.args[0].length === 10000);
  assert.ok(max.length >= 2);
  assert.ok(max.some((t) => t.args[1] === 1));
  assert.ok(max.some((t) => t.args[1] === 10000));
  assert.ok(problem.hiddenTests.some((t) => t.expected === true));
  assert.ok(problem.hiddenTests.some((t) => t.expected === false));
  assert.ok(max.some((t) => t.expected === false));
  for (const t of [...problem.visibleTests, ...problem.hiddenTests]) {
    assert.equal(problem.parseCustomInput(`${JSON.stringify(t.args[0])}\n${t.args[1]}`).ok, true);
  }
});

test('the reference does not reorder the caller\'s hand', () => {
  const hand = [3, 1, 2];
  reference(hand, 3);
  assert.deepEqual(hand, [3, 1, 2]);
});

test('custom input parser rejects bad input', () => {
  assert.equal(problem.parseCustomInput('[1,2]').ok, false);
  assert.equal(problem.parseCustomInput('[]\n1').ok, false);
  assert.equal(problem.parseCustomInput('[-1]\n1').ok, false);
  assert.equal(problem.parseCustomInput('[1000000001]\n1').ok, false);
  assert.equal(problem.parseCustomInput('[1,2]\n3').ok, false);
  assert.equal(problem.parseCustomInput('[1,2]\n0').ok, false);
  assert.equal(problem.parseCustomInput('[1,2]\n1.5').ok, false);
  assert.equal(problem.parseCustomInput('[1,\n2').ok, false);
  assert.deepEqual(problem.parseCustomInput('[1,2]\n2').args, [[1, 2], 2]);
});
