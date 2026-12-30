// Load report data from Supabase.
import { supabase } from './supabase.mjs';
import { buildReport } from './report.mjs';
export async function reportFromSupabase(env) {
  const db = supabase({ url: env.SUPABASE_URL, key: env.SUPABASE_SERVICE_KEY });
  const [pipelines, opportunities, runs] = await Promise.all([
    db.selectAll('pipelines', 'select=id,name,stages'),
    db.selectAll('opportunities', 'select=id,pipeline_id,stage_id,status,source,monetary_value,created_at,last_stage_change_at'),
    db.selectAll('sync_runs', 'select=finished_at&ok=eq.true&order=finished_at.desc&limit=1'),
  ]);
  return buildReport({ pipelines, opportunities, lastSync: runs[0]?.finished_at || null });
}
