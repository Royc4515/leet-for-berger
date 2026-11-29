// Feedback in the browser: the form's check (src/js/data/feedback.js) agrees with the server and
// the table, and the client (src/js/auth/feedback-client.js) sends what the function expects.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FEEDBACK_KINDS, FEEDBACK_MIN, FEEDBACK_MAX, CONTACT_MAX, checkFeedback, feedbackRoute } from '../src/js/data/feedback.js';
import * as server from '../deploy/supabase/functions/feedback/core.js';
import { createFeedbackClient } from '../src/js/auth/feedback-client.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('the form, the server, the schema and the migration share the kinds and limits', () => {
  assert.deepEqual(FEEDBACK_KINDS.map((k) => k.id), server.KINDS);
  assert.equal(FEEDBACK_MIN, server.MESSAGE_MIN);
  assert.equal(FEEDBACK_MAX, server.MESSAGE_MAX);
  assert.equal(CONTACT_MAX, server.CONTACT_MAX);
  for (const file of ['db/schema.sql', 'deploy/supabase/migrations/20261129_feedback.sql']) {
    const sql = read(file);
    assert.ok(sql.includes(`kind in (${server.KINDS.map((k) => `'${k}'`).join(', ')})`), `${file}: kinds`);
    assert.ok(sql.includes(`char_length(message) between ${FEEDBACK_MIN} and ${FEEDBACK_MAX}`), `${file}: message length`);
    assert.ok(sql.includes(`char_length(contact) <= ${CONTACT_MAX}`), `${file}: contact length`);
    assert.match(sql, /alter table feedback enable row level security/, `${file}: row level security`);
    assert.doesNotMatch(sql, /create policy \w+ on feedback/, `${file}: no client policy`);
  }
});

test('every kind has an English and a Hebrew label', () => {
  for (const k of FEEDBACK_KINDS) {
    assert.ok(k.en && k.he, k.id);
    assert.match(k.he, /[֐-׿]/, `${k.id} Hebrew label`);
  }
});

test('checkFeedback refuses what the server would, in the page language', () => {
  assert.equal(checkFeedback({ message: 'Good site' }).ok, true);
  assert.equal(checkFeedback({ message: '  hi ' }).ok, false);
  assert.equal(checkFeedback({ message: 'x'.repeat(FEEDBACK_MAX + 1) }).ok, false);
  assert.equal(checkFeedback({ message: 'fine', contact: 'c'.repeat(CONTACT_MAX + 1) }).ok, false);
  assert.match(checkFeedback({ message: '' }, 'he').error, /[֐-׿]/);
  for (const message of ['', 'x'.repeat(FEEDBACK_MAX + 1)]) {
    assert.throws(() => server.cleanFeedback({ message }), 'the server refuses it too');
  }
});

test('feedbackRoute keeps the hash route and drops a query string (it can carry a sign-in code)', () => {
  assert.equal(feedbackRoute('#/problem/two-sum'), '#/problem/two-sum');
  assert.equal(feedbackRoute('#/me?code=secret'), '#/me');
  assert.equal(feedbackRoute(''), '#/');
  assert.equal(feedbackRoute('#/' + 'a'.repeat(300)).length, 200);
});

test('the client posts to /feedback/send with the session, and sends nothing without one', async () => {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url, init });
    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  };
  const account = (token) => ({ config: { supabaseUrl: 'https://p.supabase.co', supabaseAnonKey: 'anon', enabled: true }, accessToken: async () => token });
  await createFeedbackClient({ account: account('jwt-1'), fetchImpl }).send({ kind: 'idea', message: 'More SQL' });
  assert.equal(calls[0].url, 'https://p.supabase.co/functions/v1/feedback/send');
  assert.equal(calls[0].init.method, 'POST');
  assert.equal(calls[0].init.headers.Authorization, 'Bearer jwt-1');
  assert.equal(calls[0].init.headers.apikey, 'anon');
  assert.deepEqual(JSON.parse(calls[0].init.body), { kind: 'idea', message: 'More SQL' });
  await assert.rejects(createFeedbackClient({ account: account(null), fetchImpl }).send({ kind: 'bug', message: 'Broken' }), (e) => e.status === 401);
  assert.equal(calls.length, 1, 'a signed-out send never reaches the network');
});

test('the client rejects with the server message and status', async () => {
  const fetchImpl = async () => new Response(JSON.stringify({ error: 'Too many messages. Try again in an hour.' }), { status: 429 });
  const client = createFeedbackClient({ account: { config: { supabaseUrl: 'https://p.supabase.co', supabaseAnonKey: 'a', enabled: true }, accessToken: async () => 'jwt' }, fetchImpl });
  await assert.rejects(client.send({ kind: 'bug', message: 'x y z' }), (e) => e.status === 429 && /hour/.test(e.message));
  assert.equal(createFeedbackClient({ account: { config: { supabaseUrl: '', supabaseAnonKey: '', enabled: false }, accessToken: async () => null } }).available, false);
});

test('the footer resumes feedback under the same key the dialog sets before a sign-in', async () => {
  const footer = read('src/js/ui/footer.js');
  const dialog = read('src/js/ui/feedback.js');
  const key = dialog.match(/RESUME_KEY = '([^']+)'/)?.[1];
  assert.ok(key, 'ui/feedback.js exports RESUME_KEY');
  assert.ok(footer.includes(`FEEDBACK_RESUME_KEY = '${key}'`), 'ui/footer.js uses the same key');
});
