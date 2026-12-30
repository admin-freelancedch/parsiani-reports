// Optional nightly GHL -> Supabase sync. Does nothing unless GHL_API_TOKEN and GHL_LOCATION_ID
// are set in Netlify environment variables.
import { runSync } from '../../lib/sync.mjs';
import { normalizeEnv } from '../../lib/env.mjs';
export default async () => {
  const e = normalizeEnv(process.env);
  if (!e.GHL_API_TOKEN || !e.GHL_LOCATION_ID || !e.SUPABASE_URL || !e.SUPABASE_SERVICE_KEY) { console.log('sync skipped: env not set'); return; }
  await runSync(e);
};
export const config = { schedule: '0 6 * * *' }; // 06:00 UTC daily (~1-2am Miami)
