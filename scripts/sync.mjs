// Run a GHL -> Supabase sync from this machine.
// Usage: node scripts/sync.mjs [envFile=.env]
import { loadEnv } from '../lib/env.mjs';
import { runSync } from '../lib/sync.mjs';
const env = loadEnv(process.argv[2] || '.env');
for (const k of ['GHL_API_TOKEN', 'GHL_LOCATION_ID', 'SUPABASE_URL', 'SUPABASE_SERVICE_KEY']) if (!env[k]) { console.error(`Missing ${k}`); process.exit(1); }
await runSync(env);
