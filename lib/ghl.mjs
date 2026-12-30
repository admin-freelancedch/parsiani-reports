// Pull pipelines + opportunities from the GHL API (v2).
const BASE = 'https://services.leadconnectorhq.com';

async function get(path, token) {
  for (let i = 0; i < 6; i++) {
    try {
      const r = await fetch(BASE + path, {
        headers: { Authorization: `Bearer ${token}`, Version: '2021-07-28', Accept: 'application/json' },
        signal: AbortSignal.timeout(60000),
      });
      if (r.status === 429 || r.status >= 500) { await new Promise(x => setTimeout(x, 2000 * (i + 1))); continue; }
      if (!r.ok) throw new Error(`GHL ${r.status} on ${path.split('?')[0]}`);
      return await r.json();
    } catch (e) {
      if (i === 5 || String(e.message).startsWith('GHL ')) throw e;
      await new Promise(x => setTimeout(x, 3000 * (i + 1)));
    }
  }
}

export async function fetchGhl({ token, locationId }) {
  const pl = await get(`/opportunities/pipelines?locationId=${locationId}`, token);
  const pipelines = (pl.pipelines || []).map(p => ({
    id: p.id, name: p.name,
    stages: (p.stages || []).map((s, i) => ({ id: s.id, name: s.name, position: s.position ?? i })),
  }));
  const opportunities = []; let total = null;
  for (let page = 1; page < 1000; page++) {
    const r = await get(`/opportunities/search?location_id=${locationId}&limit=100&page=${page}`, token);
    if (total === null) total = r.meta?.total ?? null;
    const o = r.opportunities || [];
    opportunities.push(...o.map(x => ({
      id: x.id,
      pipeline_id: x.pipelineId || null,
      stage_id: x.pipelineStageId || null,
      status: x.status || null,
      source: x.source || null,
      monetary_value: x.monetaryValue || 0,
      assigned_to: x.assignedTo || null,
      created_at: x.createdAt || null,
      updated_at: x.updatedAt || null,
      last_stage_change_at: x.lastStageChangeAt || null,
      last_status_change_at: x.lastStatusChangeAt || null,
    })));
    if (o.length < 100) break;
  }
  // Only report "complete" when we got every record GHL says exists (guards the delete step in sync).
  return { pipelines, opportunities, complete: total === null || opportunities.length >= total, total };
}
