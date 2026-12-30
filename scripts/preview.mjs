// Local preview: serves public/ and /api/report?tab=... on http://localhost:8888
// Reads the saved reports from Supabase. Usage: node scripts/preview.mjs [envFile=.env]
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { loadEnv } from '../lib/env.mjs'; import { authorized } from '../lib/auth.mjs'; import { reportFromSupabase } from '../lib/load.mjs';
const env = loadEnv(process.argv[2] || '.env');
const key = env.REPORT_AUTH_KEY || 'parsiani2026';
const root = path.resolve('public'); const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };
http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/api/report') {
    if (!authorized(req.headers['x-report-key'], key)) { res.writeHead(401, { 'Content-Type': 'application/json' }); return res.end('{"error":"unauthorized"}'); }
    try { const d = await reportFromSupabase(env, u.searchParams.get('tab') || 'opportunities'); res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify(d)); }
    catch (e) { console.error(e.message); res.writeHead(e.status || 500, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify({ error: e.message })); }
  }
  const f = path.join(root, u.pathname === '/' ? 'index.html' : path.normalize(u.pathname));
  if (!f.startsWith(root) || !fs.existsSync(f)) { res.writeHead(404); return res.end('not found'); }
  res.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
}).listen(8888, () => console.log(`Preview: http://localhost:8888/?auth=${key}`));
