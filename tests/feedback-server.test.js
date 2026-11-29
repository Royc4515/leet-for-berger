// The feedback Edge Function (deploy/supabase/functions/feedback/core.js): it validates and cleans
// a message, drops honeypot hits silently, caps each sender and everyone per hour, and names a
// signed-in sender by account. Storage and auth are in-memory fakes; the clock is fixed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHandler, cleanFeedback, cleanText, KINDS, MESSAGE_MIN, MESSAGE_MAX, CONTACT_MAX, SENDER_PER_HOUR, GLOBAL_PER_HOUR } from '../deploy/supabase/functions/feedback/core.js';

const NOW = Date.parse('2026-11-29T10:00:00Z');

function fakeServer({ now = NOW, seed = [] } = {}) {
  const clock = { t: now };
  const rows = [...seed];
  const users = { 'tok-ana': { id: 'u-ana' } };
  const handle = createHandler({
    now: () => clock.t,
    getUser: async (jwt) => users[jwt] ?? null,
    senderOf: async (req) => `hash-of-${req.headers.get('x-forwarded-for') ?? 'none'}`,
    db: {
      countSince: async (sender, since) => rows.filter((r) => r.sender === sender && r.created_at >= since).length,
      countAllSince: async (since) => rows.filter((r) => r.created_at >= since).length,
      insert: async (row) => void rows.push(row),
    },
  });
  const send = (body, { token, ip = '203.0.113.7', method = 'POST', path = '/feedback/send' } = {}) =>
    handle(
      new Request(`https://x.supabase.co/functions/v1${path}`, {
        method,
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': ip, ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: method === 'GET' ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
      }),
    ).then(async (res) => ({ status: res.status, data: await res.json() }));
  return { rows, clock, send };
}

test('a visitor sends feedback: stored with a hashed sender, never the IP address', async () => {
  const s = fakeServer();
  const res = await s.send({ kind: 'bug', message: '  The map freezes on zoom  ', contact: 'me@example.com', route: '#/map', lang: 'he' });
  assert.deepEqual(res, { status: 200, data: { ok: true } });
  assert.equal(s.rows.length, 1);
  const row = s.rows[0];
  assert.equal(row.kind, 'bug');
  assert.equal(row.message, 'The map freezes on zoom');
  assert.equal(row.contact, 'me@example.com');
  assert.equal(row.route, '#/map');
  assert.equal(row.lang, 'he');
  assert.equal(row.user_id, null);
  assert.equal(row.sender, 'ip:hash-of-203.0.113.7');
  assert.deepEqual(Object.keys(row).sort(), ['contact', 'created_at', 'kind', 'lang', 'message', 'route', 'sender', 'user_id'], 'no address field');
  assert.equal(row.created_at, new Date(NOW).toISOString());
});

test('a signed-in user is named by account, so a new network does not lift the cap', async () => {
  const s = fakeServer();
  for (let i = 0; i < SENDER_PER_HOUR; i++) assert.equal((await s.send({ kind: 'idea', message: `idea ${i}` }, { token: 'tok-ana', ip: `198.51.100.${i}` })).status, 200);
  assert.equal(s.rows[0].user_id, 'u-ana');
  assert.equal(s.rows[0].sender, 'user:u-ana');
  assert.equal((await s.send({ kind: 'idea', message: 'one more' }, { token: 'tok-ana', ip: '192.0.2.1' })).status, 429);
});

test('a bad or expired session falls back to the visitor cap instead of failing', async () => {
  const s = fakeServer();
  const res = await s.send({ kind: 'idea', message: 'hello there' }, { token: 'tok-expired' });
  assert.equal(res.status, 200);
  assert.equal(s.rows[0].user_id, null);
  assert.match(s.rows[0].sender, /^ip:/);
});

test('each sender is capped per hour, and the cap lifts after the hour', async () => {
  const s = fakeServer();
  for (let i = 0; i < SENDER_PER_HOUR; i++) assert.equal((await s.send({ kind: 'other', message: `note ${i}` })).status, 200);
  const blocked = await s.send({ kind: 'other', message: 'too many' });
  assert.equal(blocked.status, 429);
  assert.match(blocked.data.error, /hour/);
  assert.equal((await s.send({ kind: 'other', message: 'another person' }, { ip: '203.0.113.8' })).status, 200, 'other senders are not affected');
  s.clock.t += 60 * 60 * 1000 + 1;
  assert.equal((await s.send({ kind: 'other', message: 'later' })).status, 200);
});

test('the global cap bounds what a flood from many addresses can store', async () => {
  const since = new Date(NOW - 30 * 60 * 1000).toISOString();
  const seed = Array.from({ length: GLOBAL_PER_HOUR }, (_, i) => ({ sender: `ip:h${i}`, created_at: since }));
  const s = fakeServer({ seed });
  const res = await s.send({ kind: 'bug', message: 'fresh sender' }, { ip: '192.0.2.99' });
  assert.equal(res.status, 429);
  assert.equal(s.rows.length, GLOBAL_PER_HOUR);
});

test('the honeypot is answered as a success and stores nothing', async () => {
  const s = fakeServer();
  const res = await s.send({ kind: 'idea', message: 'buy cheap things', website: 'http://spam.example' });
  assert.deepEqual(res, { status: 200, data: { ok: true } });
  assert.equal(s.rows.length, 0);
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
