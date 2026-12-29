/**
 * AI Mentor: Socratic hints, never full solutions.
 *
 * Providers:
 * - ScriptedMentor: offline, walks the problem's hint ladder. Always available, and the fallback.
 * - The AI mentor (ADR 0013): a signed-in user's question goes to the mentor Edge Function
 *   (deploy/supabase/functions/mentor), which owns the system prompt and the model keys and caps
 *   each user per day. `MentorRouter` picks between them and falls back to the ladder when the AI
 *   one cannot answer, so the panel always replies.
 *
 * Pure module (invariant 6): no DOM, no network; the AI client is injected.
 */

/** How many earlier turns per problem go back to the AI mentor as context. */
export const HISTORY_TURNS = 6;

/**
 * Plain text from an author-written statement: tags dropped, entities decoded, blank runs folded.
 * Pure, so no DOMParser: statements are trusted, simple HTML (invariant 4).
 * @param {string} html
 * @returns {string}
 */
export function statementText(html) {
  const entities = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", apos: "'", nbsp: ' ', le: '<=', ge: '>=', ne: '!=', times: 'x', minus: '-' };
  return String(html ?? '')
    .replace(/<sup>/gi, '^')
    .replace(/<(br|\/p|\/li|\/h\d|\/pre|\/div)\b[^>]*>/gi, '\n')
    .replace(/<li\b[^>]*>/gi, '- ')
    .replace(/<[^>]+>/g, '')
    .replace(/&(#\d+|#39|[a-z]+);/gi, (m, e) => (e in entities ? entities[e] : /^#\d+$/.test(e) ? String.fromCodePoint(Number(e.slice(1))) : m))
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * The request body for the mentor Edge Function. Only what the page already shows goes out: the
 * statement, the code, the first failing visible case and the run's counts (hidden cases never
 * leave as data, invariant 3). The server takes the title and statement from its own copy; they
 * are still sent so a mentor function deployed before 2026-12-08 keeps working. A mentor turn
 * goes back with the signature the server gave it, or the server ignores it.
 * @param {{ message: string, problem: { id: string, title: string, statementHtml?: string }, language: string, code?: string, lastResult?: any }} ctx
 * @param {{ role: 'user'|'mentor', text: string, sig?: string }[]} history
 */
export function mentorRequest(ctx, history = []) {
  const r = ctx.lastResult;
  const failing = r?.cases?.find((c) => c.visible && c.status !== 'pass') ?? null;
  return {
    message: ctx.message,
    problem: { id: ctx.problem.id, title: ctx.problem.title, statement: statementText(ctx.problem.statementHtml) },
    language: ctx.language,
    code: ctx.code ?? '',
    failing: failing ? { id: failing.id, status: failing.status, args: failing.args, expected: failing.expected, actual: failing.actual, error: failing.error ?? null } : null,
    result: r && Number.isInteger(r.passed) && Number.isInteger(r.total) ? { passed: r.passed, total: r.total, verdict: r.verdict ?? '' } : null,
    history: history.slice(-HISTORY_TURNS).map((t) => (t.sig ? { role: t.role, text: t.text, sig: t.sig } : { role: t.role, text: t.text })),
  };
}

const ANSWER_SEEKING = /\b(solution|answer|full code|just give|write it|solve it)\b/i;

export class ScriptedMentor {
  constructor() {
    this.hintIndex = new Map(); // per problem, so switching problems does not skip hints
  }

  async reply({ message, problem, lastResult }) {
    if (ANSWER_SEEKING.test(message)) {
      return "I won't hand you the solution, that would cost you the part that sticks. Tell me: what does your code return for the smallest possible input, and is that what you expected?";
    }

    const failing = lastResult?.cases.find((c) => c.visible && c.status !== 'pass');
    if (failing && /\b(fail|wrong|why|bug|stuck)\b/i.test(message)) {
      if (failing.status === 'timeout') {
        return `Test ${failing.id} timed out. What is the time complexity of your approach, and how big can n get under the constraints?`;
      }
      if (failing.status === 'error') {
        return `Test ${failing.id} throws. Read the first line of the error: which value was not what your code assumed?`;
      }
      return `Look at test ${failing.id}: trace your code on that exact input by hand. At which step does it diverge from the expected output?`;
    }

    const i = this.hintIndex.get(problem.id) ?? 0;
    if (i >= problem.hints.length) {
      return 'You have every hint I can give without solving it for you. Write the invariant you think holds in one sentence, then check it against test 3.';
    }
    this.hintIndex.set(problem.id, i + 1);
    return `Hint ${i + 1}/${problem.hints.length}: ${problem.hints[i]}`;
  }
}

/**
 * Picks the mentor for each message: the AI one for a signed-in user, the hint ladder otherwise or
 * when the AI one cannot answer (daily limit, outage, signed out on the server).
 *
 * reply() resolves to { text, source: 'ai'|'scripted', remaining?, notice? }, where notice is
 * 'sign-in' (accounts exist, the user is signed out), 'limit' (today's AI replies are used up) or
 * 'unavailable' (the AI mentor failed this time). A notice is given once per kind, so the panel
 * does not repeat it under every hint.
 */
export class MentorRouter {
  /**
   * @param {{ scripted?: ScriptedMentor, client?: { available: boolean, ask: (body: object) => Promise<{ reply: string, remaining: number, sig?: string }> } | null, isSignedIn?: () => boolean, ready?: () => unknown }} [deps]
   *   ready: settles once the session is known (a question asked while the account is still loading
   *   must not go to the ladder with a "sign in" note)
   */
  constructor({ scripted = new ScriptedMentor(), client = null, isSignedIn = () => false, ready = () => {} } = {}) {
    this.scripted = scripted;
    this.client = client;
    this.isSignedIn = isSignedIn;
    this.ready = ready;
    this.history = new Map(); // per problem: the AI mentor's context
    this.noticed = new Set();
    this.limitReached = false;
  }

  /** Whether the next message would go to the AI mentor. */
  get aiActive() {
    return Boolean(this.client?.available && this.isSignedIn() && !this.limitReached);
  }

  /** The notice for `kind`, the first time only. */
  notice(kind) {
    if (this.noticed.has(kind)) return undefined;
    this.noticed.add(kind);
    return kind;
  }

  async reply(ctx) {
    const fallback = async (notice) => ({ text: await this.scripted.reply(ctx), source: 'scripted', ...(notice ? { notice } : {}) });
    if (!this.client?.available) return fallback();
    await Promise.resolve(this.ready()).catch(() => {});
    if (!this.isSignedIn()) return fallback(this.notice('sign-in'));
    if (this.limitReached) return fallback();
    const turns = this.history.get(ctx.problem.id) ?? [];
    try {
      const { reply, remaining, sig } = await this.client.ask(mentorRequest(ctx, turns));
      turns.push({ role: 'user', text: ctx.message }, sig ? { role: 'mentor', text: reply, sig } : { role: 'mentor', text: reply });
      this.history.set(ctx.problem.id, turns.slice(-HISTORY_TURNS));
      return { text: reply, source: 'ai', remaining };
    } catch (e) {
      if (e?.status === 429) {
        this.limitReached = true;
        return fallback(this.notice('limit'));
      }
      if (e?.status === 401) return fallback(this.notice('sign-in'));
      return fallback(this.notice('unavailable'));
    }
  }
}
