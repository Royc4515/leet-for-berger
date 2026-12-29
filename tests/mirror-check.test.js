import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32 } from '../src/js/engine/rng.js';
import problem, { reference } from '../src/js/problems/mirror-check/problem.js';

// Brute force: build the cleaned, lowercased copy and compare it with its reverse.
function brute(s) {
  const kept = s.replace(/[^A-Za-z0-9]/g, '').toLowerCase();
  return kept === [...kept].reverse().join('');
}

/** Every printable ASCII character, space (32) to tilde (126). */
const PRINTABLE = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join('');

test('reference matches brute force on 3000 random strings', () => {
  const rnd = mulberry32(125);
  // A small alphabet with both cases, a digit and the tricky symbols makes true answers common.
  const small = 'aAbB0P_ [`';
  let trues = 0;
  for (let i = 0; i < 3000; i++) {
    const n = 1 + Math.floor(rnd() * 12);
    const alphabet = i % 3 === 0 ? PRINTABLE : small;
    let s = '';
    for (let j = 0; j < n; j++) s += alphabet[Math.floor(rnd() * alphabet.length)];
    // Every other string is mirrored around its middle, with case flipped at random, to exercise true.
    if (i % 2 === 0) {
      const tail = [...s].reverse().map((ch) => (rnd() < 0.5 ? ch.toUpperCase() : ch.toLowerCase())).join('');
      s += tail;
    }
    const want = brute(s);
    if (want) trues++;
    assert.equal(reference(s), want, JSON.stringify(s));
  }
  assert.ok(trues > 1000, `only ${trues} true cases`);
});

test('visible expectations agree; both answers appear; two max-size cases; inputs are valid', () => {
  for (const t of problem.visibleTests) assert.equal(reference(...t.args), t.expected);
  const all = [...problem.visibleTests, ...problem.hiddenTests];
  assert.equal(problem.visibleTests.length, 5);
  assert.equal(problem.hiddenTests.length, 10);
  for (const t of all) assert.equal(t.expected, brute(t.args[0]));
  assert.ok(problem.hiddenTests.some((t) => t.expected === true));
  assert.ok(problem.hiddenTests.some((t) => t.expected === false));
  const big = problem.hiddenTests.filter((t) => t.args[0].length >= 199999);
  assert.ok(big.length >= 2);
  // The long mirror broken only in the middle is false, and the unbroken one is true.
  assert.ok(big.some((t) => t.expected === true) && big.some((t) => t.expected === false));
  for (const t of all) assert.equal(problem.parseCustomInput(JSON.stringify(t.args[0])).ok, true);
});

test('hidden tests catch the classic letter-test bugs', () => {
  // \w keeps '_'; an 'A'..'z' range keeps [ \ ] ^ _ `; folding by "differ by 32" matches '0' and 'P'.
  const wordChar = (s) => {
    const kept = s.replace(/\W/g, '').toLowerCase();
    return kept === [...kept].reverse().join('');
  };
  const wideRange = (s) => {
    const kept = [...s].filter((c) => /[0-9]/.test(c) || (c >= 'A' && c <= 'z')).join('').toLowerCase();
    return kept === [...kept].reverse().join('');
  };
  const cases = [...problem.visibleTests, ...problem.hiddenTests];
  assert.ok(cases.some((t) => wordChar(t.args[0]) !== t.expected), '\\w bug not caught');
  assert.ok(cases.some((t) => wideRange(t.args[0]) !== t.expected), "'A'..'z' bug not caught");
});

test('custom input parser', () => {
  assert.equal(problem.parseCustomInput('abc').ok, false);
  assert.equal(problem.parseCustomInput('123').ok, false);
  assert.equal(problem.parseCustomInput('""').ok, false);
  assert.equal(problem.parseCustomInput('"caf\\u00e9"').ok, false);
  assert.equal(problem.parseCustomInput(JSON.stringify('a'.repeat(200001))).ok, false);
  assert.equal(problem.parseCustomInput(JSON.stringify('a'.repeat(200000))).ok, true);
  assert.deepEqual(problem.parseCustomInput(' "race a car" ').args, ['race a car']);
  assert.equal(problem.solveReference(['Ab_bA']), true);
});

test('growth input is a true mirror of the requested length', () => {
  const [s] = problem.growth.input(1001, 5);
  assert.equal(s.length, 1001);
  assert.equal(reference(s), true);
  assert.deepEqual(problem.growth.input(1001, 5), [s]);
});
