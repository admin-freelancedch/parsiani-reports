// Turn raw pipelines + opportunities into the aggregate report the page shows.
// Returns totals only - no contact names, emails or phones ever leave the server.
export function buildOpportunityReport({ pipelines, opportunities, lastSync = null }) {
  const sum = (a, f) => a.reduce((s, x) => s + (Number(f(x)) || 0), 0);
  const statusCount = list => ({
    open: list.filter(o => o.status === 'open').length,
    won: list.filter(o => o.status === 'won').length,
    lost: list.filter(o => o.status === 'lost').length,
    abandoned: list.filter(o => o.status === 'abandoned').length,
  });
  const now = Date.now(), DAY = 864e5;

  const pipes = pipelines.map(p => {
    const list = opportunities.filter(o => o.pipeline_id === p.id);
    const stages = [...(p.stages || [])].sort((a, b) => a.position - b.position).map(s => {
      const sl = list.filter(o => o.stage_id === s.id);
      return { id: s.id, name: s.name, count: sl.length, value: sum(sl, o => o.monetary_value) };
    });
    return { id: p.id, name: p.name, count: list.length, value: sum(list, o => o.monetary_value), ...statusCount(list), stages };
  }).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

  const sources = {};
  for (const o of opportunities) { const k = !o.source || ['undefined', 'null'].includes(String(o.source).trim()) ? 'Not set' : o.source; sources[k] = (sources[k] || 0) + 1; }

  // New opportunities per month, last 12 months including the current one (zero-filled).
  const months = [];
  const d = new Date(); d.setUTCDate(1);
  for (let i = 11; i >= 0; i--) { const m = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - i, 1)); months.push(m.toISOString().slice(0, 7)); }
  const byMonth = months.map(m => ({ month: m, count: opportunities.filter(o => (o.created_at || '').startsWith(m)).length }));

  const ageDays = opportunities.filter(o => o.status === 'open' && o.last_stage_change_at)
    .map(o => (now - new Date(o.last_stage_change_at).getTime()) / DAY);
  const bucket = (lo, hi) => ageDays.filter(x => x >= lo && x < hi).length;

  return {
    generatedAt: new Date().toISOString(),
    lastSync,
    totals: {
      count: opportunities.length, ...statusCount(opportunities),
      value: sum(opportunities, o => o.monetary_value),
      wonValue: sum(opportunities.filter(o => o.status === 'won'), o => o.monetary_value),
      openValue: sum(opportunities.filter(o => o.status === 'open'), o => o.monetary_value),
      new30: opportunities.filter(o => o.created_at && now - new Date(o.created_at).getTime() < 30 * DAY).length,
      pipelinesInUse: pipes.filter(p => p.count).length, pipelines: pipes.length,
    },
    pipelines: pipes,
    sources: Object.entries(sources).map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count),
    byMonth,
    stageAge: [
      { name: 'Under 7 days', count: bucket(0, 7) },
      { name: '7-30 days', count: bucket(7, 30) },
      { name: '30-90 days', count: bucket(30, 90) },
      { name: '90+ days', count: bucket(90, Infinity) },
    ],
  };
}
