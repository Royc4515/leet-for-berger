// When a number counts up (src/js/data/count-once.js, docs/archive/SITEWIDE_LOOK_PLAN.md D4): once per page
// per browser session from 0, and afterwards only when the number rose, from where it was.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { countPlan, parseSeen, COUNT_MS } from '../src/js/data/count-once.js';

test('the first sight of a number this session counts from 0', () => {
  const { from, seen } = countPlan({}, 'problems:solved', 6);
  assert.equal(from, 0);
  assert.deepEqual(seen, { 'problems:solved': 6 });
});

test('a number seen before does not count again unless it rose', () => {
  assert.equal(countPlan({ k: 6 }, 'k', 6).from, null);
  assert.equal(countPlan({ k: 6 }, 'k', 4).from, null);
  assert.equal(countPlan({ k: 6 }, 'k', 8).from, 6);
  assert.deepEqual(countPlan({ k: 6 }, 'k', 4).seen, { k: 4 }, 'a lower number is remembered so the next rise counts from it');
});

test('zero, negatives and non-numbers never count', () => {
  assert.equal(countPlan({}, 'k', 0).from, null);
  for (const bad of [NaN, Infinity, -3, '5', null, undefined]) assert.equal(countPlan({}, 'k', bad).from, null, String(bad));
  assert.deepEqual(countPlan({ a: 1 }, 'k', NaN).seen, { a: 1 }, 'a bad value leaves the memory as it was');
});

test('the input memory is never changed in place', () => {
  const seen = Object.freeze({ a: 1 });
  assert.doesNotThrow(() => countPlan(seen, 'b', 2));
});

test('parseSeen reads only finite numbers and survives anything malformed', () => {
  assert.deepEqual(parseSeen('{"a":3,"b":"x","c":null,"d":-5}'), { a: 3 }, 'a negative is dropped, as countPlan drops one');
  for (const bad of [null, '', 'nope', '[1,2]', '42', '"s"']) assert.deepEqual(parseSeen(bad), {}, String(bad));
});

test('a count stays inside the 700 ms budget', () => {
  assert.ok(COUNT_MS > 0 && COUNT_MS <= 700);
});
