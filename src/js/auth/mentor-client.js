/**
 * AI mentor, network side (ADR 0013): sends one question to the mentor Edge Function
 * (deploy/supabase/functions/mentor) with the user's session. The AI mentor needs a signed-in
 * account; `src/js/mentor/mentor.js` falls back to the hint ladder otherwise. Inert when accounts
 * are not configured.
 */

/**
 * @param {{ account: { config: { supabaseUrl: string, supabaseAnonKey: string, enabled: boolean }, accessToken: () => Promise<string|null> }, fetchImpl?: typeof fetch }} deps
 */
export function createMentorClient({ account, fetchImpl = (...a) => fetch(...a) }) {
  const { supabaseUrl, supabaseAnonKey, enabled } = account.config;
  return {
    available: Boolean(enabled),
    /**
     * @param {object} body see mentorRequest in src/js/mentor/mentor.js
     * @returns {Promise<{ reply: string, remaining: number, sig?: string }>} sig: the server's signature
     *   on the reply, sent back with it as context. Rejects with the server's message and status
     *   (401 signed out, 429 today's replies used up, 503 unavailable)
     */
    async ask(body) {
      const token = await account.accessToken().catch(() => null);
      if (!token) throw Object.assign(new Error('Sign in to use the AI mentor'), { status: 401 });
      const headers = { apikey: supabaseAnonKey, 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };
      const res = await fetchImpl(`${supabaseUrl}/functions/v1/mentor/reply`, { method: 'POST', headers, body: JSON.stringify(body) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || typeof data.reply !== 'string') throw Object.assign(new Error(data.error ?? `Mentor unavailable (${res.status})`), { status: res.ok ? 502 : res.status });
      return { reply: data.reply, remaining: Number.isInteger(data.remaining) ? data.remaining : 0, ...(typeof data.sig === 'string' ? { sig: data.sig } : {}) };
    },
  };
}
