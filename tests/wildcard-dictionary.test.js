import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32 } from '../src/js/engine/rng.js';
import problem, { reference } from '../src/js/problems/wildcard-dictionary/problem.js';

// Brute force: a list of added words; a search compares the pattern with every word of the same
// length, letter by letter. Independent of the reference's trie.
function brute(ops, args) {
  const words = [];
  const matches = (w, p) => w.length === p.length && [...p].every((c, j) => c === '.' || c === w[j]);
  return ops.map((op, i) => {
    const s = args[i][0];
    if (op === 'addWord') words.push(s);
    if (op === 'search') return words.some((w) => matches(w, s));
    return null;
  });
}

test('reference matches brute force on 1000 random sessions', () => {
  const rnd = mulberry32(211);
  const word = (letters) => {
    let s = '';
    const len = 1 + Math.floor(rnd() * 4);
    for (let i = 0; i < len; i++) s += letters[Math.floor(rnd() * letters.length)];
    return s;
  };
  let hits = 0;
  for (let t = 0; t < 1000; t++) {
    const ops = ['WordDictionary'];
    const args = [[]];
    for (let i = 0; i < 30; i++) {
      if (rnd() < 0.4) {
        ops.push('addWord');
        args.push([word('abc')]);
      } else {
        // Up to 2 dots, at any position, including every position of a short pattern.
        const chars = word('abc').split('');
        const dots = Math.floor(rnd() * 3);
        for (let d = 0; d < dots; d++) chars[Math.floor(rnd() * chars.length)] = '.';
        ops.push('search');
        args.push([chars.join('')]);
      }
    }
    const got = reference(ops, args);
    assert.deepEqual(got, brute(ops, args));
    hits += got.filter((x) => x === true).length;
  }
  assert.ok(hits > 1000);
});

test('visible expectations agree; max-size cases; inputs are valid', () => {
  assert.equal(problem.visibleTests.length, 5);
  assert.equal(problem.hiddenTests.length, 10);
  for (const t of problem.visibleTests) assert.deepEqual(reference(...t.args), t.expected);
  for (const i of [0, 1, 2, 3, 4, 5, 9]) assert.deepEqual(problem.hiddenTests[i].expected, brute(...problem.hiddenTests[i].args));
  // 5 * 10^4 stored words searched 5 * 10^4 times with dots: a list scan is billions of comparisons.
  const big = problem.hiddenTests.filter((t) => t.args[0].length === 100001 && t.args[0].filter((o) => o === 'addWord').length === 50000);
  assert.ok(big.length >= 2);
  for (const t of big) {
    assert.ok(t.expected.includes(true) && t.expected.includes(false));
    assert.ok(t.args[1].filter((a) => a[0]?.includes('.')).length > 25000);
  }
  // The shared-beginning case: every dot sits in the 20-letter beginning, so a list scan cannot exit early.
  assert.ok(problem.hiddenTests[6].args[1].slice(50001).every((a) => a[0].length === 25 && a[0].lastIndexOf('.') < 20));
  assert.ok(problem.hiddenTests[9].args[1].slice(2001).every((a) => a[0].startsWith('..')));
  for (const t of [...problem.visibleTests, ...problem.hiddenTests]) {
    const raw = `${JSON.stringify(t.args[0])}\n${JSON.stringify(t.args[1])}`;
    assert.equal(problem.parseCustomInput(raw).ok, true, raw.slice(0, 80));
  }
});

test('growth input is deterministic and valid', () => {
  const a = problem.growth.input(4000, 5);
  assert.deepEqual(a, problem.growth.input(4000, 5));
  assert.equal(a[0].length, 4001);
  assert.equal(problem.parseCustomInput(`${JSON.stringify(a[0])}\n${JSON.stringify(a[1])}`).ok, true);
});

test('custom input parser rejects invalid sessions', () => {
  const ok = (ops, args) => problem.parseCustomInput(`${JSON.stringify(ops)}\n${JSON.stringify(args)}`).ok;
  assert.equal(ok(['WordDictionary', 'addWord', 'search', 'search'], [[], ['ab'], ['a.'], ['..']]), true);
  assert.equal(ok(['WordDictionary', 'search'], [[], ['a'.repeat(25)]]), true);
  assert.equal(ok(['WordDictionary', 'addWord'], [[], ['']]), false);
  assert.equal(ok(['WordDictionary', 'addWord'], [[], ['a.']]), false);
  assert.equal(ok(['WordDictionary', 'addWord'], [[], ['Abc']]), false);
  assert.equal(ok(['WordDictionary', 'addWord'], [[], ['a'.repeat(26)]]), false);
  assert.equal(ok(['WordDictionary', 'search'], [[], ['...']]), false);
  assert.equal(ok(['WordDictionary', 'search'], [[], ['a*']]), false);
  assert.equal(ok(['WordDictionary', 'search'], [[], []]), false);
  assert.equal(ok(['WordDictionary', 'insert'], [[], ['a']]), false);
  assert.equal(ok(['WordDictionary', ...Array(100001).fill('search')], [[], ...Array(100001).fill(['a'])]), false);
  assert.equal(ok(['Trie'], [[]]), false);
  assert.equal(problem.parseCustomInput('["WordDictionary"]').ok, false);
});
