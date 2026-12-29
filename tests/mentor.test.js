// The mentor's client side (src/js/mentor/mentor.js, src/js/auth/mentor-client.js): statement
// text, the request body (visible data only), and MentorRouter's choice between the AI mentor and
// the hint ladder, with its fallbacks and one-time notices.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MentorRouter, ScriptedMentor, mentorRequest, statementText, HISTORY_TURNS } from '../src/js/mentor/mentor.js';
import { createMentorClient } from '../src/js/auth/mentor-client.js';

const problem = {
  id: 'pair-sum-target',
  title: 'Pair Sum Target',
  statementHtml: '<p>Given <code>nums</code> &amp; <code>target</code>, return two indices.</p><ul><li>2 &lt;= n &lt;= 10<sup>4</sup></li></ul>',
  hints: ['First hint', 'Second hint'],
};
const lastResult = {
  passed: 3,
  total: 15,
  verdict: 'Wrong Answer',
  cases: [
    { id: 1, visible: true, status: 'pass', args: [[2, 7], 9], expected: [0, 1], actual: [0, 1] },
    { id: 2, visible: true, status: 'fail', args: [[3, 2, 4], 6], expected: [1, 2], actual: [0, 1] },
    { id: 6, visible: false, status: 'fail' },
  ],
};
const ctx = (message, extra = {}) => ({ message, problem, language: 'javascript', code: 'return [0,1]', lastResult, ...extra });

function fakeClient(answers) {
  const sent = [];
  return {
    sent,
    available: true,
    async ask(body) {
      sent.push(body);
      const next = answers.shift();
      if (next instanceof Error) throw next;
      return next;
    },
  };
}
const err = (status) => Object.assign(new Error(`status ${status}`), { status });

test('statementText: tags dropped, entities decoded, list items and powers kept readable', () => {
  assert.equal(statementText(problem.statementHtml), 'Given nums & target, return two indices.\n- 2 <= n <= 10^4');
  assert.equal(statementText(''), '');
  assert.equal(statementText('<p>a&#8226;b &unknown;</p>'), 'a•b &unknown;');
});

test('mentorRequest sends the first failing visible case and the counts, never hidden case data', () => {
  const body = mentorRequest(ctx('why?'), [{ role: 'user', text: 'hi' }]);
  assert.deepEqual(body.failing, { id: 2, status: 'fail', args: [[3, 2, 4], 6], expected: [1, 2], actual: [0, 1], error: null });
  assert.deepEqual(body.result, { passed: 3, total: 15, verdict: 'Wrong Answer' });
  assert.equal(body.problem.statement, statementText(problem.statementHtml));
  assert.ok(!('statementHtml' in body.problem));
  assert.ok(!('system' in body), 'the system prompt is the server\'s');
  assert.equal(body.history.length, 1);
  const none = mentorRequest(ctx('x', { lastResult: null }));
  assert.equal(none.failing, null);
  assert.equal(none.result, null);
  const long = mentorRequest(ctx('x'), Array.from({ length: 20 }, (_, i) => ({ role: 'user', text: String(i) })));
  assert.equal(long.history.length, HISTORY_TURNS);
});

test('signed in: the AI mentor answers, keeps each problem\'s context, and reports what is left', async () => {
  const client = fakeClient([{ reply: 'What does index 0 hold?', remaining: 14 }, { reply: 'And when nums[i] is used twice?', remaining: 13 }, { reply: 'New problem.', remaining: 12 }]);
  const r = new MentorRouter({ client, isSignedIn: () => true });
  assert.equal(r.aiActive, true);
  assert.deepEqual(await r.reply(ctx('why does test 2 fail?')), { text: 'What does index 0 hold?', source: 'ai', remaining: 14 });
  await r.reply(ctx('ok, then?'));
  assert.deepEqual(client.sent[1].history, [
    { role: 'user', text: 'why does test 2 fail?' },
    { role: 'mentor', text: 'What does index 0 hold?' },
  ]);
  await r.reply(ctx('other problem', { problem: { ...problem, id: 'other' } }));
  assert.deepEqual(client.sent[2].history, [], 'another problem starts without that context');
});

test('a signed mentor reply goes back with its signature; an unsigned one goes back without', async () => {
  const client = fakeClient([{ reply: 'What does index 0 hold?', remaining: 14, sig: 'S1' }, { reply: 'Unsigned.', remaining: 13 }, { reply: 'Third.', remaining: 12 }]);
  const r = new MentorRouter({ client, isSignedIn: () => true });
  await r.reply(ctx('why?'));
  await r.reply(ctx('and?'));
  await r.reply(ctx('then?'));
  assert.deepEqual(client.sent[2].history, [
    { role: 'user', text: 'why?' },
    { role: 'mentor', text: 'What does index 0 hold?', sig: 'S1' },
    { role: 'user', text: 'and?' },
    { role: 'mentor', text: 'Unsigned.' },
  ]);
  const ok = createMentorClient({
    account: { config: { supabaseUrl: 'https://p.supabase.co', supabaseAnonKey: 'anon', enabled: true }, accessToken: async () => 'jwt' },
    fetchImpl: async () => new Response(JSON.stringify({ reply: 'Hm?', remaining: 4, sig: 'abc' })),
  });
  assert.deepEqual(await ok.ask({}), { reply: 'Hm?', remaining: 4, sig: 'abc' });
});

test('signed out: the hint ladder answers, with a one-time sign-in notice', async () => {
  const client = fakeClient([]);
  const r = new MentorRouter({ client, isSignedIn: () => false });
  assert.equal(r.aiActive, false);
  const first = await r.reply(ctx('hint please'));
  assert.equal(first.source, 'scripted');
  assert.equal(first.notice, 'sign-in');
  assert.match(first.text, /^Hint 1\//);
  const second = await r.reply(ctx('another'));
  assert.equal(second.notice, undefined);
  assert.match(second.text, /^Hint 2\//);
  assert.equal(client.sent.length, 0);
});

test('a question asked while the session is still loading waits for it, then goes to the AI mentor', async () => {
  let status = 'loading';
  const client = fakeClient([{ reply: 'Which index?', remaining: 9 }]);
  const r = new MentorRouter({ client, isSignedIn: () => status === 'signed-in', ready: async () => (status = 'signed-in') });
  const res = await r.reply(ctx('why?'));
  assert.equal(res.source, 'ai');
  assert.equal(res.notice, undefined);
});

test('without accounts on this site there is no notice at all: just the ladder', async () => {
  const r = new MentorRouter({ client: null, isSignedIn: () => true });
  const res = await r.reply(ctx('hint'));
  assert.deepEqual(Object.keys(res).sort(), ['source', 'text']);
  assert.equal(res.source, 'scripted');
});

test('daily limit: the ladder takes over for the rest of the page, and the AI is not asked again', async () => {
  const client = fakeClient([err(429)]);
  const r = new MentorRouter({ client, isSignedIn: () => true });
  const res = await r.reply(ctx('hint'));
  assert.equal(res.source, 'scripted');
  assert.equal(res.notice, 'limit');
  assert.equal(r.aiActive, false);
  const next = await r.reply(ctx('hint'));
  assert.equal(next.notice, undefined);
  assert.equal(client.sent.length, 1);
});

test('an outage or an expired session falls back to the ladder, notice once; the next message tries the AI again', async () => {
  const client = fakeClient([err(503), err(503), { reply: 'Back.', remaining: 10 }]);
  const r = new MentorRouter({ client, isSignedIn: () => true });
  assert.equal((await r.reply(ctx('a'))).notice, 'unavailable');
  assert.equal((await r.reply(ctx('b'))).notice, undefined);
  assert.equal((await r.reply(ctx('c'))).source, 'ai');
  const expired = new MentorRouter({ client: fakeClient([err(401)]), isSignedIn: () => true });
  assert.equal((await expired.reply(ctx('a'))).notice, 'sign-in');
});

test('ScriptedMentor still refuses answer-seeking messages', async () => {
  const m = new ScriptedMentor();
  assert.match(await m.reply({ message: 'just give me the solution', problem }), /won't hand you the solution/);
});

test('createMentorClient: posts with the session, and turns errors into a status the router reads', async () => {
  const calls = [];
  const account = { config: { supabaseUrl: 'https://p.supabase.co', supabaseAnonKey: 'anon', enabled: true }, accessToken: async () => 'jwt' };
  const ok = createMentorClient({ account, fetchImpl: async (url, init) => (calls.push({ url, init }), new Response(JSON.stringify({ reply: 'Hm?', remaining: 4 }))) });
  assert.equal(ok.available, true);
  assert.deepEqual(await ok.ask({ message: 'x' }), { reply: 'Hm?', remaining: 4 });
  assert.equal(calls[0].url, 'https://p.supabase.co/functions/v1/mentor/reply');
  assert.equal(calls[0].init.headers.Authorization, 'Bearer jwt');
  assert.equal(calls[0].init.headers.apikey, 'anon');

  const limited = createMentorClient({ account, fetchImpl: async () => new Response(JSON.stringify({ error: 'used up', remaining: 0 }), { status: 429 }) });
  await assert.rejects(limited.ask({}), (e) => e.status === 429 && /used up/.test(e.message));
  const garbled = createMentorClient({ account, fetchImpl: async () => new Response('<html>') });
  await assert.rejects(garbled.ask({}), (e) => e.status === 502);
  const signedOut = createMentorClient({ account: { ...account, accessToken: async () => null }, fetchImpl: async () => assert.fail('no request without a session') });
  await assert.rejects(signedOut.ask({}), (e) => e.status === 401);
  assert.equal(createMentorClient({ account: { ...account, config: { ...account.config, enabled: false } } }).available, false);
});
