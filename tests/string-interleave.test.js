import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32 } from '../src/js/engine/rng.js';
import problem, { reference } from '../src/js/problems/string-interleave/problem.js';

// Brute force: try every way to pick, for each letter of s3, which string it comes from.
// Exponential and independent of the table.
function brute(s1, s2, s3) {
  if (!s3.length) return !s1.length && !s2.length;
  return (s1.length > 0 && s1[0] === s3[0] && brute(s1.slice(1), s2, s3.slice(1)))
    || (s2.length > 0 && s2[0] === s3[0] && brute(s1, s2.slice(1), s3.slice(1)));
}

const word = (rnd, n, alphabet = 'ab') => Array.from({ length: n }, () => alphabet[Math.floor(rnd() * alphabet.length)]).join('');

test('reference matches brute force on 3000 random triples', () => {
  const rnd = mulberry32(9733);
  let trues = 0;
  for (let i = 0; i < 3000; i++) {
    const s1 = word(rnd, Math.floor(rnd() * 7));
    const s2 = word(rnd, Math.floor(rnd() * 7));
    let s3;
    if (rnd() < 0.5) {
      // A real weave, sometimes disturbed by one swap, so both answers show up often.
      let a = 0;
      let b = 0;
      s3 = '';
      while (a < s1.length || b < s2.length) {
        if (b >= s2.length || (a < s1.length && rnd() < 0.5)) s3 += s1[a++];
        else s3 += s2[b++];
      }
      if (s3.length > 1 && rnd() < 0.5) {
        const k = 1 + Math.floor(rnd() * (s3.length - 1));
        s3 = s3.slice(0, k - 1) + s3[k] + s3[k - 1] + s3.slice(k + 1);
      }
    } else {
      s3 = word(rnd, s1.length + s2.length + (rnd() < 0.1 ? 1 : 0));
    }
    const expected = brute(s1, s2, s3);
    if (expected) trues++;
    assert.equal(reference(s1, s2, s3), expected, `${s1} / ${s2} / ${s3}`);
    assert.equal(reference(s2, s1, s3), expected, 'swapping s1 and s2 keeps the answer');
  }
  assert.ok(trues > 500 && trues < 2500, `both answers appear (${trues} true)`);
});

test('visible expectations agree; 15 valid cases; both answers at 1000 x 1000', () => {
  assert.equal(problem.visibleTests.length, 5);
  assert.equal(problem.hiddenTests.length, 10);
  for (const t of problem.visibleTests) assert.equal(reference(...t.args), t.expected);
  for (const t of [...problem.visibleTests, ...problem.hiddenTests]) {
    assert.equal(problem.parseCustomInput(t.args.map((a) => JSON.stringify(a)).join('\n')).ok, true);
  }
  const big = problem.hiddenTests.filter((t) => t.args[0].length === 1000 && t.args[1].length === 1000 && t.args[2].length === 2000);
  assert.ok(big.length >= 4);
  assert.ok(big.some((t) => t.expected === true) && big.some((t) => t.expected === false));
});

test('custom input parser', () => {
  assert.deepEqual(problem.parseCustomInput('"aabcc"\n"dbbca"\n"aadbbcbcac"').args, ['aabcc', 'dbbca', 'aadbbcbcac']);
  assert.deepEqual(problem.parseCustomInput('""\n""\n""').args, ['', '', '']);
  assert.equal(problem.parseCustomInput('"ab"\n"cd"').ok, false);
  assert.equal(problem.parseCustomInput('ab\ncd\nabcd').ok, false);
  assert.equal(problem.parseCustomInput('"Ab"\n"cd"\n"abcd"').ok, false);
  assert.equal(problem.parseCustomInput(`"${'a'.repeat(1001)}"\n""\n"a"`).ok, false);
  assert.equal(problem.parseCustomInput(`""\n""\n"${'a'.repeat(2001)}"`).ok, false);
  assert.equal(problem.parseCustomInput(`""\n""\n"${'a'.repeat(2000)}"`).ok, true);
  assert.equal(problem.parseCustomInput('5\n"b"\n"b"').ok, false);
});
