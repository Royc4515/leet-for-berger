import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32 } from '../src/js/engine/rng.js';
import problem, { reference } from '../src/js/problems/palindrome-cuts/problem.js';

const isPal = (w) => w === [...w].reverse().join('');

// Brute force: each of the n - 1 gaps is cut or not (a bitmask), keep the masks whose pieces are
// all palindromes (checked by reversing, no table), then sort with an explicit comparator on piece
// lengths. Independent of the search order the reference relies on.
function brute(s) {
  const n = s.length;
  const all = [];
  for (let mask = 0; mask < 1 << (n - 1); mask++) {
    const pieces = [];
    let start = 0;
    for (let g = 0; g < n - 1; g++) {
      if (mask & (1 << g)) {
        pieces.push(s.slice(start, g + 1));
        start = g + 1;
      }
    }
    pieces.push(s.slice(start));
    if (pieces.every(isPal)) all.push(pieces);
  }
  const byLengths = (p, q) => {
    for (let i = 0; i < Math.min(p.length, q.length); i++) if (p[i].length !== q[i].length) return p[i].length - q[i].length;
    return p.length - q.length;
  };
  return all.sort(byLengths);
}

test('reference matches brute force on 1500 random inputs', () => {
  const rnd = mulberry32(131);
  for (let t = 0; t < 1500; t++) {
    const n = 1 + Math.floor(rnd() * 11);
    // Few distinct letters, so long palindromes and many answers are common.
    const k = 1 + Math.floor(rnd() * 3);
    let s = '';
    for (let i = 0; i < n; i++) s += String.fromCharCode(97 + Math.floor(rnd() * k));
    assert.deepEqual(reference(s), brute(s), s);
  }
});

test('the fixed order is also lexicographic order of the string lists', () => {
  const lex = (p, q) => {
    for (let i = 0; i < Math.min(p.length, q.length); i++) if (p[i] !== q[i]) return p[i] < q[i] ? -1 : 1;
    return p.length - q.length;
  };
  for (const t of problem.hiddenTests) assert.deepEqual([...t.expected].sort(lex), t.expected);
});

test('visible expectations agree; max-size cases; inputs are valid', () => {
  assert.equal(problem.visibleTests.length, 5);
  assert.equal(problem.hiddenTests.length, 10);
  for (const t of problem.visibleTests) assert.deepEqual(reference(...t.args), t.expected);
  assert.ok(problem.hiddenTests.filter((t) => t.args[0].length === 16).length >= 2);
  assert.ok(problem.hiddenTests.some((t) => t.expected.length === 1 << 15), 'one case reaches 2^15 answers');
  for (const t of [...problem.visibleTests, ...problem.hiddenTests]) {
    assert.equal(problem.parseCustomInput(JSON.stringify(t.args[0])).ok, true);
    for (const answer of t.expected) {
      assert.equal(answer.join(''), t.args[0]);
      assert.ok(answer.every(isPal));
    }
  }
});

test('custom input parser', () => {
  assert.equal(problem.parseCustomInput('""').ok, false);
  assert.equal(problem.parseCustomInput('"aB"').ok, false);
  assert.equal(problem.parseCustomInput('"a b"').ok, false);
  assert.equal(problem.parseCustomInput('aab').ok, false);
  assert.equal(problem.parseCustomInput('["aab"]').ok, false);
  assert.equal(problem.parseCustomInput(JSON.stringify('a'.repeat(17))).ok, false);
  assert.deepEqual(problem.parseCustomInput(' "aab" ').args, ['aab']);
});
