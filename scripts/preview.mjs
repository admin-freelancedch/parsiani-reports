// Local preview: serves public/ and /api/report on http://localhost:8888
// Data comes from Supabase if SUPABASE_* are set, otherwise straight from GHL (for testing before Supabase exists).
// Usage: node scripts/preview.mjs [envFile=.env]
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { loadEnv } from '../lib/env.mjs'; import { authorized } from '../lib/auth.mjs';
import { reportFromSupabase } from '../lib/load.mjs'; import { fetchGhl } from '../lib/ghl.mjs'; import { buildReport } from '../lib/report.mjs';
const env = loadEnv(process.argv[2] || '.env');
const key = env.REPORT_AUTH_KEY || 'parsiani2026';
const root = path.resolve('public'); const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };
let cache = null;
http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/api/report') {
    if (!authorized(req.headers['x-report-key'], key)) { res.writeHead(401, { 'Content-Type': 'application/json' }); return res.end('{"error":"unauthorized"}'); }
    try {
      if (!cache || u.searchParams.has('refresh')) cache = env.SUPABASE_URL
        ? await reportFromSupabase(env)
        : buildReport({ ...(await fetchGhl({ token: env.GHL_API_TOKEN, locationId: env.GHL_LOCATION_ID })), lastSync: new Date().toISOString() });
      res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify(cache));
    } catch (e) { console.error(e); res.writeHead(500); return res.end('{"error":"failed"}'); }
  }
  const f = path.join(root, u.pathname === '/' ? 'index.html' : path.normalize(u.pathname));
  if (!f.startsWith(root) || !fs.existsSync(f)) { res.writeHead(404); return res.end('not found'); }
  res.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
}).listen(8888, () => console.log(`Preview: http://localhost:8888/?auth=${key}  (data: ${env.SUPABASE_URL ? 'Supabase' : 'GHL live'})`));
