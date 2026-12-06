import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32 } from '../src/js/engine/rng.js';
import problem, { reference } from '../src/js/problems/shared-subsequence/problem.js';

// Brute force: every subsequence of a, kept if it is also a subsequence of b. Independent of the table.
function isSubsequence(s, t) {
  let i = 0;
  for (const ch of t) if (i < s.length && s[i] === ch) i++;
  return i === s.length;
}
function brute(a, b) {
  let best = 0;
  for (let mask = 0; mask < 1 << a.length; mask++) {
    let s = '';
    for (let i = 0; i < a.length; i++) if (mask & (1 << i)) s += a[i];
    if (s.length > best && isSubsequence(s, b)) best = s.length;
  }
  return best;
}

const word = (rnd, n) => Array.from({ length: n }, () => 'abc'[Math.floor(rnd() * 3)]).join('');

test('reference matches brute force on 2000 random string pairs', () => {
  const rnd = mulberry32(1143);
  for (let i = 0; i < 2000; i++) {
    const a = word(rnd, 1 + Math.floor(rnd() * 8));
    const b = word(rnd, 1 + Math.floor(rnd() * 8));
    assert.equal(reference(a, b), brute(a, b), `${a} / ${b}`);
    assert.equal(reference(a, b), reference(b, a), 'the answer is symmetric');
  }
});

test('visible expectations agree; 15 valid cases; at least two 1000 x 1000 cases', () => {
  assert.equal(problem.visibleTests.length, 5);
  assert.equal(problem.hiddenTests.length, 10);
  for (const t of problem.visibleTests) assert.equal(reference(...t.args), t.expected);
  for (const t of [...problem.visibleTests, ...problem.hiddenTests]) {
    assert.equal(problem.parseCustomInput(t.args.map((a) => JSON.stringify(a)).join('\n')).ok, true);
  }
  assert.ok(problem.hiddenTests.filter((t) => t.args[0].length === 1000 && t.args[1].length === 1000).length >= 2);
});

test('hidden cases cover identical, disjoint, single letter and repeated letters', () => {
  const h = problem.hiddenTests;
  assert.ok(h.some((t) => t.args[0] === t.args[1] && t.args[0].length === 1000 && t.expected === 1000), 'identical');
  assert.ok(h.some((t) => t.args[0].length === 1000 && t.expected === 0), 'disjoint alphabets');
  assert.ok(h.some((t) => t.args[0].length === 1 && t.args[1].length === 1 && t.expected === 0), 'single letters, no match');
  assert.ok(h.some((t) => t.args[0] === 'a'.repeat(1000) && t.expected === 500), 'repeated letters');
});

test('custom input parser', () => {
  assert.deepEqual(problem.parseCustomInput('"abcde"\n"ace"').args, ['abcde', 'ace']);
  assert.equal(problem.parseCustomInput('"abcde"').ok, false);
  assert.equal(problem.parseCustomInput('abcde\nace').ok, false);
  assert.equal(problem.parseCustomInput('""\n"ace"').ok, false);
  assert.equal(problem.parseCustomInput('"Abc"\n"ace"').ok, false);
  assert.equal(problem.parseCustomInput(`"${'a'.repeat(1001)}"\n"b"`).ok, false);
  assert.equal(problem.parseCustomInput('5\n"b"').ok, false);
});
