// The feedback Edge Function (deploy/supabase/functions/feedback/core.js): it needs a session,
// validates and cleans a message, and caps each user and everyone per hour. Storage and auth are
// in-memory fakes; the clock is fixed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHandler, cleanFeedback, cleanText, KINDS, MESSAGE_MIN, MESSAGE_MAX, CONTACT_MAX, USER_PER_HOUR, GLOBAL_PER_HOUR } from '../deploy/supabase/functions/feedback/core.js';

const NOW = Date.parse('2026-11-29T10:00:00Z');

function fakeServer({ now = NOW, seed = [] } = {}) {
  const clock = { t: now };
  const rows = [...seed];
  const users = { 'tok-ana': { id: 'u-ana' }, 'tok-ben': { id: 'u-ben' } };
  const handle = createHandler({
    now: () => clock.t,
    getUser: async (jwt) => users[jwt] ?? null,
    db: {
      countSince: async (userId, since) => rows.filter((r) => r.user_id === userId && r.created_at >= since).length,
      countAllSince: async (since) => rows.filter((r) => r.created_at >= since).length,
      insert: async (row) => void rows.push(row),
    },
  });
  const send = (body, { token = 'tok-ana', method = 'POST', path = '/feedback/send' } = {}) =>
    handle(
      new Request(`https://x.supabase.co/functions/v1${path}`, {
        method,
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: method === 'GET' ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
      }),
    ).then(async (res) => ({ status: res.status, data: await res.json() }));
  return { rows, clock, send };
}

test('a signed-in user sends feedback: stored with their account and the page context', async () => {
  const s = fakeServer();
  const res = await s.send({ kind: 'bug', message: '  The map freezes on zoom  ', contact: 'me@example.com', route: '#/map', lang: 'he' });
  assert.deepEqual(res, { status: 200, data: { ok: true } });
  assert.deepEqual(s.rows, [{ kind: 'bug', message: 'The map freezes on zoom', contact: 'me@example.com', route: '#/map', lang: 'he', user_id: 'u-ana', created_at: new Date(NOW).toISOString() }]);
});

test('without a valid session nothing is stored: 401, before the body is even read', async () => {
  const s = fakeServer();
  for (const token of [null, 'tok-expired']) {
    const res = await s.send({ kind: 'idea', message: 'hello there' }, { token });
    assert.equal(res.status, 401);
    assert.match(res.data.error, /Sign in/);
  }
  assert.equal((await s.send('{not json', { token: null })).status, 401, 'the session is checked first');
  assert.equal(s.rows.length, 0);
});

test('each user is capped per hour, and the cap lifts after the hour', async () => {
  const s = fakeServer();
  for (let i = 0; i < USER_PER_HOUR; i++) assert.equal((await s.send({ kind: 'other', message: `note ${i}` })).status, 200);
  const blocked = await s.send({ kind: 'other', message: 'too many' });
  assert.equal(blocked.status, 429);
  assert.match(blocked.data.error, /hour/);
  assert.equal((await s.send({ kind: 'other', message: 'another person' }, { token: 'tok-ben' })).status, 200, 'other users are not affected');
  s.clock.t += 60 * 60 * 1000 + 1;
  assert.equal((await s.send({ kind: 'other', message: 'later' })).status, 200);
});

test('the global cap bounds what many accounts together can store', async () => {
  const since = new Date(NOW - 30 * 60 * 1000).toISOString();
  const seed = Array.from({ length: GLOBAL_PER_HOUR }, (_, i) => ({ user_id: `u${i}`, created_at: since }));
  const s = fakeServer({ seed });
  const res = await s.send({ kind: 'bug', message: 'fresh user' }, { token: 'tok-ben' });
  assert.equal(res.status, 429);
  assert.equal(s.rows.length, GLOBAL_PER_HOUR);
});

test('short, long and malformed messages are refused with a message the form can show', async () => {
  const s = fakeServer();
  assert.equal((await s.send({ kind: 'bug', message: ' a ' })).status, 400);
  assert.equal((await s.send({ kind: 'bug', message: 'x'.repeat(MESSAGE_MAX + 1) })).status, 400);
  assert.equal((await s.send({ kind: 'bug', message: 'fine', contact: 'c'.repeat(CONTACT_MAX + 1) })).status, 400);
  assert.equal((await s.send('{not json')).status, 400);
  assert.equal((await s.send({})).status, 400);
  assert.equal(s.rows.length, 0);
  assert.equal((await s.send({ kind: 'bug', message: 'x'.repeat(MESSAGE_MAX) })).status, 200, 'the limit itself is allowed');
});

test('only POST /send exists', async () => {
  const s = fakeServer();
  assert.equal((await s.send(null, { method: 'GET' })).status, 405);
  assert.equal((await s.send({ message: 'hi there' }, { path: '/feedback/list' })).status, 404);
});

test('cleanFeedback: unknown kinds become other, a non-route is dropped, the language is en or he', () => {
  assert.equal(cleanFeedback({ kind: 'rant', message: 'hello' }).kind, 'other');
  for (const k of KINDS) assert.equal(cleanFeedback({ kind: k, message: 'hello' }).kind, k);
  assert.equal(cleanFeedback({ message: 'hello', route: 'https://evil.example' }).route, null);
  assert.equal(cleanFeedback({ message: 'hello', route: '#/a b' }).route, null);
  assert.equal(cleanFeedback({ message: 'hello', route: '#/problem/two-sum' }).route, '#/problem/two-sum');
  assert.equal(cleanFeedback({ message: 'hello', lang: 'fr' }).lang, 'en');
  assert.equal(cleanFeedback({ message: 'hello', contact: '   ' }).contact, null);
  assert.throws(() => cleanFeedback(null), /few words/);
  assert.equal(MESSAGE_MIN, 3);
});

test('cleanText keeps a pasted stack trace readable and strips what could reorder text', () => {
  const trace = 'TypeError: x is undefined\n\tat solve (main.js:3)\r\n\tat run';
  assert.equal(cleanText(trace, { multiline: true }), 'TypeError: x is undefined\n\tat solve (main.js:3)\n\tat run');
  assert.equal(cleanText('a‮b\u0007c', { multiline: true }), 'abc');
  assert.equal(cleanText('one\n\n\n\n\n\ntwo', { multiline: true }), 'one\n\n\ntwo');
  assert.equal(cleanText('me@\nexample.com‏'), 'me@ example.com');
  assert.equal(cleanText(42), '');
});
