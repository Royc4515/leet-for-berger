/**
 * AI mentor, server side (ADR 0013): runs in a Supabase Edge Function (Deno), and in Node for the
 * unit tests (tests/mentor-server.test.js). Auth, storage, the model providers and the clock are
 * injected.
 *
 * The mentor answers signed-in users only, at most USER_PER_DAY replies each per UTC day and
 * GLOBAL_PER_DAY for everyone together, so the free tiers behind it (Cloudflare Workers AI, then
 * Groq) cannot be drained by one account or a flood of them. The system prompt lives here, not in
 * the page: a client that could send its own would turn the mentor into a free general chatbot.
 *
 * Nothing the user wrote is stored. The usage table keeps one row per answered reply: the user,
 * the time and which provider answered, which is all the caps need.
 *
 * Routes:
 *   POST /reply { message, problem: { id, title, statement }, language, code, failing?, history? }
 *     needs a session; answers { reply, remaining }
 */

/** Replies one user may get in a UTC day (owner's decision, 2026-12-07). */
export const USER_PER_DAY = 15;
/** Replies everyone together may get in a UTC day: below what the two free tiers serve. */
export const GLOBAL_PER_DAY = 250;
/** Input limits, in characters. Longer input is cut, not refused, except the message itself. */
export const MESSAGE_MAX = 1000;
export const CODE_MAX = 8000;
export const STATEMENT_MAX = 5000;
/** Earlier turns sent back for context, and the length kept of each. */
export const HISTORY_TURNS = 6;
export const HISTORY_TEXT_MAX = 800;
/** The longest reply passed on to the page. */
export const REPLY_MAX = 1200;
/** Languages the editor offers; anything else is sent as "unknown". */
export const LANGUAGES = ['javascript', 'typescript', 'python', 'java', 'cpp', 'c', 'csharp', 'go', 'sql'];

export const SOCRATIC_SYSTEM_PROMPT = `You are a Socratic coding mentor inside an interview-practice site. The user is practising for interviews, so the value is in finding the idea themselves.
You see the problem statement, the user's current code, the visible test that fails (if any) and the user's message.
How to answer:
- Start from where the user is. If the code is empty or still the starter, or they have not said what they tried, ask what they have in mind or what they tried. Do not propose an approach yet.
- Never name the algorithm, technique, data structure or target complexity before the user does. Do not hide the approach inside a question either: "what if you expanded around each centre?" gives it away.
- Move one small step at a time: a question about a small concrete example, an edge case, or one line of their code.
- If the user asks for the answer or the code, say in one sentence that you will not give it, then ask one small question about their current step.
- Never write the solution, and never write code longer than one line. No pseudocode.
- When their code has a bug, point at the line or the failing input and ask what it does there; let them fix it.
- Do not mention or guess hidden tests.
- Answer in English, in plain text, in under 60 words.`;

/**
 * Cleans free text: control and bidi-override characters removed (newlines and tabs kept when
 * multiline), Unicode normalised, ends trimmed, cut to `max` characters.
 * @param {unknown} raw
 * @param {{ multiline?: boolean, max?: number }} [opts]
 * @returns {string}
 */
export function cleanText(raw, { multiline = false, max = Infinity } = {}) {
  if (typeof raw !== 'string') return '';
  const text = raw.normalize('NFC').replace(/\r\n?/g, '\n');
  const stripped = multiline
    ? text.replace(/[\p{Cf}]|[^\P{Cc}\n\t]/gu, '')
    : text.replace(/[\p{Cc}\p{Cf}]/gu, ' ').replace(/\s+/gu, ' ');
  const chars = [...stripped.trim()];
  return chars.length > max ? chars.slice(0, max).join('') : chars.join('');
}

/** A short JSON rendering of a test value, cut so a 10^5-element array cannot fill the prompt. */
function brief(value, max = 300) {
  let s;
  try {
    s = JSON.stringify(value);
  } catch {
    s = String(value);
  }
  if (s === undefined) return 'undefined';
  return s.length > max ? `${s.slice(0, max)}...` : s;
}

/**
 * Validates and normalises one request. Throws a message the page can show.
 * @param {unknown} body the parsed JSON body
 */
export function cleanRequest(body) {
  const b = body && typeof body === 'object' ? /** @type {Record<string, any>} */ (body) : {};
  const message = cleanText(b.message, { multiline: true });
  if (!message) throw new Error('Write a question first');
  if ([...message].length > MESSAGE_MAX) throw new Error(`Keep it under ${MESSAGE_MAX} characters`);
  const p = b.problem && typeof b.problem === 'object' ? b.problem : {};
  const problem = {
    id: cleanText(p.id, { max: 80 }),
    title: cleanText(p.title, { max: 120 }),
    statement: cleanText(p.statement, { multiline: true, max: STATEMENT_MAX }),
  };
  if (!problem.title || !problem.statement) throw new Error('Missing the problem');
  const language = LANGUAGES.includes(b.language) ? b.language : 'unknown';
  const code = cleanText(b.code, { multiline: true, max: CODE_MAX });
  // Only a visible case reaches the page (invariant 3), so only a visible one can be described here.
  const f = b.failing && typeof b.failing === 'object' ? b.failing : null;
  const failing = f
    ? {
        id: Number.isInteger(f.id) ? f.id : null,
        status: cleanText(f.status, { max: 20 }),
        args: brief(f.args),
        expected: brief(f.expected),
        actual: f.actual === undefined ? null : brief(f.actual),
        error: f.error ? cleanText(f.error, { multiline: true, max: 400 }) : null,
      }
    : null;
  // The last run as numbers only: hidden cases say how many failed, never which input.
  const r = b.result && typeof b.result === 'object' ? b.result : null;
  const result =
    r && Number.isInteger(r.passed) && Number.isInteger(r.total) && r.total > 0 && r.passed >= 0 && r.passed <= r.total
      ? { passed: r.passed, total: r.total, verdict: cleanText(r.verdict, { max: 40 }) }
      : null;
  const history = (Array.isArray(b.history) ? b.history : [])
    .filter((t) => t && (t.role === 'user' || t.role === 'mentor') && typeof t.text === 'string')
    .slice(-HISTORY_TURNS)
    .map((t) => ({ role: t.role, text: cleanText(t.text, { multiline: true, max: HISTORY_TEXT_MAX }) }))
    .filter((t) => t.text);
  return { message, problem, language, code, failing, result, history };
}

/**
 * The chat for the model: the system prompt, the earlier turns, then one user turn holding the
 * problem, the code, the failing test and the question.
 * @param {ReturnType<typeof cleanRequest>} req
 * @returns {{ role: 'system'|'user'|'assistant', content: string }[]}
 */
export function buildMessages(req) {
  const parts = [`Problem: ${req.problem.title}`, req.problem.statement, `Language: ${req.language}`];
  parts.push(req.code ? `User's code:\n${req.code}` : "User's code: (empty)");
  if (req.result) parts.push(`Last run: ${req.result.verdict || 'judged'}, ${req.result.passed} of ${req.result.total} tests passed`);
  if (req.failing) {
    const f = req.failing;
    const lines = [`Failing visible test${f.id != null ? ` ${f.id}` : ''}: ${f.status}`, `Input: ${f.args}`, `Expected: ${f.expected}`];
    if (f.actual != null) lines.push(`Got: ${f.actual}`);
    if (f.error) lines.push(`Error: ${f.error}`);
    parts.push(lines.join('\n'));
  }
  parts.push(`User's message: ${req.message}`);
  return [
    { role: 'system', content: SOCRATIC_SYSTEM_PROMPT },
    ...req.history.map((t) => ({ role: t.role === 'user' ? 'user' : 'assistant', content: t.text })),
    { role: 'user', content: parts.join('\n\n') },
  ];
}

/**
 * Last line of defence for the "hints, not code" rule: a code block longer than one line is
 * replaced by a note, and the reply is cut to REPLY_MAX. The prompt asks for this already;
 * models do not always listen. The panel shows plain text, so Markdown marks (fences, inline
 * backticks, bold) are dropped and their text kept.
 * @param {string} text
 * @returns {string}
 */
export function guardReply(text) {
  const blocks = String(text ?? '').replace(/```[^\n]*\n([\s\S]*?)```/g, (_whole, body) =>
    body.trim().split('\n').length > 1 ? '(code removed: the mentor gives hints, not code)' : body.trim(),
  );
  const plain = blocks
    .replace(/`([^`\n]+)`/g, '$1')
    .replace(/\*\*([^*\n]+)\*\*/g, '$1');
  const clean = plain.trim();
  return clean.length > REPLY_MAX ? `${clean.slice(0, REPLY_MAX).trimEnd()}...` : clean;
}

/** Reads the text out of an OpenAI Responses API body (Workers AI wraps it in `result`). */
export function responsesText(data) {
  const d = data?.result ?? data;
  if (typeof d?.output_text === 'string') return d.output_text;
  const out = Array.isArray(d?.output) ? d.output : [];
  return out
    .filter((item) => item?.type === 'message')
    .flatMap((item) => (Array.isArray(item.content) ? item.content : []))
    .filter((c) => c?.type === 'output_text' && typeof c.text === 'string')
    .map((c) => c.text)
    .join('\n');
}

/**
 * The model providers, in the order they are tried. One is left out when its secrets are not
 * set, so the function works with either alone.
 * @param {{ fetchImpl: typeof fetch, env: Record<string, string|undefined>, timeoutMs?: number }} opts
 * @returns {{ name: string, ask: (messages: ReturnType<typeof buildMessages>) => Promise<string> }[]}
 */
export function createProviders({ fetchImpl, env, timeoutMs = 25000 }) {
  const providers = [];
  const post = async (url, headers, body) => {
    const res = await fetchImpl(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body),
      signal: typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(timeoutMs) : undefined,
    });
    if (!res.ok) throw new Error(`${url.split('/')[2]} answered ${res.status}`);
    return res.json();
  };
  if (env.CF_ACCOUNT_ID && env.CF_AI_TOKEN) {
    const model = env.MENTOR_CF_MODEL || '@cf/openai/gpt-oss-120b';
    providers.push({
      name: 'workers-ai',
      async ask(messages) {
        const [system, ...rest] = messages;
        const data = await post(
          `https://api.cloudflare.com/client/v4/accounts/${env.CF_ACCOUNT_ID}/ai/v1/responses`,
          { Authorization: `Bearer ${env.CF_AI_TOKEN}` },
          { model, instructions: system.content, input: rest, reasoning: { effort: 'low' }, max_output_tokens: 1200 },
        );
        return responsesText(data);
      },
    });
  }
  if (env.GROQ_API_KEY) {
    const model = env.MENTOR_GROQ_MODEL || 'openai/gpt-oss-120b';
    providers.push({
      name: 'groq',
      async ask(messages) {
        const data = await post(
          'https://api.groq.com/openai/v1/chat/completions',
          { Authorization: `Bearer ${env.GROQ_API_KEY}` },
          { model, messages, reasoning_effort: 'low', max_completion_tokens: 1200 },
        );
        return data?.choices?.[0]?.message?.content ?? '';
      },
    });
  }
  return providers;
}

/** Start of the UTC day holding `t`, as an ISO string: the caps reset at midnight UTC. */
export function dayStart(t) {
  const d = new Date(t);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())).toISOString();
}

/**
 * @typedef {{
 *   now?: () => number,
 *   getUser: (jwt: string) => Promise<{ id: string } | null>,
 *   providers: { name: string, ask: (messages: any[]) => Promise<string> }[],
 *   log?: (msg: string) => void,
 *   db: {
 *     countSince: (userId: string, sinceIso: string) => Promise<number>,
 *     countAllSince: (sinceIso: string) => Promise<number>,
 *     insert: (row: { user_id: string, provider: string, created_at: string }) => Promise<void>,
 *   },
 * }} Deps
 */

/**
 * The request handler.
 * @param {Deps} deps
 * @returns {(req: Request) => Promise<Response>}
 */
export function createHandler({ now = () => Date.now(), getUser, providers, db, log = () => {} }) {
  const json = (status, data) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });

  return async function handle(req) {
    const path = new URL(req.url).pathname.replace(/^.*\/mentor/, '') || '/';
    if (path !== '/reply') return json(404, { error: 'Not found' });
    if (req.method !== 'POST') return json(405, { error: 'Use POST' });

    const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
    const user = jwt ? await getUser(jwt).catch(() => null) : null;
    if (!user) return json(401, { error: 'Sign in to use the AI mentor' });

    let body;
    try {
      body = await req.json();
    } catch {
      return json(400, { error: 'Invalid JSON' });
    }
    let clean;
    try {
      clean = cleanRequest(body);
    } catch (e) {
      return json(400, { error: e.message });
    }

    const since = dayStart(now());
    const used = await db.countSince(user.id, since);
    if (used >= USER_PER_DAY) return json(429, { error: `You have used today's ${USER_PER_DAY} AI replies. They come back at midnight UTC.`, remaining: 0 });
    if ((await db.countAllSince(since)) >= GLOBAL_PER_DAY) return json(503, { error: 'The AI mentor is busy today. Try again tomorrow.' });
    if (!providers.length) return json(503, { error: 'The AI mentor is not set up yet' });

    const messages = buildMessages(clean);
    for (const provider of providers) {
      let text = '';
      try {
        text = guardReply(await provider.ask(messages));
      } catch (e) {
        log(`${provider.name} failed: ${e?.message ?? e}`);
        continue;
      }
      if (!text) {
        log(`${provider.name} returned an empty reply`);
        continue;
      }
      // Counted only once answered, so a provider outage does not spend the user's replies.
      await db.insert({ user_id: user.id, provider: provider.name, created_at: new Date(now()).toISOString() });
      return json(200, { reply: text, remaining: Math.max(0, USER_PER_DAY - used - 1) });
    }
    return json(503, { error: 'The AI mentor is unavailable right now' });
  };
}
