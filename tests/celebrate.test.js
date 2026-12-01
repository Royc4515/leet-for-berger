// Which completions burst (src/js/data/celebrate.js, docs/archive/SITEWIDE_LOOK_PLAN.md Part 6): new since
// this device last saw the page, never on a page's first sight, once, and again after a reset.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { celebratePlan, parseCelebrated, pickCelebration } from '../src/js/data/celebrate.js';

test('a page seen for the first time records what is complete and celebrates nothing', () => {
  const { fresh, memory } = celebratePlan({}, 'path', ['tier:0', 'topic:arrays']);
  assert.deepEqual(fresh, []);
  assert.deepEqual(memory, { path: ['tier:0', 'topic:arrays'] });
});

test('only what became complete since the last look is fresh, and only once', () => {
  const first = celebratePlan({ path: ['topic:arrays'] }, 'path', ['topic:arrays', 'topic:hashing', 'tier:0']);
  assert.deepEqual(first.fresh, ['topic:hashing', 'tier:0']);
  const again = celebratePlan(first.memory, 'path', ['topic:arrays', 'topic:hashing', 'tier:0']);
  assert.deepEqual(again.fresh, []);
});

test('scopes are separate: a company seen for the first time does not burst for an old completion', () => {
  const mem = { path: ['tier:0'] };
  assert.deepEqual(celebratePlan(mem, 'company:google', ['done']).fresh, []);
  assert.deepEqual(celebratePlan({ ...mem, 'company:google': [] }, 'company:google', ['done']).fresh, ['done']);
  assert.deepEqual(celebratePlan(mem, 'company:google', ['done']).memory.path, ['tier:0'], 'other scopes are kept');
});

test('a completion undone by a reset leaves the memory, so finishing it again bursts again', () => {
  const reset = celebratePlan({ path: ['tier:0'] }, 'path', []);
  assert.deepEqual(reset.memory.path, []);
  assert.deepEqual(celebratePlan(reset.memory, 'path', ['tier:0']).fresh, ['tier:0']);
});

test('the memory passed in is never changed, and duplicates or bad ids are dropped', () => {
  const mem = Object.freeze({ path: Object.freeze(['a']) });
  const { memory } = celebratePlan(mem, 'path', ['a', 'b', 'b', '', null]);
  assert.deepEqual(memory.path, ['a', 'b']);
});

test('a malformed stored memory reads as empty', () => {
  for (const raw of [null, '', 'nope', '[]', '42', 'null']) assert.deepEqual(parseCelebrated(raw), {}, String(raw));
  assert.deepEqual(parseCelebrated(JSON.stringify({ path: ['a', 3, 'b'], bad: 'x' })), { path: ['a', 'b'] });
});

test('one burst per page: a tier wins over a topic, otherwise the first in page order', () => {
  assert.equal(pickCelebration(['topic:a', 'tier:1', 'topic:b']), 'tier:1');
  assert.equal(pickCelebration(['topic:a', 'topic:b']), 'topic:a');
  assert.equal(pickCelebration([]), null);
});
