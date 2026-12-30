// GHL -> Supabase. Upserts pipelines + opportunities; removes opportunities deleted in GHL
// (only when the GHL pull was complete). Records each run in sync_runs.
import { fetchGhl } from './ghl.mjs';
import { supabase } from './supabase.mjs';

export async function runSync(env, log = console.log) {
  const db = supabase({ url: env.SUPABASE_URL, key: env.SUPABASE_SERVICE_KEY });
  const startedAt = new Date().toISOString();
  const run = await db.insert('sync_runs', { started_at: startedAt });
  try {
    const { pipelines, opportunities, complete, total } = await fetchGhl({ token: env.GHL_API_TOKEN, locationId: env.GHL_LOCATION_ID });
    log(`GHL: ${pipelines.length} pipelines, ${opportunities.length} opportunities (GHL total ${total ?? '?'})`);
    const stamp = new Date().toISOString();
    await db.upsert('pipelines', pipelines.map(p => ({ ...p, synced_at: stamp })));
    await db.upsert('opportunities', opportunities.map(o => ({ ...o, synced_at: stamp })));
    let removed = 'skipped (incomplete pull)';
    if (complete) {
      await db.remove('opportunities', `synced_at=lt.${encodeURIComponent(stamp)}`);
      await db.remove('pipelines', `synced_at=lt.${encodeURIComponent(stamp)}`);
      removed = 'done';
    }
    await db.update('sync_runs', `id=eq.${run.id}`, { finished_at: new Date().toISOString(), ok: true, pipelines: pipelines.length, opportunities: opportunities.length, note: `cleanup ${removed}` });
    log(`Supabase updated. Cleanup of deleted records: ${removed}`);
    return { ok: true, pipelines: pipelines.length, opportunities: opportunities.length };
  } catch (e) {
    await db.update('sync_runs', `id=eq.${run.id}`, { finished_at: new Date().toISOString(), ok: false, note: String(e.message).slice(0, 500) }).catch(() => {});
    throw e;
  }
}
