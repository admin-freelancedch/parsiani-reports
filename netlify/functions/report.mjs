// GET /api/report  (header x-report-key: <REPORT_AUTH_KEY>)  -> aggregate JSON
import { authorized } from '../../lib/auth.mjs';
import { reportFromSupabase } from '../../lib/load.mjs';
import { normalizeEnv } from '../../lib/env.mjs';

const json = (status, body) => new Response(JSON.stringify(body), {
  status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
});

export default async (req) => {
  if (!authorized(req.headers.get('x-report-key'), process.env.REPORT_AUTH_KEY)) return json(401, { error: 'unauthorized' });
  try { return json(200, await reportFromSupabase(normalizeEnv(process.env))); }
  catch (e) { console.error(e); return json(500, { error: 'Report data is unavailable right now.' }); }
};
export const config = { path: '/api/report' };
