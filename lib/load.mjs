// Read a tab's saved report from Supabase.
import { supabase } from './supabase.mjs';
export const TABS = ['opportunities', 'agents', 'contacts'];
export async function reportFromSupabase(env, tab) {
  if (!TABS.includes(tab)) throw Object.assign(new Error('unknown tab'), { status: 400 });
  const db = supabase({ url: env.SUPABASE_URL, key: env.SUPABASE_SERVICE_KEY });
  const rows = await db.selectAll('report_snapshots', `select=data&tab=eq.${tab}`);
  if (!rows.length) throw Object.assign(new Error('no snapshot yet - run a sync'), { status: 503 });
  return rows[0].data;
}
