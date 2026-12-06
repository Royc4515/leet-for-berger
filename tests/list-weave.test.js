import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32 } from '../src/js/engine/rng.js';
import problem, { reference } from '../src/js/problems/list-weave/problem.js';

// Brute force on real nodes: for every front node, walk to the tail, detach it and splice it in
// right after the front node. O(n^2), but it follows the statement literally.
function brute(values) {
  let head = null;
  for (let i = values.length - 1; i >= 0; i--) head = { val: values[i], next: head };
  let cur = head;
  while (cur && cur.next && cur.next.next) {
    let beforeTail = cur;
    while (beforeTail.next.next) beforeTail = beforeTail.next;
    const tail = beforeTail.next;
    beforeTail.next = null;
    tail.next = cur.next;
    cur.next = tail;
    cur = tail.next;
  }
  const out = [];
  for (let n = head; n; n = n.next) out.push(n.val);
  return out;
}

test('reference matches brute force on 3000 random lists', () => {
  const rnd = mulberry32(143);
  for (let t = 0; t < 3000; t++) {
    const n = 1 + Math.floor(rnd() * 12);
    const values = Array.from({ length: n }, () => 1 + Math.floor(rnd() * 1000));
    assert.deepEqual(reference(values), brute(values), `${values}`);
  }
});

test('the weave is a permutation that keeps the head first', () => {
  const rnd = mulberry32(7);
  for (let t = 0; t < 200; t++) {
    const values = Array.from({ length: 1 + Math.floor(rnd() * 50) }, (_, i) => i + 1);
    const out = reference(values);
    assert.equal(out[0], 1);
    assert.deepEqual([...out].sort((a, b) => a - b), values);
  }
});

test('visible expectations agree; 15 valid cases; max-size cases of both parities', () => {
  assert.equal(problem.visibleTests.length, 5);
  assert.equal(problem.hiddenTests.length, 10);
  for (const t of problem.visibleTests) assert.deepEqual(reference(...t.args), t.expected);
  for (const t of problem.hiddenTests) assert.deepEqual(reference(...t.args), t.expected);
  // Two max-size lists of different parity, so an O(n^2) walk to the tail is far too slow and an
  // off-by-one middle shows on one of them.
  const big = problem.hiddenTests.filter((t) => t.args[0].length >= 99999);
  assert.ok(big.length >= 2);
  assert.ok(big.some((t) => t.args[0].length % 2 === 0));
  assert.ok(big.some((t) => t.args[0].length % 2 === 1));
  for (const t of [...problem.visibleTests, ...problem.hiddenTests]) {
    assert.equal(problem.parseCustomInput(JSON.stringify(t.args[0])).ok, true);
  }
});

test('custom input parser', () => {
  assert.deepEqual(problem.parseCustomInput('[1,2,3]').args, [[1, 2, 3]]);
  assert.deepEqual(problem.parseCustomInput('  [1000]\n').args, [[1000]]);
  assert.equal(problem.parseCustomInput('[]').ok, false);
  assert.equal(problem.parseCustomInput('[0]').ok, false);
  assert.equal(problem.parseCustomInput('[1001]').ok, false);
  assert.equal(problem.parseCustomInput('[1.5]').ok, false);
  assert.equal(problem.parseCustomInput('{"a":1}').ok, false);
  assert.equal(problem.parseCustomInput('1,2').ok, false);
  assert.equal(problem.parseCustomInput(JSON.stringify(Array(100001).fill(1))).ok, false);
  assert.equal(problem.parseCustomInput(JSON.stringify(Array(100000).fill(1))).ok, true);
});
