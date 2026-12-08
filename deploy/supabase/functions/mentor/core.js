/**
 * AI mentor, server side (ADR 0013 and its amendment 2): runs in a Supabase Edge Function (Deno),
 * and in Node for the unit tests (tests/mentor-server.test.js). Auth, storage, the model providers,
 * the clock and the turn-signing secret are injected.
 *
 * The mentor answers signed-in users only. Before it asks a model it reserves the reply and an
 * estimate of its tokens in the database (mentor_reserve: one atomic statement per counter), so
 * parallel requests cannot pass the caps: USER_PER_DAY replies and USER_TOKENS_PER_DAY tokens per
 * user per UTC day, GLOBAL_PER_DAY and GLOBAL_TOKENS_PER_DAY for everyone together. That keeps the
 * free tiers behind it (Cloudflare Workers AI, then Groq) from being drained by one account or a
 * flood of them. A reply is given back only when no model was billed for it.
 *
 * The page cannot steer the model: the system prompt lives here, the problem's title and statement
 * come from problems.js (built from the repository), and an earlier mentor turn is kept only when
 * it carries this server's signature, so a client cannot invent "assistant" turns.
 *
 * Nothing the user wrote is stored. The quota keeps counts; the usage table keeps one row per
 * answered reply: the user, the time, the provider and its token count.
 *
 * Routes:
 *   POST /reply { message, problem: { id }, language, code, failing?, result?, history? }
 *     needs a session; answers { reply, remaining, sig? }
 */
import { PROBLEMS } from './problems.js';

/** Replies one user may get in a UTC day (owner's decision, 2026-12-07). */
export const USER_PER_DAY = 15;
/** Replies everyone together may get in a UTC day: below what the two free tiers serve. */
export const GLOBAL_PER_DAY = 250;
/**
 * Tokens (estimated in, at most OUTPUT_TOKENS_MAX out) one user may spend in a UTC day: 15 typical
 * replies take about a third of it; a user who sends the longest input every time gets fewer.
 */
export const USER_TOKENS_PER_DAY = 60000;
/** Tokens everyone together may spend in a UTC day: about what the two free tiers serve. */
export const GLOBAL_TOKENS_PER_DAY = 300000;
/** The most tokens one request may send (estimated), so it fits a free tier's per-minute window. */
export const INPUT_TOKENS_MAX = 6000;
/** The most tokens one reply may take, reasoning included. */
export const OUTPUT_TOKENS_MAX = 1200;
/** The largest request body read, in bytes: well above the input limits below. */
export const BODY_MAX = 32 * 1024;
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

/** A request the page can fix; its message is shown as is. Any other error answers "Invalid request". */
export class RequestError extends Error {}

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
- Answer in the language of the user's latest message (Hebrew or English; English when unsure). Keep code names, keywords and technical terms as they are written.
- Plain text, under 60 words.`;

/**
 * Cleans free text: control, format (bidi overrides, zero-width) and lone surrogate characters
 * removed (newlines and tabs kept when multiline), Unicode normalised, ends trimmed, cut to `max`
 * characters. "<|" becomes "< |", so no text can spell one of the model's control tokens
 * (<|start|>, <|message|>, ...), even after the cut.
 * @param {unknown} raw
 * @param {{ multiline?: boolean, max?: number }} [opts]
 * @returns {string}
 */
export function cleanText(raw, { multiline = false, max = Infinity } = {}) {
  if (typeof raw !== 'string') return '';
  const text = raw.replace(/\p{Cs}/gu, '').normalize('NFC').replace(/\r\n?/g, '\n');
  const stripped = multiline
    ? text.replace(/[\p{Cf}]|[^\P{Cc}\n\t]/gu, '')
    : text.replace(/[\p{Cc}\p{Cf}]/gu, ' ').replace(/\s+/gu, ' ');
  const chars = [...stripped.trim().replaceAll('<|', '< |')];
  return chars.length > max ? chars.slice(0, max).join('') : chars.join('');
}

/**
 * A short JSON rendering of a test value, cut so a 10^5-element array cannot fill the prompt.
 * A value nested too deep to render (a crafted body) becomes a note instead of an error.
 */
export function brief(value, max = 300) {
  let s;
  try {
    s = JSON.stringify(value);
  } catch {
    return '(value too large to show)';
  }
  if (s === undefined) return 'undefined';
  const chars = [...s];
  return chars.length > max ? `${chars.slice(0, max).join('')}...` : s;
}

/**
 * Validates and normalises one request. Throws a RequestError the page can show. The problem's
 * title and statement come from `problems` (the server's copy), never from the request.
 * @param {unknown} body the parsed JSON body
 * @param {{ problems?: Record<string, { title: string, statement: string }> }} [opts]
 */
export function cleanRequest(body, { problems = PROBLEMS } = {}) {
  const b = body && typeof body === 'object' ? /** @type {Record<string, any>} */ (body) : {};
  const message = cleanText(b.message, { multiline: true });
  if (!message) throw new RequestError('Write a question first');
  if ([...message].length > MESSAGE_MAX) throw new RequestError(`Keep it under ${MESSAGE_MAX} characters`);
  const id = b.problem && typeof b.problem === 'object' && typeof b.problem.id === 'string' ? b.problem.id : '';
  // hasOwn, so "__proto__" or "constructor" is not a problem.
  const known = id && Object.hasOwn(problems, id) ? problems[id] : null;
  if (!known) throw new RequestError('The AI mentor does not know this problem');
  const problem = {
    id,
    title: cleanText(known.title, { max: 120 }),
    statement: cleanText(known.statement, { multiline: true, max: STATEMENT_MAX }),
  };
  const language = LANGUAGES.includes(b.language) ? b.language : 'unknown';
  const code = cleanText(b.code, { multiline: true, max: CODE_MAX });
  // Only a visible case reaches the page (invariant 3), so only a visible one can be described here.
  const f = b.failing && typeof b.failing === 'object' ? b.failing : null;
  const failing = f
    ? {
        id: Number.isInteger(f.id) ? f.id : null,
        status: cleanText(f.status, { max: 20 }),
        args: cleanText(brief(f.args), { max: 310 }),
        expected: cleanText(brief(f.expected), { max: 310 }),
        actual: f.actual === undefined ? null : cleanText(brief(f.actual), { max: 310 }),
        error: f.error ? cleanText(f.error, { multiline: true, max: 400 }) : null,
      }
    : null;
  // The last run as numbers only: hidden cases say how many failed, never which input.
  const r = b.result && typeof b.result === 'object' ? b.result : null;
  const result =
    r && Number.isInteger(r.passed) && Number.isInteger(r.total) && r.total > 0 && r.passed >= 0 && r.passed <= r.total
      ? { passed: r.passed, total: r.total, verdict: cleanText(r.verdict, { max: 40 }) }
      : null;
  // A mentor turn keeps its exact text and signature until the handler checks them (verifyHistory).
  const history = (Array.isArray(b.history) ? b.history : [])
    .filter((t) => t && (t.role === 'user' || t.role === 'mentor') && typeof t.text === 'string' && t.text.length <= 4 * REPLY_MAX)
    .slice(-HISTORY_TURNS)
    .map((t) =>
      t.role === 'mentor'
        ? { role: t.role, text: cleanText(t.text, { multiline: true, max: HISTORY_TEXT_MAX }), signed: t.text, sig: typeof t.sig === 'string' ? t.sig.slice(0, 100) : '' }
        : { role: t.role, text: cleanText(t.text, { multiline: true, max: HISTORY_TEXT_MAX }) },
    )
    .filter((t) => t.text);
  return { message, problem, language, code, failing, result, history };
}

const encoder = new TextEncoder();
const keys = new Map();
/** The HMAC key for `secret`, imported once. */
function hmacKey(secret) {
  if (!keys.has(secret)) {
    keys.set(secret, crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']));
  }
  return keys.get(secret);
}
const turnData = (userId, problemId, text) => encoder.encode(`mentor-turn\n${userId}\n${problemId}\n${text}`);
const toB64url = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
function fromB64url(s) {
  if (!/^[A-Za-z0-9_-]{43}$/.test(s)) return null;
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '=');
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

/**
 * Signs a mentor reply for one user and problem, so the page can send it back as context and the
 * server can tell it from a turn the page made up.
 * @param {string} secret @param {string} userId @param {string} problemId @param {string} text
 * @returns {Promise<string>} base64url HMAC-SHA256
 */
export async function signTurn(secret, userId, problemId, text) {
  return toB64url(await crypto.subtle.sign('HMAC', await hmacKey(secret), turnData(userId, problemId, text)));
}

/**
 * The history with every mentor turn this server did not sign for this user and problem dropped;
 * with no secret, every mentor turn is dropped. Signatures are checked in constant time.
 * @param {ReturnType<typeof cleanRequest>['history']} history
 * @param {{ secret?: string, userId: string, problemId: string }} opts
 * @returns {Promise<{ role: 'user'|'mentor', text: string }[]>}
 */
export async function verifyHistory(history, { secret, userId, problemId }) {
  const out = [];
  for (const t of history) {
    if (t.role === 'user') {
      out.push({ role: t.role, text: t.text });
      continue;
    }
    const sig = secret ? fromB64url(t.sig) : null;
    if (sig && (await crypto.subtle.verify('HMAC', await hmacKey(secret), sig, turnData(userId, problemId, t.signed)))) {
      out.push({ role: t.role, text: t.text });
    }
  }
  return out;
}

/**
 * The chat for the model: the system prompt, the earlier turns, then one user turn holding the
 * problem, the code, the failing test and the question.
 * @param {{ message: string, problem: { title: string, statement: string }, language: string, code: string, failing: any, result: any, history: { role: string, text: string }[] }} req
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
 * Tokens a chat will use at most: its UTF-8 size over 3 (above the real count for English and
 * code; Hebrew letters take 2 bytes each, so a Hebrew chat is bounded too), plus the longest reply.
 * @param {{ content: string }[]} messages
 */
export function estimateTokens(messages) {
  const bytes = messages.reduce((n, m) => n + encoder.encode(m.content).length, 0);
  return { input: Math.ceil(bytes / 3), total: Math.ceil(bytes / 3) + OUTPUT_TOKENS_MAX };
}

const CODE_REMOVED = '(code removed: the mentor gives hints, not code)';
// Lookalikes a model (or a prompt) can use to dodge a ``` fence: modifier grave, reversed prime,
// fullwidth grave, Greek varia.
const BACKTICKS = /[ˋ‵｀`]/g;

/** Text with list, quote and table marks, inline backticks and HTML code tags taken off. */
function bareLine(line) {
  return line
    .replace(/<\/?(pre|code|script|tt|kbd|samp)\b[^>]*>/gi, '')
    .replace(/^\s*(?:>\s*)+/, '')
    .replace(/^\s*(?:\d+[.)]|[-*+])\s+/, '')
    .replace(/^\s*["']/, '')
    .replace(/`+/g, '')
    .replace(/^\s*\|?\s*\d*\s*\|/, '')
    .replace(/\|\s*$/, '');
}

/** Whether a line reads as a line of a program (any of the editor's languages), not prose. */
export function codeLike(whole) {
  // Lines of code are short; the cap keeps the patterns below linear on a crafted long line.
  const line = whole.slice(0, 400);
  const indented = /^(?: {4,}|\t)\s*\S/.test(line.replace(/^\s*(?:>\s*)+/, '')) && /[=(){}[\];:]/.test(line);
  const s = bareLine(line).trim();
  if (/^[}\])]+[;,)]*$/.test(s)) return true;
  if (s.length < 2 || /^[-|: ]+$/.test(s)) return false;
  if (indented) return true;
  return (
    /^(?:SELECT|INSERT INTO|UPDATE|DELETE FROM|WITH)\b/.test(s) ||
    /^(?:def|class|function|fn|func|public|private|protected|static|import|package|using|#include|var|let|const|int|long|double|float|bool|boolean|char|void|auto|string|elif|else|return|yield|break|continue|throw|try|catch|finally|except|raise|struct|enum|interface|type|lambda)\b(?!\s*[,.?!]?$)/.test(s) ||
    /^(?:for|while|if|switch|elif|with)\s*\(/.test(s) ||
    /^(?:for|while|if|elif|else|try|except|finally|with|def|class)\b.*:$/.test(s) ||
    /[{;]$/.test(s) ||
    /^(?:SELECT|INSERT|UPDATE|DELETE|WITH)\b.+\b(?:FROM|INTO|SET|AS)\b/.test(s) ||
    /^(?:FROM|WHERE|(?:LEFT |RIGHT |INNER |OUTER |FULL |CROSS )?JOIN|GROUP BY|ORDER BY|HAVING|LIMIT|UNION)\b/.test(s) ||
    // A statement that changes something: an assignment into an index or field, or one whose value
    // calls, indexes or builds something. "target = 6" or "nums = [3, 2, 4]" is data, not code.
    /^[A-Za-z_$][\w$]*(?:\[[^\]]*\]|\.[\w$]+)+\s*(?:[-+*/%|&^]?=|:=)\s*\S/.test(s) ||
    /^[A-Za-z_$][\w$]*(?:\s*,\s*[A-Za-z_$][\w$]*)*\s*(?:[-+*/%|&^]?=|:=)\s*(?:.*[A-Za-z_$][\w$]*\s*[([.]|\{\s*\}|\[\s*\]|new\b|.*\bfor\b.*\bin\b)/.test(s)
  );
}

/** Whether one line holds a whole program: three or more statements, or a full SQL query. */
function denseLine(line) {
  const s = bareLine(line);
  const statements = (s.match(/[;{}]/g) ?? []).length;
  return (codeLike(line) && statements >= 3) || /\bSELECT\b.+\bFROM\b.+\b(?:WHERE|JOIN|GROUP BY|ORDER BY|HAVING)\b/.test(s.slice(0, 2000));
}

/**
 * Last line of defence for the "hints, not code" rule. The prompt asks for it already; models do
 * not always listen, and a user can ask for the code in a form a simple check misses. So:
 * - a fenced block (``` or ~~~, any length, lookalike backticks, closed or not) of more than one
 *   line is replaced by a note; a one-line block keeps its text;
 * - two or more lines in a row that read as code (unfenced, indented, numbered, quoted, in a
 *   table or in <pre>) are replaced by the note, and so is one line holding a whole program;
 * - a long base64 run is removed, and a JSON-escaped program is unescaped first so it is caught;
 * - Markdown marks are dropped (the panel shows plain text) and the reply is cut to REPLY_MAX.
 * @param {string} text
 * @returns {string}
 */
export function guardReply(text) {
  let t = cleanText(String(text ?? ''), { multiline: true }).replace(BACKTICKS, '`');
  if ((t.match(/\\n/g) ?? []).length >= 2) t = t.replace(/\\n/g, '\n').replace(/\\t/g, '\t').replace(/\\"/g, '"');
  // Base64 mixes cases and digits; a long word or a hex string does not.
  t = t.replace(/[A-Za-z0-9+/]{80,}={0,2}/g, (run) => (/[A-Z]/.test(run) && /[a-z]/.test(run) && /[0-9+/]/.test(run) ? '(encoded text removed)' : run));

  // Fences, line by line: an opening fence runs to a closing one, or to the end when unclosed.
  const lines = t.split('\n');
  const out = [];
  for (let i = 0; i < lines.length; i++) {
    const open = /^\s*(?:>\s*)*(`{3,}|~{3,})(.*)$/.exec(lines[i]);
    if (!open) {
      out.push(lines[i]);
      continue;
    }
    const mark = open[1];
    const body = /^[\w+#.-]*$/.test(open[2].trim()) ? [] : [open[2].replace(/(`{3,}|~{3,})\s*$/, '')];
    let j = i + 1;
    let closed = /(`{3,}|~{3,})\s*$/.test(open[2]) && body.length > 0;
    for (; !closed && j < lines.length; j++) {
      const close = new RegExp(`^(.*?)\\s*${mark[0] === '`' ? '`' : '~'}{3,}\\s*$`).exec(lines[j]);
      if (close) {
        if (close[1].trim()) body.push(close[1]);
        closed = true;
        break;
      }
      body.push(lines[j]);
    }
    const kept = body.filter((l) => l.trim());
    out.push(kept.length > 1 ? CODE_REMOVED : (kept[0] ?? '').trim());
    i = closed ? j : lines.length;
  }

  // Code without fences: runs of code-like lines (blank and table-rule lines do not break a run).
  const result = [];
  for (let i = 0; i < out.length; i++) {
    if (denseLine(out[i])) {
      result.push(CODE_REMOVED);
      continue;
    }
    if (!codeLike(out[i])) {
      result.push(out[i]);
      continue;
    }
    let j = i;
    let count = 0;
    let last = i;
    while (j < out.length && (codeLike(out[j]) || !out[j].trim() || /^\s*\|?[-|: ]+\|?\s*$/.test(out[j]))) {
      if (codeLike(out[j])) {
        count++;
        last = j;
      }
      j++;
    }
    if (count >= 2) {
      result.push(CODE_REMOVED);
      i = last;
    } else {
      result.push(out[i]);
    }
  }

  const plain = result
    .join('\n')
    .replace(new RegExp(`(?:${CODE_REMOVED.replace(/[()]/g, '\\$&')}\\s*)+`, 'g'), `${CODE_REMOVED}\n`)
    .replace(/<\/?(pre|code|script|tt|kbd|samp)\b[^>]*>/gi, '')
    .replace(/`+([^`\n]+?)`+/g, '$1')
    .replace(/\*\*([^*\n]+)\*\*/g, '$1')
    .replace(/\n{3,}/g, '\n\n');
  const chars = [...plain.trim()];
  return chars.length > REPLY_MAX ? `${chars.slice(0, REPLY_MAX).join('').trimEnd()}...` : chars.join('');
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

/** The total tokens a provider reports, or null. */
function usageTokens(usage) {
  if (!usage || typeof usage !== 'object') return null;
  const total = Number.isInteger(usage.total_tokens) ? usage.total_tokens : (usage.input_tokens ?? usage.prompt_tokens ?? 0) + (usage.output_tokens ?? usage.completion_tokens ?? 0);
  return Number.isInteger(total) && total > 0 ? total : null;
}

/**
 * The model providers, in the order they are tried. One is left out when its secrets are not
 * set, so the function works with either alone. ask() answers { text, tokens } (tokens: what the
 * provider reports, or null). A failure carries `billed: false` when the provider cannot have run
 * the model (no connection, 429, 5xx), so the handler may give the reply back to the user.
 * @param {{ fetchImpl: typeof fetch, env: Record<string, string|undefined>, timeoutMs?: number }} opts
 * @returns {{ name: string, ask: (messages: ReturnType<typeof buildMessages>) => Promise<{ text: string, tokens: number|null }> }[]}
 */
export function createProviders({ fetchImpl, env, timeoutMs = 25000 }) {
  const providers = [];
  const post = async (url, headers, body) => {
    const host = url.split('/')[2];
    let res;
    try {
      res = await fetchImpl(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify(body),
        signal: typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(timeoutMs) : undefined,
      });
    } catch (e) {
      // A timeout may have run the model for a while; a refused connection did not.
      const timedOut = e?.name === 'TimeoutError' || e?.name === 'AbortError';
      throw Object.assign(new Error(`${host} ${timedOut ? 'timed out' : 'unreachable'}`), { billed: timedOut });
    }
    if (!res.ok) {
      await res.body?.cancel().catch(() => {});
      throw Object.assign(new Error(`${host} answered ${res.status}`), { billed: !(res.status === 429 || res.status >= 500) });
    }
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
          { model, instructions: system.content, input: rest, reasoning: { effort: 'low' }, max_output_tokens: OUTPUT_TOKENS_MAX },
        );
        return { text: responsesText(data), tokens: usageTokens((data?.result ?? data)?.usage) };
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
          { model, messages, reasoning_effort: 'low', max_completion_tokens: OUTPUT_TOKENS_MAX },
        );
        return { text: data?.choices?.[0]?.message?.content ?? '', tokens: usageTokens(data?.usage) };
      },
    });
  }
  return providers;
}

/** The UTC day holding `t`, as YYYY-MM-DD: the caps reset at midnight UTC. */
export function utcDay(t) {
  return new Date(t).toISOString().slice(0, 10);
}

/** Reads at most `max` bytes of the body as text; null when it is longer. */
async function readCapped(req, max) {
  if (!req.body) return '';
  const reader = req.body.getReader();
  const chunks = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      await reader.cancel().catch(() => {});
      return null;
    }
    chunks.push(value);
  }
  const all = new Uint8Array(size);
  let at = 0;
  for (const c of chunks) {
    all.set(c, at);
    at += c.byteLength;
  }
  return new TextDecoder().decode(all);
}

/**
 * @typedef {{ userReplies: number, userTokens: number, allReplies: number, allTokens: number }} Limits
 * @typedef {{
 *   now?: () => number,
 *   getUser: (jwt: string) => Promise<{ id: string } | null>,
 *   providers: { name: string, ask: (messages: any[]) => Promise<{ text: string, tokens: number|null }> }[],
 *   log?: (msg: string) => void,
 *   turnSecret?: string,
 *   problems?: Record<string, { title: string, statement: string }>,
 *   db: {
 *     reserve: (r: { userId: string, day: string, tokens: number, limits: Limits }) => Promise<{ status: 'ok'|'user-limit'|'global-limit'|'disabled'|'banned', remaining: number|null }>,
 *     settle: (s: { userId: string, day: string, reserved: number, used: number, provider: string|null }) => Promise<void>,
 *   },
 * }} Deps
 */

/** The caps sent to mentor_reserve. */
export const LIMITS = { userReplies: USER_PER_DAY, userTokens: USER_TOKENS_PER_DAY, allReplies: GLOBAL_PER_DAY, allTokens: GLOBAL_TOKENS_PER_DAY };

/**
 * The request handler.
 * @param {Deps} deps
 * @returns {(req: Request) => Promise<Response>}
 */
export function createHandler({ now = () => Date.now(), getUser, providers, db, log = () => {}, turnSecret = '', problems = PROBLEMS }) {
  const json = (status, data) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });
  const tooLong = () => json(413, { error: 'That is too long for the AI mentor. Shorten your code or question.' });

  return async function handle(req) {
    const path = new URL(req.url).pathname.replace(/^.*\/mentor/, '') || '/';
    if (path !== '/reply') return json(404, { error: 'Not found' });
    if (req.method !== 'POST') return json(405, { error: 'Use POST' });
    if (Number(req.headers.get('Content-Length')) > BODY_MAX) return tooLong();

    const auth = /^Bearer ([A-Za-z0-9._~+/=-]{1,4096})$/.exec(req.headers.get('Authorization') ?? '');
    const user = auth ? await getUser(auth[1]).catch(() => null) : null;
    if (typeof user?.id !== 'string' || !user.id) return json(401, { error: 'Sign in to use the AI mentor' });

    const raw = await readCapped(req, BODY_MAX).catch(() => null);
    if (raw === null) return tooLong();
    let body;
    try {
      body = JSON.parse(raw);
    } catch {
      return json(400, { error: 'Invalid JSON' });
    }
    let clean;
    try {
      clean = cleanRequest(body, { problems });
    } catch (e) {
      return json(400, { error: e instanceof RequestError ? e.message : 'Invalid request' });
    }
    clean.history = await verifyHistory(clean.history, { secret: turnSecret, userId: user.id, problemId: clean.problem.id });

    const messages = buildMessages(clean);
    const estimate = estimateTokens(messages);
    if (estimate.input > INPUT_TOKENS_MAX) return tooLong();
    if (!providers.length) return json(503, { error: 'The AI mentor is not set up yet' });

    // Reserved before any model runs, so parallel requests cannot pass the caps.
    const day = utcDay(now());
    const { status, remaining } = await db.reserve({ userId: user.id, day, tokens: estimate.total, limits: LIMITS });
    if (status === 'user-limit') return json(429, { error: `You have used today's AI replies. They come back at midnight UTC.`, remaining: 0 });
    if (status === 'global-limit') return json(503, { error: 'The AI mentor is busy today. Try again tomorrow.' });
    if (status === 'disabled') return json(503, { error: 'The AI mentor is off right now' });
    if (status === 'banned') return json(403, { error: 'This account cannot use the AI mentor' });
    if (status !== 'ok') throw new Error(`mentor_reserve answered ${status}`);

    const settle = (used, provider) =>
      db.settle({ userId: user.id, day, reserved: estimate.total, used, provider }).catch((e) => log(`settle failed: ${e?.message ?? e}`));
    let used = 0;
    let billedBy = null;
    for (const provider of providers) {
      let answer;
      try {
        answer = await provider.ask(messages);
      } catch (e) {
        log(`${provider.name} failed: ${e?.message ?? e}`);
        if (e?.billed !== false) {
          used += estimate.total;
          billedBy = provider.name;
        }
        continue;
      }
      used += answer?.tokens ?? estimate.total;
      billedBy = provider.name;
      const text = guardReply(answer?.text);
      // An empty reply was still billed, so it stays counted; the next provider gets a try.
      if (!text) {
        log(`${provider.name} returned an empty reply`);
        continue;
      }
      await settle(used, provider.name);
      const sig = turnSecret ? await signTurn(turnSecret, user.id, clean.problem.id, text) : undefined;
      return json(200, { reply: text, remaining: remaining ?? 0, ...(sig ? { sig } : {}) });
    }
    // Given back only when no provider can have run the model.
    await settle(used, billedBy);
    return json(503, { error: 'The AI mentor is unavailable right now' });
  };
}
