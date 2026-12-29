import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32 } from '../src/js/engine/rng.js';
import { buildSuite } from '../src/js/engine/harness.js';
import problem, { reference } from '../src/js/problems/digit-decodings/problem.js';

const MOD = 1000000007n;

// Brute force: try every split into codes literally and count the valid ones as a BigInt
// (exponential, short strings only). Independent of the reference's rolling counts.
function enumerate(s, i = 0) {
  if (i === s.length) return 1n;
  if (s[i] === '0') return 0n;
  let total = enumerate(s, i + 1);
  if (i + 1 < s.length && Number(s.slice(i, i + 2)) <= 26) total += enumerate(s, i + 2);
  return total;
}

// Exact count for long strings: the full prefix table in BigInt, reduced only at the end.
function exact(s) {
  const f = [1n];
  for (let i = 1; i <= s.length; i++) {
    let v = s[i - 1] !== '0' ? f[i - 1] : 0n;
    if (i > 1 && s[i - 2] !== '0' && Number(s.slice(i - 2, i)) <= 26) v += f[i - 2];
    f.push(v);
  }
  return f[s.length];
}

/** Seeded digit string; zeros are common so the 0 rules get exercised. */
function randomDigits(rnd, len, alphabet) {
  let s = '';
  for (let i = 0; i < len; i++) s += alphabet[Math.floor(rnd() * alphabet.length)];
  return s;
}

test('reference matches literal enumeration on 1500 seeded short strings', () => {
  const rnd = mulberry32(9104);
  const alphabets = ['0123456789', '0012', '1234567', '120', '2678'];
  for (let t = 0; t < 1500; t++) {
    const s = randomDigits(rnd, 1 + Math.floor(rnd() * 18), alphabets[t % alphabets.length]);
    assert.equal(reference(s), Number(enumerate(s) % MOD), s);
  }
});

test('reference matches exact BigInt counts on 300 seeded strings up to 600 digits', () => {
  const rnd = mulberry32(9105);
  for (let t = 0; t < 300; t++) {
    const s = randomDigits(rnd, 1 + Math.floor(rnd() * 600), t % 2 ? '12' : '0123456789'.slice(0, 3 + (t % 8)));
    assert.equal(reference(s), Number(exact(s) % MOD));
  }
});

test('zero rules and small edges', () => {
  assert.equal(reference('0'), 0);
  assert.equal(reference('06'), 0);
  assert.equal(reference('10'), 1);
  assert.equal(reference('100'), 0);
  assert.equal(reference('2101'), 1);
  assert.equal(reference('27'), 1);
  assert.equal(reference('30'), 0);
  assert.equal(reference('26'), 2);
});

test('visible expectations agree; edge and max-size cases are hidden; every test parses', () => {
  assert.equal(problem.visibleTests.length, 5);
  assert.equal(problem.hiddenTests.length, 10);
  for (const t of problem.visibleTests) assert.equal(reference(...t.args), t.expected);
  const hidden = problem.hiddenTests.map((t) => t.args[0]);
  for (const s of ['06', '10', '100', '2101', '27', '30']) assert.ok(hidden.includes(s), s);
  const max = problem.hiddenTests.filter((t) => t.args[0].length === 100000);
  assert.ok(max.length >= 2);
  assert.ok(max.some((t) => /^1+$/.test(t.args[0])), 'a max-length run of 1s');
  assert.ok(max.some((t) => !t.args[0].includes('0')), 'a max-length zero-free string');
  assert.ok(max.some((t) => t.expected === 0), 'a max-length string spoiled at the end');
  for (const t of [...problem.visibleTests, ...problem.hiddenTests]) {
    assert.equal(problem.parseCustomInput(JSON.stringify(t.args[0])).ok, true);
  }
});

test('suite has 15 valid cases', () => {
  const suite = buildSuite(problem);
  assert.equal(suite.length, 15);
});

test('custom input parser accepts bare and quoted digits, rejects bad input', () => {
  assert.deepEqual(problem.parseCustomInput('226').args, ['226']);
  assert.deepEqual(problem.parseCustomInput('"06"').args, ['06']);
  assert.equal(problem.parseCustomInput('').ok, false);
  assert.equal(problem.parseCustomInput('""').ok, false);
  assert.equal(problem.parseCustomInput('12a').ok, false);
  assert.equal(problem.parseCustomInput('-12').ok, false);
  assert.equal(problem.parseCustomInput('"12').ok, false);
  assert.equal(problem.parseCustomInput('1'.repeat(100001)).ok, false);
});
