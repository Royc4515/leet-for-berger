/**
 * User feedback, network side: sends one message to the feedback Edge Function
 * (deploy/supabase/functions/feedback) with the user's session: feedback needs a signed-in account
 * (the dialog asks a visitor to sign in first). Inert when accounts are not configured.
 */

/**
 * @param {{ account: { config: { supabaseUrl: string, supabaseAnonKey: string, enabled: boolean }, accessToken: () => Promise<string|null> }, fetchImpl?: typeof fetch }} deps
 */
export function createFeedbackClient({ account, fetchImpl = (...a) => fetch(...a) }) {
  const { supabaseUrl, supabaseAnonKey, enabled } = account.config;
  return {
    available: Boolean(enabled),
    /**
     * @param {{ kind: string, message: string, contact?: string, route?: string, lang?: 'en'|'he' }} payload
     * @returns {Promise<{ ok: true }>} rejects with the server's message and status (401 when signed out)
     */
    async send(payload) {
      const token = await account.accessToken().catch(() => null);
      if (!token) throw Object.assign(new Error('Sign in to send feedback'), { status: 401 });
      const headers = { apikey: supabaseAnonKey, 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };
      const res = await fetchImpl(`${supabaseUrl}/functions/v1/feedback/send`, { method: 'POST', headers, body: JSON.stringify(payload) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw Object.assign(new Error(data.error ?? `Feedback unavailable (${res.status})`), { status: res.status });
      return data;
    },
  };
}
