// Turn raw GHL records into the slim rows stored in Supabase.
// Contacts: no names, emails, phones or addresses - only flags and categories.
// Agent records: agent email is stored only as a SHA-256 fingerprint (for counting unique agents).
import { createHash } from 'node:crypto';

const filled = v => v !== undefined && v !== null && String(v).trim() !== '';
const sha = s => createHash('sha256').update(s).digest('hex').slice(0, 32);

export function opportunityRow(x) {
  return {
    id: x.id, pipeline_id: x.pipelineId || null, stage_id: x.pipelineStageId || null, contact_id: x.contactId || null,
    status: x.status || null, source: x.source || null, monetary_value: x.monetaryValue || 0, assigned_to: x.assignedTo || null,
    created_at: x.createdAt || null, updated_at: x.updatedAt || null,
    last_stage_change_at: x.lastStageChangeAt || null, last_status_change_at: x.lastStatusChangeAt || null,
  };
}

export function dndStatus(c) {
  const active = Object.values(c.dndSettings || {}).filter(s => s?.status === 'active');
  if (active.some(s => !String(s.message || '').includes('workflow_'))) return 'opt_out';
  if (c.dnd || active.length) return 'workflow';
  return 'none';
}

export function contactRow(c) {
  return {
    id: c.id,
    date_added: c.dateAdded || null, date_updated: c.dateUpdated || null, last_activity: c.lastActivity ? new Date(c.lastActivity).toISOString() : null,
    type: c.type || null, source: filled(c.source) ? String(c.source).trim() : null,
    attribution: c.attributionSource?.medium || c.attributionSource?.sessionSource || null,
    has_email: filled(c.email), has_phone: filled(c.phone), has_company: filled(c.companyName) || filled(c.businessName),
    has_address: filled(c.city) || filled(c.state) || filled(c.address),
    country: filled(c.country) ? c.country : null, state: filled(c.state) ? String(c.state).trim() : null,
    assigned_to: c.assignedTo || null, tags: c.tags || [], dnd_status: dndStatus(c),
  };
}

export function parseMoney(v) {
  if (!filled(v)) return null;
  const n = parseFloat(String(v).replace(/[^0-9.]/g, ''));
  return Number.isFinite(n) ? n : null;
}
export function parseUsDate(v) {
  const iso = String(v || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})/); if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const m = String(v || '').trim().match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/);
  if (!m) return null;
  let [, mo, d, y] = m.map(Number); if (y < 100) y += 2000;
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export function agentRow(r) {
  const p = r.properties || {};
  const email = filled(p.agent_email) ? String(p.agent_email).trim().toLowerCase() : null;
  const isDeal = [p.building, p.unit, p.contract_type, p.unit_price, p.buyer].some(filled);
  return {
    id: r.id, created_at: r.createdAt || null, created_source: r.createdBy?.source || null,
    agent_name: filled(p.agent) ? String(p.agent).trim() : null,
    email_hash: email ? sha(email) : null, has_email: !!email, has_phone: filled(p.agent_phone),
    company: filled(p.company) ? String(p.company).trim() : null,
    is_deal: isDeal,
    building: filled(p.building) ? String(p.building).trim() : null,
    unit: filled(p.unit) ? String(p.unit).trim() : null,
    has_buyer: filled(p.buyer),
    contract_type: filled(p.contract_type) ? String(p.contract_type).trim() : null,
    contract_date: parseUsDate(p.rescontract_date), contract_date_raw: filled(p.rescontract_date) ? String(p.rescontract_date).trim() : null,
    unit_price: parseMoney(p.unit_price),
    commission: filled(p.commission) ? String(p.commission).trim() : null,
    salesperson: filled(p.salesperson) ? String(p.salesperson).trim() : null,
    linked_contacts: (r.relations || []).filter(x => x.objectKey === 'contact').length,
  };
}
