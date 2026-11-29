/**
 * User feedback, server side: runs in a Supabase Edge Function (Deno), and in Node for the unit
 * tests (tests/feedback-server.test.js). Storage, auth, the clock and the sender hash are injected.
 *
 * Anyone may send feedback, signed in or not (owner's decision, 2026-11-29: a sign-in wall keeps
 * most people from writing). Nobody reads it through the site: the table has row level security
 * and no policy, so only the service role (this function, and the owner's weekly read) sees it.
 *
 * Abuse guard without a captcha: a hidden honeypot field, a per-sender hourly cap (a signed-in
 * user by account, a visitor by a keyed hash of their IP address, never the address itself) and a
 * global hourly cap, so a flood costs at most GLOBAL_PER_HOUR rows an hour.
 *
 * Routes:
 *   POST /send { kind, message, contact?, route?, lang?, website? }   stores one message
 */

/** The kinds a message can be filed under. Mirrors FEEDBACK_KINDS in src/js/data/feedback.js. */
export const KINDS = ['bug', 'idea', 'content', 'other'];
/** Message length in characters. Mirrors src/js/data/feedback.js and the table's check. */
export const MESSAGE_MIN = 3;
export const MESSAGE_MAX = 2000;
/** Optional reply address (or any contact note), in characters. */
export const CONTACT_MAX = 200;
/** The hash route the message was written on, e.g. "#/problem/two-sum". */
export const ROUTE_MAX = 200;
/** Messages one sender may send in an hour. */
export const SENDER_PER_HOUR = 5;
/** Messages everyone together may send in an hour: the ceiling on what a flood can store. */
export const GLOBAL_PER_HOUR = 200;

const HOUR_MS = 60 * 60 * 1000;

/**
 * Cleans free text: control and bidi-override characters removed (newlines and tabs kept in the
 * message, so a pasted stack trace stays readable), Unicode normalised, ends trimmed.
 * @param {unknown} raw
 * @param {{ multiline?: boolean }} [opts]
 * @returns {string}
 */
export function cleanText(raw, { multiline = false } = {}) {
  if (typeof raw !== 'string') return '';
  const text = raw.normalize('NFC').replace(/\r\n?/g, '\n');
  const stripped = multiline
    ? text.replace(/[\p{Cf}]|[^\P{Cc}\n\t]/gu, '').replace(/\n{4,}/g, '\n\n\n')
    : text.replace(/[\p{Cc}\p{Cf}]/gu, ' ').replace(/\s+/gu, ' ');
  return stripped.trim();
}

/**
 * Validates and normalises one submission. Throws a message the client can show.
 * @param {unknown} body the parsed JSON body
 * @returns {{ kind: string, message: string, contact: string|null, route: string|null, lang: 'en'|'he' }}
 */
export function cleanFeedback(body) {
  const b = body && typeof body === 'object' ? /** @type {Record<string, unknown>} */ (body) : {};
  const kind = KINDS.includes(/** @type {string} */ (b.kind)) ? /** @type {string} */ (b.kind) : 'other';
  const message = cleanText(b.message, { multiline: true });
  const length = [...message].length;
  if (length < MESSAGE_MIN) throw new Error('Write a few words first');
  if (length > MESSAGE_MAX) throw new Error(`Keep it under ${MESSAGE_MAX} characters`);
  const contact = cleanText(b.contact);
  if ([...contact].length > CONTACT_MAX) throw new Error(`Contact is limited to ${CONTACT_MAX} characters`);
  // The route is context, not content: anything that is not a site hash route is dropped, not refused.
  const route = cleanText(b.route);
  const routeOk = route.startsWith('#/') && route.length <= ROUTE_MAX && !/\s/.test(route);
  return { kind, message, contact: contact || null, route: routeOk ? route : null, lang: b.lang === 'he' ? 'he' : 'en' };
}

/**
 * @typedef {{
 *   now?: () => number,
 *   getUser: (jwt: string) => Promise<{ id: string } | null>,
 *   senderOf: (req: Request) => Promise<string>,
 *   db: {
 *     countSince: (sender: string, sinceIso: string) => Promise<number>,
 *     countAllSince: (sinceIso: string) => Promise<number>,
 *     insert: (row: Record<string, unknown>) => Promise<void>,
 *   },
 * }} Deps
 */

/**
 * The request handler. `senderOf` names a visitor without storing who they are (index.ts: an
 * HMAC of the IP address); a signed-in user is named by account instead, so changing networks
 * does not lift their cap.
 * @param {Deps} deps
 * @returns {(req: Request) => Promise<Response>}
 */
export function createHandler({ now = () => Date.now(), getUser, senderOf, db }) {
  const json = (status, data) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });

  return async function handle(req) {
    const path = new URL(req.url).pathname.replace(/^.*\/feedback/, '') || '/';
    if (path !== '/send') return json(404, { error: 'Not found' });
    if (req.method !== 'POST') return json(405, { error: 'Use POST' });

    let body;
    try {
      body = await req.json();
    } catch {
      return json(400, { error: 'Invalid JSON' });
    }
    // The honeypot: a field people never see. A bot that fills it is told it worked, and nothing is stored.
    if (typeof body?.website === 'string' && body.website.trim()) return json(200, { ok: true });

    let clean;
    try {
      clean = cleanFeedback(body);
    } catch (e) {
      return json(400, { error: e.message });
    }

    const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
    const user = jwt ? await getUser(jwt).catch(() => null) : null;
    const sender = user ? `user:${user.id}` : `ip:${await senderOf(req)}`;
    const since = new Date(now() - HOUR_MS).toISOString();
    if ((await db.countSince(sender, since)) >= SENDER_PER_HOUR) return json(429, { error: 'Too many messages. Try again in an hour.' });
    if ((await db.countAllSince(since)) >= GLOBAL_PER_HOUR) return json(429, { error: 'Feedback is busy right now. Try again later.' });

    await db.insert({ ...clean, user_id: user?.id ?? null, sender, created_at: new Date(now()).toISOString() });
    return json(200, { ok: true });
  };
}
