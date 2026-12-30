export const DAY = 864e5;
export const countBy = (rows, f) => { const m = new Map(); for (const r of rows) { const k = f(r); if (k === undefined) continue; m.set(k, (m.get(k) || 0) + 1); } return m; };
export const ranked = (map, n = Infinity) => [...map].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count || String(a.name).localeCompare(String(b.name))).slice(0, n);
// Last N calendar months (UTC), oldest first, zero-filled.
export function monthSeries(rows, dateOf, n = 12) {
  const now = new Date(), months = [];
  for (let i = n - 1; i >= 0; i--) months.push(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1)).toISOString().slice(0, 7));
  const c = countBy(rows, r => (dateOf(r) || '').slice(0, 7));
  return months.map(m => ({ month: m, count: c.get(m) || 0 }));
}
// Company names written different ways ("EXP Realty", "Exp Realty LLC") grouped under one key.
export function companyKey(name) {
  return String(name || '').toLowerCase().replace(/&/g, ' and ').replace(/[.,'"()]/g, ' ')
    .replace(/\b(llc|inc|corp|corporation|co|pa|ltd|l l c)\b/g, ' ').replace(/\s+/g, ' ').trim();
}
