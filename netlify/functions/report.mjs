// GET /api/report?tab=opportunities|agents|contacts   (header x-report-key: <REPORT_AUTH_KEY>)
import { authorized } from '../../lib/auth.mjs';
import { reportFromSupabase } from '../../lib/load.mjs';
import { normalizeEnv } from '../../lib/env.mjs';

const json = (status, body) => new Response(JSON.stringify(body), {
  status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
});

export default async (req) => {
  if (!authorized(req.headers.get('x-report-key'), process.env.REPORT_AUTH_KEY)) return json(401, { error: 'unauthorized' });
  const tab = new URL(req.url).searchParams.get('tab') || 'opportunities';
  try { return json(200, await reportFromSupabase(normalizeEnv(process.env), tab)); }
  catch (e) { console.error(e); return json(e.status || 500, { error: e.status === 400 ? 'Unknown report.' : 'Report data is unavailable right now.' }); }
};
export const config = { path: '/api/report' };
