// Contacts tab. Totals only.
import { DAY, countBy, ranked, monthSeries } from './report-common.mjs';

export function buildContactReport({ contacts, users = [], opportunities = [], agentLinkedContacts = 0 }) {
  const now = Date.now(), N = contacts.length;
  const ago = d => d && now - new Date(d).getTime();
  const userName = Object.fromEntries(users.map(u => [u.id, u.name]));
  const withOpp = new Set(opportunities.map(o => o.contact_id).filter(Boolean));

  const tagCounts = new Map();
  for (const c of contacts) for (const t of c.tags || []) tagCounts.set(t, (tagCounts.get(t) || 0) + 1);

  const both = contacts.filter(c => c.has_email && c.has_phone).length;
  const emailOnly = contacts.filter(c => c.has_email && !c.has_phone).length;
  const phoneOnly = contacts.filter(c => !c.has_email && c.has_phone).length;
  const neither = N - both - emailOnly - phoneOnly;
  const dnd = countBy(contacts, c => c.dnd_status);

  const attributionLabel = { csv_import: 'CSV import', manual: 'Added by hand', calendar: 'Calendar booking', form: 'Form', survey: 'Survey', api: 'API', integration: 'Integration' };
  const STATE_KEEP = 8;
  const states = ranked(countBy(contacts.filter(c => c.state), c => c.state));
  const countries = ranked(countBy(contacts, c => c.country || 'Not set'));

  return {
    generatedAt: new Date().toISOString(),
    totals: {
      count: N,
      new30: contacts.filter(c => ago(c.date_added) < 30 * DAY).length,
      reachable: N - neither,
      emailable: contacts.filter(c => c.has_email && c.dnd_status !== 'opt_out').length,
      optOut: dnd.get('opt_out') || 0, workflowDnd: dnd.get('workflow') || 0,
      customers: contacts.filter(c => c.type === 'customer').length,
      withOpportunity: contacts.filter(c => withOpp.has(c.id)).length,
      agentLinked: agentLinkedContacts,
      active90: contacts.filter(c => c.last_activity && ago(c.last_activity) < 90 * DAY).length,
      tagged: contacts.filter(c => (c.tags || []).length).length,
      tags: tagCounts.size,
    },
    byMonth: monthSeries(contacts, c => c.date_added, 13),
    contactInfo: [
      { name: 'Email and phone', count: both }, { name: 'Email only', count: emailOnly },
      { name: 'Phone only', count: phoneOnly }, { name: 'Neither', count: neither },
    ],
    otherFields: [
      { name: 'Company name', count: contacts.filter(c => c.has_company).length },
      { name: 'City / state / address', count: contacts.filter(c => c.has_address).length },
      { name: 'Source', count: contacts.filter(c => c.source).length },
      { name: 'Assigned to a user', count: contacts.filter(c => c.assigned_to).length },
      { name: 'Any activity recorded', count: contacts.filter(c => c.last_activity).length },
    ],
    dnd: [
      { name: 'Can be contacted', count: dnd.get('none') || 0 },
      { name: 'DND - set by workflow', count: dnd.get('workflow') || 0 },
      { name: 'DND - contact opted out', count: dnd.get('opt_out') || 0 },
    ],
    type: ranked(countBy(contacts, c => c.type === 'customer' ? 'Customer' : 'Lead')),
    addedBy: ranked(countBy(contacts, c => attributionLabel[c.attribution] || (c.attribution ? c.attribution : 'Unknown'))),
    lastActivity: [
      { name: 'Last 30 days', count: contacts.filter(c => c.last_activity && ago(c.last_activity) < 30 * DAY).length },
      { name: '30-90 days ago', count: contacts.filter(c => c.last_activity && ago(c.last_activity) >= 30 * DAY && ago(c.last_activity) < 90 * DAY).length },
      { name: '90-365 days ago', count: contacts.filter(c => c.last_activity && ago(c.last_activity) >= 90 * DAY && ago(c.last_activity) < 365 * DAY).length },
      { name: 'Over a year ago', count: contacts.filter(c => c.last_activity && ago(c.last_activity) >= 365 * DAY).length },
      { name: 'No activity recorded', count: contacts.filter(c => !c.last_activity).length },
    ],
    tags: ranked(tagCounts),
    countries: countries.length > 8 ? [...countries.slice(0, 7), { name: 'Other', count: countries.slice(7).reduce((s, x) => s + x.count, 0) }] : countries,
    states: states.length > STATE_KEEP ? [...states.slice(0, STATE_KEEP - 1), { name: 'Other states', count: states.slice(STATE_KEEP - 1).reduce((s, x) => s + x.count, 0) }] : states,
    assigned: ranked(countBy(contacts.filter(c => c.assigned_to), c => userName[c.assigned_to] || 'Unknown user')),
  };
}
