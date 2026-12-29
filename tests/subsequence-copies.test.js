import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32 } from '../src/js/engine/rng.js';
import { buildSuite } from '../src/js/engine/harness.js';
import problem, { reference } from '../src/js/problems/subsequence-copies/problem.js';

const MOD = 1000000007n;

// Brute force: try every set of positions of s with t.length members literally and count the ones
// that spell t, as a BigInt (exponential, short strings only). Independent of the reference's row.
function enumerate(s, t, i = 0, j = 0) {
  if (j === t.length) return 1n;
  if (s.length - i < t.length - j) return 0n;
  let total = enumerate(s, t, i + 1, j);
  if (s[i] === t[j]) total += enumerate(s, t, i + 1, j + 1);
  return total;
}

// Exact count for long strings: the full 2D table in BigInt, reduced only at the end.
function exact(s, t) {
  let prev = Array.from({ length: t.length + 1 }, (_, j) => (j === 0 ? 1n : 0n));
  for (let i = 1; i <= s.length; i++) {
    const cur = [1n];
    for (let j = 1; j <= t.length; j++) cur[j] = prev[j] + (s[i - 1] === t[j - 1] ? prev[j - 1] : 0n);
    prev = cur;
  }
  return prev[t.length];
}

function randomWord(rnd, len, alphabet) {
  let s = '';
  for (let i = 0; i < len; i++) s += alphabet[Math.floor(rnd() * alphabet.length)];
  return s;
}

test('reference matches literal enumeration on 1500 seeded short strings', () => {
  const rnd = mulberry32(1152);
  const alphabets = ['ab', 'abc', 'a', 'abcdefghijklmnopqrstuvwxyz', 'aab'];
  for (let k = 0; k < 1500; k++) {
    const alphabet = alphabets[k % alphabets.length];
    const s = randomWord(rnd, 1 + Math.floor(rnd() * 16), alphabet);
    const t = randomWord(rnd, 1 + Math.floor(rnd() * 6), alphabet);
    assert.equal(reference(s, t), Number(enumerate(s, t) % MOD), `${s} ${t}`);
  }
});

test('reference matches exact BigInt counts on 200 seeded strings up to 300 letters', () => {
  const rnd = mulberry32(1153);
  for (let k = 0; k < 200; k++) {
    const alphabet = k % 2 ? 'ab' : 'abc';
    const s = randomWord(rnd, 1 + Math.floor(rnd() * 300), alphabet);
    const t = randomWord(rnd, 1 + Math.floor(rnd() * 60), alphabet);
    assert.equal(reference(s, t), Number(exact(s, t) % MOD));
  }
});

test('small edges and a count far past 64 bits', () => {
  assert.equal(reference('a', 'a'), 1);
  assert.equal(reference('a', 'b'), 0);
  assert.equal(reference('ab', 'ba'), 0);
  assert.equal(reference('abc', 'abcd'), 0);
  assert.equal(reference('aaaa', 'aa'), 6);
  const big = exact('a'.repeat(200), 'a'.repeat(100));
  assert.ok(big > 2n ** 64n);
  assert.equal(reference('a'.repeat(200), 'a'.repeat(100)), Number(big % MOD));
});

test('visible expectations agree; edge and max-size cases are hidden; every test parses', () => {
  assert.equal(problem.visibleTests.length, 5);
  assert.equal(problem.hiddenTests.length, 10);
  assert.deepEqual(problem.visibleTests.map((t) => t.expected).slice(0, 4), [3, 5, 0, 6]);
  for (const t of [...problem.visibleTests, ...problem.hiddenTests]) assert.equal(reference(...t.args), t.expected);
  const max = problem.hiddenTests.filter((t) => t.args[0].length === 1000 || t.args[1].length === 1000);
  assert.ok(max.length >= 2);
  assert.ok(max.some((t) => /^a+$/.test(t.args[0]) && /^a+$/.test(t.args[1]) && t.args[1].length === 500), 'C(1000, 500) run');
  assert.ok(max.some((t) => t.expected === 0 && t.args[1].length < t.args[0].length), 'a max run spoiled by t');
  for (const t of [...problem.visibleTests, ...problem.hiddenTests]) {
    const raw = `${JSON.stringify(t.args[0])}\n${JSON.stringify(t.args[1])}`;
    assert.deepEqual(problem.parseCustomInput(raw).args, t.args);
  }
});

test('suite has 15 valid cases', () => {
  assert.equal(buildSuite(problem).length, 15);
});

test('custom input parser rejects bad input', () => {
  assert.equal(problem.parseCustomInput('"abc"').ok, false);
  assert.equal(problem.parseCustomInput('"abc"\nabc').ok, false);
  assert.equal(problem.parseCustomInput('"abc"\n""').ok, false);
  assert.equal(problem.parseCustomInput('"aBc"\n"a"').ok, false);
  assert.equal(problem.parseCustomInput(`"${'a'.repeat(1001)}"\n"a"`).ok, false);
  assert.equal(problem.parseCustomInput('"abc"\n"a"\n"b"').ok, false);
});

test('growth inputs have the declared shape', () => {
  const [s, t] = problem.growth.input(1000, 7);
  assert.equal(s.length, 1000);
  assert.equal(t.length, 500);
});
