// GHL -> Supabase. Stores slim rows for opportunities, contacts, AGENT records and users,
// then saves one pre-computed report per tab in report_snapshots.
// Rows deleted in GHL are removed only when that table's pull was complete.
import { fetchAll } from './ghl.mjs';
import { supabase } from './supabase.mjs';
import { opportunityRow, contactRow, agentRow } from './transform.mjs';
import { buildOpportunityReport } from './report-opportunities.mjs';
import { buildContactReport } from './report-contacts.mjs';
import { buildAgentReport } from './report-agents.mjs';

export async function runSync(env, log = console.log) {
  const db = supabase({ url: env.SUPABASE_URL, key: env.SUPABASE_SERVICE_KEY });
  const run = await db.insert('sync_runs', { started_at: new Date().toISOString() });
  try {
    const g = await fetchAll({ token: env.GHL_API_TOKEN, locationId: env.GHL_LOCATION_ID }, m => log('GHL ' + m));
    const stamp = new Date().toISOString();
    const opportunities = g.opps.rows.map(opportunityRow);
    const contacts = g.contacts.rows.map(contactRow);
    const agents = g.agents.rows.map(agentRow);

    const tables = [
      ['pipelines', g.pipelines, true],
      ['opportunities', opportunities, g.opps.complete],
      ['users', g.users, true],
      ['contacts', contacts, g.contacts.complete],
      ['agent_records', agents, g.agents.complete],
    ];
    const cleanup = [];
    for (const [t, rows, complete] of tables) {
      await db.upsert(t, rows.map(r => ({ ...r, synced_at: stamp })));
      if (complete) await db.remove(t, `synced_at=lt.${encodeURIComponent(stamp)}`); else cleanup.push(`${t} skipped`);
      log(`Supabase ${t}: ${rows.length}${complete ? '' : ' (incomplete pull - old rows kept)'}`);
    }

    const agentLinkedContacts = new Set(g.agents.rows.flatMap(r => (r.relations || []).filter(x => x.objectKey === 'contact').map(x => x.recordId))).size;
    const lastSync = new Date().toISOString();
    const snapshots = [
      { tab: 'opportunities', data: { ...buildOpportunityReport({ pipelines: g.pipelines, opportunities }), lastSync } },
      { tab: 'contacts', data: { ...buildContactReport({ contacts, users: g.users, opportunities, agentLinkedContacts }), lastSync } },
      { tab: 'agents', data: { ...buildAgentReport({ records: agents }), lastSync } },
    ].map(s => ({ ...s, created_at: lastSync }));
    await db.upsert('report_snapshots', snapshots, 'tab');
    log('Supabase report_snapshots: ' + snapshots.map(s => s.tab).join(', '));

    await db.update('sync_runs', `id=eq.${run.id}`, {
      finished_at: new Date().toISOString(), ok: true, pipelines: g.pipelines.length, opportunities: opportunities.length,
      note: `contacts ${contacts.length}, agent records ${agents.length}${cleanup.length ? '; ' + cleanup.join(', ') : ''}`,
    });
    return { ok: true };
  } catch (e) {
    await db.update('sync_runs', `id=eq.${run.id}`, { finished_at: new Date().toISOString(), ok: false, note: String(e.message).slice(0, 500) }).catch(() => {});
    throw e;
  }
}
