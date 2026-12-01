// ops-stats: what Roy's central dashboard (ops-hub, a private repo) reads about this site once a
// day and for the weekly email. Pure logic, unit-tested in Node (tests/ops-stats.test.js); index.ts
// wires it to Deno and the ops_stats() SQL function (deploy/supabase/migrations/20261201_ops_stats.sql).
//
// Contract: GET ?from=YYYY-MM-DD&to=YYYY-MM-DD with "Authorization: Bearer <OPS_STATS_TOKEN>"
// -> 200 ops-stats v1 JSON | 400 bad range | 401 wrong token | 405 | 503 token not configured.
// The answer holds users' emails, so the token is the only door: no CORS, no browser callers.

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const MAX_DAYS = 400;

/**
 * Parses and checks the range. Returns null when it is not two real days, in order, at most
 * MAX_DAYS apart.
 * @param {URLSearchParams} params
 * @returns {{ from: string, to: string } | null}
 */
export function parseRange(params) {
  const from = params.get('from');
  const to = params.get('to');
  if (!from || !to || !DAY.test(from) || !DAY.test(to)) return null;
  const a = Date.parse(`${from}T00:00:00Z`);
  const b = Date.parse(`${to}T00:00:00Z`);
  // Date.parse accepts 2026-02-30 and rolls it over; the round trip catches that
  if (Number.isNaN(a) || Number.isNaN(b)) return null;
  if (new Date(a).toISOString().slice(0, 10) !== from || new Date(b).toISOString().slice(0, 10) !== to) return null;
  if (b < a || (b - a) / 86400000 + 1 > MAX_DAYS) return null;
  return { from, to };
}

/**
 * Constant-time string comparison, so the token cannot be guessed one character at a time.
 * @param {string} a
 * @param {string} b
 */
export function safeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || !a || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

const json = (status, body) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

/**
 * @param {{ token: string | undefined, stats: (from: string, to: string) => Promise<unknown> }} deps
 * @returns {(req: Request) => Promise<Response>}
 */
export function createHandler(deps) {
  return async (req) => {
    if (req.method !== 'GET') return json(405, { error: 'method' });
    // don't touch / an unset token must close the door, never open it ('' === '' would pass)
    if (!deps.token || deps.token.length < 32) return json(503, { error: 'not_configured' });
    const auth = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
    if (!safeEqual(auth, deps.token)) return json(401, { error: 'unauthorized' });
    const range = parseRange(new URL(req.url).searchParams);
    if (!range) return json(400, { error: 'invalid_range' });
    return json(200, await deps.stats(range.from, range.to));
  };
}
