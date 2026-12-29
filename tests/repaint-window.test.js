import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32 } from '../src/js/engine/rng.js';
import problem, { reference } from '../src/js/problems/repaint-window/problem.js';

// Brute force: every substring, repainted to its most frequent letter.
function brute(s, k) {
  let best = 0;
  for (let i = 0; i < s.length; i++) {
    const cnt = new Map();
    let mx = 0;
    for (let j = i; j < s.length; j++) {
      const c = (cnt.get(s[j]) ?? 0) + 1;
      cnt.set(s[j], c);
      mx = Math.max(mx, c);
      if (j - i + 1 - mx <= k) best = Math.max(best, j - i + 1);
    }
  }
  return best;
}

// The shipped solutions' algorithm, so the stale-maxCount window is checked here too.
function slidingWindow(s, k) {
  const cnt = new Array(26).fill(0);
  let l = 0;
  let mx = 0;
  for (let r = 0; r < s.length; r++) {
    mx = Math.max(mx, ++cnt[s.charCodeAt(r) - 65]);
    if (r - l + 1 - mx > k) cnt[s.charCodeAt(l++) - 65]--;
  }
  return s.length - l;
}

test('reference and the sliding window match brute force on 3000 random inputs', () => {
  const rnd = mulberry32(424);
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  for (let i = 0; i < 3000; i++) {
    const n = 1 + Math.floor(rnd() * 18);
    const letters = 1 + Math.floor(rnd() * 5);
    let s = '';
    for (let j = 0; j < n; j++) s += alphabet[Math.floor(rnd() * letters)];
    const k = Math.floor(rnd() * (n + 1));
    const want = brute(s, k);
    assert.equal(reference(s, k), want, `${s} ${k}`);
    assert.equal(slidingWindow(s, k), want, `${s} ${k}`);
  }
});

test('visible expectations agree; 15 valid cases; at least two max-size cases', () => {
  assert.equal(problem.visibleTests.length, 5);
  assert.equal(problem.hiddenTests.length, 10);
  for (const t of problem.visibleTests) assert.equal(reference(...t.args), t.expected);
  for (const t of [...problem.visibleTests, ...problem.hiddenTests]) {
    const raw = `${JSON.stringify(t.args[0])}\n${t.args[1]}`;
    assert.equal(problem.parseCustomInput(raw).ok, true, raw.slice(0, 40));
    assert.equal(slidingWindow(...t.args), t.expected);
  }
  assert.ok(problem.hiddenTests.filter((t) => t.args[0].length === 200000).length >= 2);
});

test('hidden tests cover k = 0, k >= n, one letter, alternating and an end window', () => {
  const hidden = problem.hiddenTests;
  assert.ok(hidden.some((t) => t.args[1] === 0 && t.args[0].length > 1));
  assert.ok(hidden.some((t) => t.args[1] >= t.args[0].length && t.args[0].length > 1));
  assert.ok(hidden.some((t) => t.args[0].length > 1 && new Set(t.args[0]).size === 1));
  assert.ok(hidden.some((t) => /^(AB)+$/.test(t.args[0])));
  // A window ending at the last index is the unique best for the end-window case.
  const end = hidden[4];
  const [s, k] = end.args;
  assert.equal(reference(s, k), end.expected);
  assert.ok(reference(s.slice(0, -1), k) < end.expected);
});

test('custom input parser', () => {
  assert.equal(problem.parseCustomInput('"ABAB"').ok, false);
  assert.equal(problem.parseCustomInput('ABAB\n2').ok, false);
  assert.equal(problem.parseCustomInput('"abab"\n2').ok, false);
  assert.equal(problem.parseCustomInput('""\n0').ok, false);
  assert.equal(problem.parseCustomInput('"ABAB"\n-1').ok, false);
  assert.equal(problem.parseCustomInput('"ABAB"\n5').ok, false);
  assert.equal(problem.parseCustomInput('"ABAB"\n1.5').ok, false);
  assert.equal(problem.parseCustomInput(`${JSON.stringify('A'.repeat(200001))}\n0`).ok, false);
  assert.deepEqual(problem.parseCustomInput('"ABAB"\n2').args, ['ABAB', 2]);
  assert.deepEqual(problem.parseCustomInput(' "A" \n 1 ').args, ['A', 1]);
  assert.equal(problem.solveReference(['AABABBA', 1]), 4);
});
