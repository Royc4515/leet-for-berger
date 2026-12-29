import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32 } from '../src/js/engine/rng.js';
import problem, { reference } from '../src/js/problems/label-blocks/problem.js';

// Brute force: try every set of cut points, keep the cuts where no letter shows up in two blocks,
// and return the valid cutting with the most blocks (it is unique: valid cut sets are closed
// under union, so the finest one contains every other).
function brute(s) {
  const n = s.length;
  let best = null;
  for (let mask = 0; mask < 1 << (n - 1); mask++) {
    const blocks = [];
    let start = 0;
    for (let i = 0; i < n - 1; i++) {
      if (mask & (1 << i)) {
        blocks.push(s.slice(start, i + 1));
        start = i + 1;
      }
    }
    blocks.push(s.slice(start));
    const owner = new Map();
    let ok = true;
    blocks.forEach((b, k) => {
      for (const c of b) {
        if (owner.has(c) && owner.get(c) !== k) ok = false;
        owner.set(c, k);
      }
    });
    if (ok && (!best || blocks.length > best.length)) best = blocks.map((b) => b.length);
  }
  return best;
}

test('reference matches brute force on 1500 random strings', () => {
  const rnd = mulberry32(83);
  const alphabet = 'abcdefgh';
  for (let i = 0; i < 1500; i++) {
    const n = 1 + Math.floor(rnd() * 12);
    const k = 1 + Math.floor(rnd() * alphabet.length);
    let s = '';
    for (let j = 0; j < n; j++) s += alphabet[Math.floor(rnd() * k)];
    assert.deepEqual(reference(s), brute(s), s);
  }
});

test('visible expectations agree; 15 cases; at least two max-size cases; inputs are valid', () => {
  assert.equal(problem.visibleTests.length, 5);
  assert.equal(problem.hiddenTests.length, 10);
  for (const t of problem.visibleTests) assert.deepEqual(reference(...t.args), t.expected);
  assert.ok(problem.hiddenTests.filter((t) => t.args[0].length === 100000).length >= 2);
  for (const t of [...problem.visibleTests, ...problem.hiddenTests]) {
    assert.equal(problem.parseCustomInput(JSON.stringify(t.args[0])).ok, true);
    assert.equal(t.expected.reduce((a, b) => a + b, 0), t.args[0].length);
  }
});

test('max-size cases put a letter\'s last copy far from the end', () => {
  // A per-index rescan for the last occurrence is quadratic only if some letter's last copy is far
  // from where the scan starts; check the big cases have many blocks or an early-ending letter.
  const big = problem.hiddenTests.filter((t) => t.args[0].length === 100000);
  assert.ok(big.filter((t) => t.args[0].lastIndexOf('a') < 60000).length >= 3);
});

test('custom input parser', () => {
  assert.equal(problem.parseCustomInput('abc').ok, false);
  assert.equal(problem.parseCustomInput('123').ok, false);
  assert.equal(problem.parseCustomInput('""').ok, false);
  assert.equal(problem.parseCustomInput('"aBc"').ok, false);
  assert.equal(problem.parseCustomInput('"a b"').ok, false);
  assert.equal(problem.parseCustomInput(JSON.stringify('a'.repeat(100001))).ok, false);
  assert.deepEqual(problem.parseCustomInput(' "abacbdd" ').args, ['abacbdd']);
  assert.deepEqual(problem.solveReference(['abacbdd']), [5, 2]);
});
