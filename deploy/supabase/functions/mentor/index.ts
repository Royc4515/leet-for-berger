// Supabase Edge Function: the AI mentor (ADR 0013 and its amendment 2). The logic is in core.js
// (unit-tested in Node); this file wires it to Deno, Supabase Auth, the quota functions
// (mentor_reserve, mentor_settle: deploy/supabase/migrations/20261208_mentor_quota.sql) and the
// model providers, and handles CORS. problems.js is generated (scripts/content/build-mentor-problems.mjs).
//
// Secrets: SITE_URL (already set for the other functions); CF_ACCOUNT_ID and CF_AI_TOKEN for
// Cloudflare Workers AI; GROQ_API_KEY for Groq. Either provider alone is enough; with both,
// Workers AI is tried first. MENTOR_TURN_SECRET (openssl rand -hex 32) signs the mentor's replies
// so the page can send them back as context; without it the mentor still answers, but forgets its
// own earlier replies. Optional: MENTOR_CF_MODEL, MENTOR_GROQ_MODEL. Provided by Supabase:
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

const turnSecret = Deno.env.get('MENTOR_TURN_SECRET') ?? '';
if (!turnSecret) console.warn('MENTOR_TURN_SECRET is not set: earlier mentor replies are not sent back to the model');

const handle = createHandler({
  providers,
  turnSecret,
  log: (msg: string) => console.warn(msg),
  async getUser(jwt: string) {
    const { data, error } = await admin.auth.getUser(jwt);
    return error ? null : data.user;
  },
  db: {
    async reserve({ userId, day, tokens, limits }: { userId: string; day: string; tokens: number; limits: Record<string, number> }) {
      const { data, error } = await admin.rpc('mentor_reserve', {
        p_user: userId,
        p_day: day,
        p_tokens: tokens,
        p_user_replies: limits.userReplies,
        p_user_tokens: limits.userTokens,
        p_all_replies: limits.allReplies,
        p_all_tokens: limits.allTokens,
      });
      if (error) throw new Error(error.message);
      const row = Array.isArray(data) ? data[0] : data;
      return { status: row?.status ?? 'error', remaining: row?.remaining ?? null };
    },
    async settle({ userId, day, reserved, used, provider }: { userId: string; day: string; reserved: number; used: number; provider: string | null }) {
      const { error } = await admin.rpc('mentor_settle', { p_user: userId, p_day: day, p_reserved: reserved, p_used: used, p_provider: provider });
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
