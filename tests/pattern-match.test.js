import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32 } from '../src/js/engine/rng.js';
import problem, { reference } from '../src/js/problems/pattern-match/problem.js';

// Brute force: plain backtracking on the first pattern element, no table. Independent of the DP.
function brute(s, p) {
  if (!p.length) return !s.length;
  const first = s.length > 0 && (p[0] === '.' || p[0] === s[0]);
  if (p.length >= 2 && p[1] === '*') return brute(s, p.slice(2)) || (first && brute(s.slice(1), p));
  return first && brute(s.slice(1), p.slice(1));
}

const pick = (rnd, k) => Math.floor(rnd() * k);
const word = (rnd, n) => Array.from({ length: n }, () => 'ab'[pick(rnd, 2)]).join('');
/** A random valid pattern: elements from {a, b, .}, each starred with probability 0.4. */
function pattern(rnd, k) {
  let p = '';
  for (let e = 0; e < k; e++) p += 'ab.'[pick(rnd, 3)] + (rnd() < 0.4 ? '*' : '');
  return p;
}

test('reference matches brute force on 3000 random pairs', () => {
  const rnd = mulberry32(1031);
  let trues = 0;
  for (let i = 0; i < 3000; i++) {
    const s = word(rnd, 1 + pick(rnd, 7));
    const p = pattern(rnd, 1 + pick(rnd, 6));
    const want = brute(s, p);
    if (want) trues++;
    assert.equal(reference(s, p), want, `${s} / ${p}`);
  }
  // Both answers must be well represented, or the comparison proves little.
  assert.ok(trues > 300 && trues < 2700, `trues = ${trues}`);
});

test('reference agrees with an anchored JS RegExp on small inputs', () => {
  // The statement forbids a regex engine in solutions; in a test it is an independent oracle.
  const rnd = mulberry32(1033);
  for (let i = 0; i < 2000; i++) {
    const s = word(rnd, 1 + pick(rnd, 9));
    const p = pattern(rnd, 1 + pick(rnd, 7));
    assert.equal(reference(s, p), new RegExp(`^(?:${p})$`).test(s), `${s} / ${p}`);
  }
});

test('visible expectations agree; 15 valid cases; max-size cases; both answers', () => {
  assert.equal(problem.visibleTests.length, 5);
  assert.equal(problem.hiddenTests.length, 10);
  for (const t of problem.visibleTests) assert.equal(reference(...t.args), t.expected);
  const all = [...problem.visibleTests, ...problem.hiddenTests];
  for (const t of all) {
    assert.equal(problem.parseCustomInput(t.args.map((a) => JSON.stringify(a)).join('\n')).ok, true, t.args[1].slice(0, 20));
  }
  const big = problem.hiddenTests.filter((t) => t.args[0].length === 1000);
  assert.ok(big.length >= 4);
  assert.ok(big.some((t) => t.expected) && big.some((t) => !t.expected));
  assert.ok(big.filter((t) => t.args[1].startsWith('.*')).length >= 2, 'patterns led by ".*"');
  assert.ok(problem.hiddenTests.some((t) => t.args[1] === 'a*'.repeat(500)), 'catastrophic backtracking case');
});

test('custom input parser', () => {
  assert.deepEqual(problem.parseCustomInput('"aab"\n"c*a*b"').args, ['aab', 'c*a*b']);
  assert.deepEqual(problem.parseCustomInput('"ab"\n".*"').args, ['ab', '.*']);
  assert.equal(problem.parseCustomInput('"aab"').ok, false);
  assert.equal(problem.parseCustomInput('aab\nc*a*b').ok, false);
  assert.equal(problem.parseCustomInput('""\n"a*"').ok, false, 's must not be empty');
  assert.equal(problem.parseCustomInput('"a"\n""').ok, false, 'p must not be empty');
  assert.equal(problem.parseCustomInput('"Ab"\n"a*"').ok, false);
  assert.equal(problem.parseCustomInput('"a."\n"a*"').ok, false, 's has letters only');
  assert.equal(problem.parseCustomInput('"a"\n"*a"').ok, false, 'leading star');
  assert.equal(problem.parseCustomInput('"a"\n"a**"').ok, false, 'two stars in a row');
  assert.equal(problem.parseCustomInput('"a"\n"a+"').ok, false);
  assert.equal(problem.parseCustomInput(`"${'a'.repeat(1001)}"\n"a*"`).ok, false);
  assert.equal(problem.parseCustomInput(`"a"\n"${'a*'.repeat(500)}a"`).ok, false);
  assert.equal(problem.parseCustomInput('5\n"a"').ok, false);
});
