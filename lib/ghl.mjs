// Pull data from the GHL API (v2): pipelines, opportunities, contacts, AGENT custom object records, users.
const BASE = 'https://services.leadconnectorhq.com';

async function call(path, token, { method = 'GET', body } = {}) {
  for (let i = 0; i < 6; i++) {
    try {
      const r = await fetch(BASE + path, {
        method, body: body && JSON.stringify(body),
        headers: { Authorization: `Bearer ${token}`, Version: '2021-07-28', Accept: 'application/json', 'Content-Type': 'application/json' },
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

export async function fetchPipelines({ token, locationId }) {
  const pl = await call(`/opportunities/pipelines?locationId=${locationId}`, token);
  return (pl.pipelines || []).map(p => ({
    id: p.id, name: p.name,
    stages: (p.stages || []).map((s, i) => ({ id: s.id, name: s.name, position: s.position ?? i })),
  }));
}

export async function fetchOpportunities({ token, locationId }) {
  const out = []; let total = null;
  for (let page = 1; page < 1000; page++) {
    const r = await call(`/opportunities/search?location_id=${locationId}&limit=100&page=${page}`, token);
    if (total === null) total = r.meta?.total ?? null;
    const o = r.opportunities || []; out.push(...o);
    if (o.length < 100) break;
  }
  return { rows: out, complete: total === null || out.length >= total, total };
}

export async function fetchContacts({ token, locationId }) {
  const out = []; let total = null, searchAfter;
  for (let n = 0; n < 1000; n++) {
    const r = await call('/contacts/search', token, { method: 'POST', body: { locationId, pageLimit: 500, ...(searchAfter ? { searchAfter } : { page: 1 }) } });
    if (total === null) total = r.total ?? null;
    const c = r.contacts || []; out.push(...c);
    if (c.length < 500) break; searchAfter = c[c.length - 1].searchAfter;
  }
  return { rows: out, complete: total === null || out.length >= total, total };
}

export async function fetchObjectRecords({ token, locationId }, objectKey) {
  const out = []; let total = null, searchAfter;
  for (let n = 0; n < 2000; n++) {
    const r = await call(`/objects/${objectKey}/records/search`, token, { method: 'POST', body: { locationId, pageLimit: 100, ...(searchAfter ? { searchAfter } : { page: 1 }) } });
    if (total === null) total = r.total ?? null;
    const recs = r.records || []; out.push(...recs);
    if (recs.length < 100) break; searchAfter = recs[recs.length - 1].searchAfter;
  }
  return { rows: out, complete: total === null || out.length >= total, total };
}

export async function fetchUsers({ token, locationId }) {
  const r = await call(`/users/?locationId=${locationId}`, token);
  return (r.users || []).map(u => ({ id: u.id, name: u.name || [u.firstName, u.lastName].filter(Boolean).join(' ') || 'Unknown user' }));
}

// Everything the reports need, in one go.
export async function fetchAll(cfg, log = () => {}) {
  const pipelines = await fetchPipelines(cfg); log(`pipelines ${pipelines.length}`);
  const opps = await fetchOpportunities(cfg); log(`opportunities ${opps.rows.length}/${opps.total ?? '?'}`);
  const users = await fetchUsers(cfg); log(`users ${users.length}`);
  const contacts = await fetchContacts(cfg); log(`contacts ${contacts.rows.length}/${contacts.total ?? '?'}`);
  const agents = await fetchObjectRecords(cfg, 'custom_objects.agents'); log(`agent records ${agents.rows.length}/${agents.total ?? '?'}`);
  return { pipelines, opps, users, contacts, agents };
}
