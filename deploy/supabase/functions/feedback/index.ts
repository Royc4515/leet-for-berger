// Supabase Edge Function: user feedback. The logic is in core.js (unit-tested in Node); this file
// wires it to Deno, Supabase Auth and the feedback table, and handles CORS.
//
// Secrets: SITE_URL (already set for the other functions). Provided by Supabase: SUPABASE_URL,
// SUPABASE_SERVICE_ROLE_KEY.
// Deploy with JWT verification off (`--no-verify-jwt`): signed-out visitors may send feedback; a
// session, when sent, only names the sender.
import { createClient } from 'npm:@supabase/supabase-js@2.118.0';
import { createHandler } from './core.js';

const env = (name: string) => {
  const v = Deno.env.get(name);
  if (!v) throw new Error(`Missing secret ${name}`);
  return v;
};

const serviceKey = env('SUPABASE_SERVICE_ROLE_KEY');
const admin = createClient(env('SUPABASE_URL'), serviceKey, { auth: { persistSession: false } });
const allowed = new Set([new URL(env('SITE_URL')).origin, 'http://localhost:5173']);

// don't touch / the IP address is never stored: only an HMAC of it, keyed with the service role
// key (a secret the database never holds), so a leaked table cannot be turned back into addresses.
const hmacKey = crypto.subtle.importKey('raw', new TextEncoder().encode(`feedback:${serviceKey}`), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);

async function senderOf(req: Request): Promise<string> {
  const ip = (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || 'unknown';
  const mac = await crypto.subtle.sign('HMAC', await hmacKey, new TextEncoder().encode(ip));
  return [...new Uint8Array(mac)].slice(0, 16).map((b) => b.toString(16).padStart(2, '0')).join('');
}

const handle = createHandler({
  async getUser(jwt: string) {
    const { data, error } = await admin.auth.getUser(jwt);
    return error ? null : data.user;
  },
  senderOf,
  db: {
    async countSince(sender: string, since: string) {
      const { count, error } = await admin.from('feedback').select('id', { count: 'exact', head: true }).eq('sender', sender).gte('created_at', since);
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
