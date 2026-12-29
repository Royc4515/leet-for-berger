import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHandler, parseRange, safeEqual } from '../deploy/supabase/functions/ops-stats/core.js';

const TOKEN = 'a'.repeat(40);
const req = (qs, auth = `Bearer ${TOKEN}`, method = 'GET') =>
  new Request(`https://x.test/ops-stats?${qs}`, { method, headers: auth ? { Authorization: auth } : {} });

test('parseRange accepts real ordered days and rejects the rest', () => {
  assert.deepEqual(parseRange(new URLSearchParams('from=2026-11-01&to=2026-11-07')), { from: '2026-11-01', to: '2026-11-07' });
  assert.equal(parseRange(new URLSearchParams('from=2026-02-30&to=2026-03-01')), null);
  assert.equal(parseRange(new URLSearchParams('from=2026-11-07&to=2026-11-01')), null);
  assert.equal(parseRange(new URLSearchParams('from=2024-01-01&to=2026-01-01')), null);
  assert.equal(parseRange(new URLSearchParams('from=x&to=2026-01-01')), null);
  assert.equal(parseRange(new URLSearchParams('')), null);
});

test('safeEqual', () => {
  assert.equal(safeEqual('abc', 'abc'), true);
  assert.equal(safeEqual('abc', 'abd'), false);
  assert.equal(safeEqual('', ''), false);
  assert.equal(safeEqual('a', undefined), false);
});

test('handler: token, method, range, success', async () => {
  let called = null;
  const h = createHandler({ token: TOKEN, stats: async (f, t) => ((called = [f, t]), { version: 1, kpis: [] }) });
  assert.equal((await h(req('from=2026-11-01&to=2026-11-07', 'Bearer wrong'))).status, 401);
  assert.equal((await h(req('from=2026-11-01&to=2026-11-07', null))).status, 401);
  assert.equal((await h(req('from=2026-11-01&to=2026-11-07', `Bearer ${TOKEN}`, 'POST'))).status, 405);
  assert.equal((await h(req('from=bad&to=2026-11-07'))).status, 400);
  assert.equal(called, null, 'stats must not run before auth and validation pass');
  const ok = await h(req('from=2026-11-01&to=2026-11-07'));
  assert.equal(ok.status, 200);
  assert.deepEqual(await ok.json(), { version: 1, kpis: [] });
  assert.deepEqual(called, ['2026-11-01', '2026-11-07']);
});

test('handler: an unset or short token closes the endpoint', async () => {
  for (const token of [undefined, '', 'short']) {
    const h = createHandler({ token, stats: async () => ({}) });
    assert.equal((await h(req('from=2026-11-01&to=2026-11-07', 'Bearer '))).status, 503);
  }
});

test('ops_stats counts users active inside the range, not by their last activity ever', async () => {
  const { readFile } = await import('node:fs/promises');
  const sql = await readFile(new URL('../deploy/supabase/migrations/20261202_ops_stats_active.sql', import.meta.url), 'utf8');
  // the 20261201 version counted `last_active` rows in the range, which undercounted every past week
  assert.match(sql, /count\(distinct user_id\) from activity, b where at >= b\.s and at < b\.e\) as users_active,/);
  assert.match(sql, /'previousActive', k\.users_active_prev/);
  assert.match(sql, /activeDays/);
  assert.doesNotMatch(sql, /from last_active, b where/);
});

test('ops_stats shows returning users and quiz streaks instead of the all-time totals', async () => {
  const { readFile } = await import('node:fs/promises');
  const sql = await readFile(new URL('../deploy/supabase/migrations/20261203_ops_stats_retention.sql', import.meta.url), 'utf8');
  assert.match(sql, /'key', 'returning'/);
  assert.match(sql, /'key', 'quiz_streak'.*'previous', k\.quiz_streak_prev/);
  // active in both ranges, not either
  assert.match(sql, /intersect/);
  assert.doesNotMatch(sql, /solved_total|subs_total/);
  // still callable by the service role only: it returns emails
  assert.match(sql, /revoke all on function public\.ops_stats\(date, date\) from public, anon, authenticated;/);
});
