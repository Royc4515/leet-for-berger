// Supabase Edge Function: ops-stats for Roy's central dashboard. Logic in core.js (unit-tested in
// Node); this file wires it to Deno and the ops_stats() SQL function, which only service_role may run.
//
// Secrets: OPS_STATS_TOKEN (32+ chars, the same value as OPS_TOKEN_LEET in ops-hub). Provided by
// Supabase: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY.
// Deploy with JWT verification off (`--no-verify-jwt`): the caller is a server with its own token,
// not a signed-in user.
import { createClient } from 'npm:@supabase/supabase-js@2.118.0';
import { createHandler } from './core.js';

const admin = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '', {
  auth: { persistSession: false },
});

const handle = createHandler({
  token: Deno.env.get('OPS_STATS_TOKEN'),
  async stats(from: string, to: string) {
    const { data, error } = await admin.rpc('ops_stats', { p_from: from, p_to: to });
    if (error) throw new Error(error.message);
    return data;
  },
});

Deno.serve(async (req: Request) => {
  try {
    return await handle(req);
  } catch (e) {
    console.error(JSON.stringify({ fn: 'ops-stats', error: e instanceof Error ? e.message : 'unknown' }));
    return new Response(JSON.stringify({ error: 'unavailable' }), { status: 503, headers: { 'Content-Type': 'application/json' } });
  }
});
