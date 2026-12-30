// AGENT custom object tab. Two kinds of record live in this object:
//  - agent directory entries (agent name, email, company)
//  - deal records (building, unit, buyer, price, contract type/date, salesperson)
import { countBy, ranked, monthSeries, companyKey } from './report-common.mjs';

const sum = (a, f) => a.reduce((s, x) => s + (Number(f(x)) || 0), 0);

export function buildAgentReport({ records }) {
  const N = records.length;
  const withEmail = records.filter(r => r.email_hash);
  const emailCounts = countBy(withEmail, r => r.email_hash);
  const uniqueAgents = emailCounts.size;

  // Brokerages: group spelling variants, show the most common spelling.
  const groups = new Map();
  for (const r of records) {
    if (!r.company) continue;
    const k = companyKey(r.company); if (!k) continue;
    const g = groups.get(k) || { names: new Map(), agents: new Set(), records: 0, deals: 0 };
    g.names.set(r.company, (g.names.get(r.company) || 0) + 1);
    if (r.email_hash) g.agents.add(r.email_hash);
    g.records++; if (r.is_deal) g.deals++;
    groups.set(k, g);
  }
  const display = g => [...g.names].sort((a, b) => b[1] - a[1])[0][0];
  const brokerages = [...groups.values()].map(g => ({ name: display(g), count: g.agents.size, records: g.records, deals: g.deals, spellings: g.names.size }));

  // Deals
  const deals = records.filter(r => r.is_deal);
  const unitKey = r => r.building && r.unit ? `${r.building}|${r.unit}` : `id|${r.id}`;
  const rankType = t => ({ 'Hard Contract': 3, 'Soft Contract': 2, Reservation: 1 }[t] || 0);
  const byUnit = new Map();
  for (const d of deals) {
    const k = unitKey(d), cur = byUnit.get(k);
    if (!cur || rankType(d.contract_type) > rankType(cur.contract_type) || (rankType(d.contract_type) === rankType(cur.contract_type) && (d.contract_date || '') > (cur.contract_date || ''))) byUnit.set(k, d);
  }
  const units = [...byUnit.values()];
  const salespeople = new Map();
  for (const d of units) for (const s of String(d.salesperson || '').split(',').map(x => x.trim()).filter(Boolean)) salespeople.set(s, (salespeople.get(s) || 0) + 1);
  const unitsNoSales = units.filter(d => !String(d.salesperson || '').replace(/[,\s]/g, '')).length;

  const years = [...new Set(units.map(d => (d.contract_date || '').slice(0, 4)).filter(Boolean))].sort();
  const byYear = years.map(y => { const l = units.filter(d => (d.contract_date || '').startsWith(y)); return { name: y, count: l.length, value: sum(l, d => d.unit_price) }; });
  const noDate = units.filter(d => !d.contract_date);
  if (noDate.length) byYear.push({ name: 'No date', count: noDate.length, value: sum(noDate, d => d.unit_price) });

  const buildings = ranked(countBy(units, d => d.building || 'Not set')).map(b => ({ ...b, value: sum(units.filter(d => (d.building || 'Not set') === b.name), d => d.unit_price) }));
  const coBrokers = new Map();
  for (const d of units) { if (!d.company) continue; const k = companyKey(d.company); const g = coBrokers.get(k) || { names: new Map(), count: 0, value: 0 }; g.names.set(d.company, (g.names.get(d.company) || 0) + 1); g.count++; g.value += d.unit_price || 0; coBrokers.set(k, g); }
  const dealAgents = new Map();
  for (const d of units) { if (!d.agent_name) continue; const k = d.email_hash || d.agent_name.toLowerCase(); const g = dealAgents.get(k) || { names: new Map(), count: 0, value: 0 }; g.names.set(d.agent_name, (g.names.get(d.agent_name) || 0) + 1); g.count++; g.value += d.unit_price || 0; dealAgents.set(k, g); }
  const top = (m, n) => [...m.values()].map(g => ({ name: display(g), count: g.count, value: g.value })).sort((a, b) => b.count - a.count || b.value - a.value).slice(0, n);

  const dupCounts = [...emailCounts.values()];
  const sourceLabel = { WEB_USER: 'Added in GHL (import or by hand)', WORKFLOW_NEW: 'Created by a workflow' };

  return {
    generatedAt: new Date().toISOString(),
    totals: {
      records: N, uniqueAgents, noEmail: N - withEmail.length,
      duplicateRecords: withEmail.length - uniqueAgents,
      brokerages: groups.size,
      dealRecords: deals.length, units: units.length,
      volume: sum(units, d => d.unit_price), volumeAllRecords: sum(deals, d => d.unit_price),
      avgPrice: units.filter(d => d.unit_price).length ? sum(units, d => d.unit_price) / units.filter(d => d.unit_price).length : 0,
      linkedToContact: records.filter(r => r.linked_contacts > 0).length,
    },
    brokerages: brokerages.sort((a, b) => b.count - a.count || b.records - a.records).slice(0, 15),
    brokeragesWithVariants: brokerages.filter(b => b.spellings > 1).length,
    recordsAddedByMonth: monthSeries(records, r => r.created_at, 14),
    addedBy: ranked(countBy(records, r => sourceLabel[r.created_source] || r.created_source || 'Unknown')),
    dataQuality: [
      { name: 'Agent name', count: records.filter(r => r.agent_name).length },
      { name: 'Email', count: withEmail.length },
      { name: 'Company', count: records.filter(r => r.company).length },
      { name: 'Phone', count: records.filter(r => r.has_phone).length },
      { name: 'Linked to a contact', count: records.filter(r => r.linked_contacts > 0).length },
    ],
    duplicates: [
      { name: 'Agent appears once', count: dupCounts.filter(x => x === 1).length },
      { name: '2-3 records', count: dupCounts.filter(x => x >= 2 && x <= 3).length },
      { name: '4-10 records', count: dupCounts.filter(x => x >= 4 && x <= 10).length },
      { name: 'More than 10 records', count: dupCounts.filter(x => x > 10).length },
    ],
    deals: {
      buildings, byYear,
      contractTypes: ranked(countBy(units, d => d.contract_type || 'Not set')),
      salespeople: ranked(salespeople, 12), unitsNoSalesperson: unitsNoSales,
      coBrokers: top(coBrokers, 12), agents: top(dealAgents, 12),
      commission: ranked(countBy(units, d => d.commission || 'Not set')),
    },
  };
}
