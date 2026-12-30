// Minimal Supabase (PostgREST) client using the service-role key. Server-side only.
export function supabase({ url, key }) {
  const base = url.replace(/\/$/, '') + '/rest/v1';
  const H = { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' };
  const req = async (path, opts = {}) => {
    const r = await fetch(base + path, { ...opts, headers: { ...H, ...(opts.headers || {}) }, signal: AbortSignal.timeout(60000) });
    if (!r.ok) throw new Error(`Supabase ${r.status}: ${(await r.text()).slice(0, 300)}`);
    return r.status === 204 ? null : r.headers.get('content-type')?.includes('json') ? r.json() : r.text();
  };
  return {
    async selectAll(table, query = 'select=*') {
      const out = []; const step = 1000;
      for (let from = 0; ; from += step) {
        const rows = await req(`/${table}?${query}`, { headers: { Range: `${from}-${from + step - 1}` } });
        out.push(...rows); if (rows.length < step) break;
      }
      return out;
    },
    async upsert(table, rows, conflict = 'id') {
      for (let i = 0; i < rows.length; i += 500)
        await req(`/${table}?on_conflict=${conflict}`, { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(rows.slice(i, i + 500)) });
    },
    async insert(table, row) {
      return (await req(`/${table}`, { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify(row) }))[0];
    },
    async update(table, filter, patch) { await req(`/${table}?${filter}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(patch) }); },
    async remove(table, filter) { await req(`/${table}?${filter}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } }); },
  };
}
