// Supabase Edge Function: user feedback. The logic is in core.js (unit-tested in Node); this file
// wires it to Deno, Supabase Auth and the feedback table, and handles CORS.
//
// Secrets: SITE_URL (already set for the other functions). Provided by Supabase: SUPABASE_URL,
// SUPABASE_SERVICE_ROLE_KEY.
// Deploy with JWT verification off (`--no-verify-jwt`), like the other functions: the function
// checks the session itself and answers a signed-out caller with 401 and CORS headers.
import { createClient } from 'npm:@supabase/supabase-js@2.118.0';
import { createHandler } from './core.js';

const env = (name: string) => {
  const v = Deno.env.get(name);
  if (!v) throw new Error(`Missing secret ${name}`);
  return v;
};

const admin = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } });
const allowed = new Set([new URL(env('SITE_URL')).origin, 'http://localhost:5173']);

const handle = createHandler({
  async getUser(jwt: string) {
    const { data, error } = await admin.auth.getUser(jwt);
    return error ? null : data.user;
  },
  db: {
    async countSince(userId: string, since: string) {
      const { count, error } = await admin.from('feedback').select('id', { count: 'exact', head: true }).eq('user_id', userId).gte('created_at', since);
      if (error) throw new Error(error.message);
      return count ?? 0;
    },
    async countAllSince(since: string) {
      const { count, error } = await admin.from('feedback').select('id', { count: 'exact', head: true }).gte('created_at', since);
      if (error) throw new Error(error.message);
      return count ?? 0;
    },
    async insert(row: Record<string, unknown>) {
      const { error } = await admin.from('feedback').insert(row);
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
    res = new Response(JSON.stringify({ error: 'Feedback is unavailable right now' }), { status: 500, headers: { 'Content-Type': 'application/json' } });
  }
  const headers = new Headers(res.headers);
  for (const [k, v] of Object.entries(cors)) headers.set(k, v);
  return new Response(res.body, { status: res.status, headers });
});
