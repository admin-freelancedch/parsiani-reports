// Read settings. Accepts either naming:
//   SUPABASE_URL or SUPABASE_PROJECT_ID (-> https://<id>.supabase.co)
//   SUPABASE_SERVICE_KEY or SUPABASE_SERVICE_ROLE_KEY
import fs from 'node:fs';
export function normalizeEnv(e) {
  const out = { ...e };
  if (!out.SUPABASE_URL && out.SUPABASE_PROJECT_ID) out.SUPABASE_URL = `https://${out.SUPABASE_PROJECT_ID}.supabase.co`;
  if (!out.SUPABASE_SERVICE_KEY && out.SUPABASE_SERVICE_ROLE_KEY) out.SUPABASE_SERVICE_KEY = out.SUPABASE_SERVICE_ROLE_KEY;
  return out;
}
// For local scripts: KEY=VALUE lines from a .env file (process.env wins).
export function loadEnv(file) {
  const out = {};
  if (file && fs.existsSync(file)) for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/); if (m) out[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
  return normalizeEnv({ ...out, ...Object.fromEntries(Object.entries(process.env).filter(([k]) => /^(GHL_|SUPABASE_|REPORT_)/.test(k))) });
}
