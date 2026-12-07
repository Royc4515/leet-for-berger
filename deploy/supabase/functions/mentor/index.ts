// Supabase Edge Function: the AI mentor (ADR 0013). The logic is in core.js (unit-tested in Node);
// this file wires it to Deno, Supabase Auth, the mentor_usage table and the model providers, and
// handles CORS.
//
// Secrets: SITE_URL (already set for the other functions); CF_ACCOUNT_ID and CF_AI_TOKEN for
// Cloudflare Workers AI; GROQ_API_KEY for Groq. Either provider alone is enough; with both,
// Workers AI is tried first. Optional: MENTOR_CF_MODEL, MENTOR_GROQ_MODEL. Provided by Supabase:
// SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY.
// Deploy with JWT verification off (`--no-verify-jwt`), like the other functions: the function
// checks the session itself and answers a signed-out caller with 401 and CORS headers.
import { createClient } from 'npm:@supabase/supabase-js@2.118.0';
import { createHandler, createProviders } from './core.js';

const env = (name: string) => {
  const v = Deno.env.get(name);
  if (!v) throw new Error(`Missing secret ${name}`);
  return v;
};

const admin = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } });
const allowed = new Set([new URL(env('SITE_URL')).origin, 'http://localhost:5173']);

const providers = createProviders({
  fetchImpl: fetch,
  env: {
    CF_ACCOUNT_ID: Deno.env.get('CF_ACCOUNT_ID'),
    CF_AI_TOKEN: Deno.env.get('CF_AI_TOKEN'),
    GROQ_API_KEY: Deno.env.get('GROQ_API_KEY'),
    MENTOR_CF_MODEL: Deno.env.get('MENTOR_CF_MODEL'),
    MENTOR_GROQ_MODEL: Deno.env.get('MENTOR_GROQ_MODEL'),
  },
});

const handle = createHandler({
  providers,
  log: (msg: string) => console.warn(msg),
  async getUser(jwt: string) {
    const { data, error } = await admin.auth.getUser(jwt);
    return error ? null : data.user;
  },
  db: {
    async countSince(userId: string, since: string) {
      const { count, error } = await admin.from('mentor_usage').select('id', { count: 'exact', head: true }).eq('user_id', userId).gte('created_at', since);
      if (error) throw new Error(error.message);
      return count ?? 0;
    },
    async countAllSince(since: string) {
      const { count, error } = await admin.from('mentor_usage').select('id', { count: 'exact', head: true }).gte('created_at', since);
      if (error) throw new Error(error.message);
      return count ?? 0;
    },
    async insert(row: Record<string, unknown>) {
      const { error } = await admin.from('mentor_usage').insert(row);
      if (error) throw new Error(error.message);
    },
  },
});

Deno.serve(async (req: Request) => {
  const origin = req.headers.get('Origin') ?? '';
  const cors: Record<string, string> = allowed.has(origin)
    ? { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Headers': 'authorization, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS', Vary: 'Origin' }
    : {};
  if (req.method === 'OPTIONS') return new Response(null, { status: allowed.has(origin) ? 204 : 403, headers: cors });
  let res: Response;
  try {
    res = await handle(req);
  } catch (e) {
    console.error(e);
    res = new Response(JSON.stringify({ error: 'The AI mentor is unavailable right now' }), { status: 500, headers: { 'Content-Type': 'application/json' } });
  }
  const headers = new Headers(res.headers);
  for (const [k, v] of Object.entries(cors)) headers.set(k, v);
  return new Response(res.body, { status: res.status, headers });
});
