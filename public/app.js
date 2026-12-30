(() => {
  // The key is read from ?auth= on every load (the link in GHL always carries it) and stays in the URL,
  // so refreshes and GHL iframes work. sessionStorage is only a fallback and may be blocked in iframes.
  const KEY_STORE = 'parsiani-report-key';
  const store = { get() { try { return sessionStorage.getItem(KEY_STORE); } catch { return null; } },
    set(v) { try { sessionStorage.setItem(KEY_STORE, v); } catch {} }, clear() { try { sessionStorage.removeItem(KEY_STORE); } catch {} } };
  const params = new URLSearchParams(location.search);
  const key = params.get('auth') || store.get();
  if (params.get('auth')) store.set(key);

  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const n = v => Number(v || 0).toLocaleString('en-US');
  const usd = v => Number(v || 0).toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  const pct = (a, b) => b ? `${(100 * a / b).toFixed(a / b < 0.01 && a ? 1 : 0)}%` : '0%';
  const fmtDate = s => s ? new Date(s).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' }) : 'unknown';
  const monthLabel = m => new Date(m + '-01T00:00:00Z').toLocaleString('en-US', { month: 'short', timeZone: 'UTC' });
  const monthLong = m => new Date(m + '-01T00:00:00Z').toLocaleString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });

  // Tooltip shared by all charts
  const tip = $('#tip');
  function showTip(el, html, ev) {
    tip.innerHTML = html; tip.hidden = false;
    const r = el.getBoundingClientRect();
    const x = ev && ev.clientX ? ev.clientX : r.left + r.width / 2, y = ev && ev.clientY ? ev.clientY : r.top;
    const w = tip.offsetWidth, h = tip.offsetHeight;
    tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, x + 12)) + 'px';
    tip.style.top = Math.max(8, y - h - 12) + 'px';
  }
  const hideTip = () => { tip.hidden = true; };
  function bindTips(root) {
    root.querySelectorAll('[data-tip]').forEach(el => {
      const html = el.getAttribute('data-tip');
      el.addEventListener('mousemove', e => showTip(el, html, e));
      el.addEventListener('mouseleave', hideTip);
      el.addEventListener('focus', () => showTip(el, html));
      el.addEventListener('blur', hideTip);
    });
  }

  // Horizontal bar chart: rows [{name, count, value?}]
  function hbars(rows, total, { showValue = false } = {}) {
    const max = Math.max(1, ...rows.map(r => r.count));
    return `<div class="hbars">${rows.map(r => {
      const t = `<b>${esc(r.name)}</b><br>${n(r.count)} opportunities (${pct(r.count, total)})${showValue && r.value ? `<br>Value: ${usd(r.value)}` : ''}`;
      return `<div class="name ${r.count ? '' : 'zero'}" title="${esc(r.name)}">${esc(r.name)}</div>
        <div class="barcell" tabindex="0" aria-label="${esc(r.name)}: ${n(r.count)}" data-tip="${esc(t)}">
          ${r.count ? `<div class="bar" style="width:${Math.max(0.6, 100 * r.count / max) * 0.86}%"></div>` : ''}
          <span class="num">${n(r.count)}</span></div>`;
    }).join('')}</div>`;
  }
  function table(head, rows) {
    return `<table><thead><tr>${head.map((h, i) => `<th class="${i ? 'r' : ''}">${esc(h)}</th>`).join('')}</tr></thead>
      <tbody>${rows.map(r => `<tr>${r.map((c, i) => `<td class="${i ? 'r' : ''}">${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  }
  // A card with a chart / table toggle
  function card(id, title, note, chart, tbl, { span = false, controls = '' } = {}) {
    return `<section class="card ${span ? 'span2' : ''}" id="${id}">
      <div class="card-head"><div><h2>${esc(title)}</h2>${note ? `<p class="note">${note}</p>` : ''}</div>
      <div class="controls">${controls}<button class="toggle" type="button" data-toggle="${id}" aria-pressed="false">Table</button></div></div>
      <div class="chart-view">${chart}</div><div class="table-view" hidden>${tbl}</div></section>`;
  }
  function bindToggles(root) {
    root.querySelectorAll('[data-toggle]').forEach(b => b.addEventListener('click', () => {
      const c = b.closest('.card'), on = b.getAttribute('aria-pressed') !== 'true';
      b.setAttribute('aria-pressed', on); b.textContent = on ? 'Chart' : 'Table';
      c.querySelector('.chart-view').hidden = on; c.querySelector('.table-view').hidden = !on;
    }));
  }

  function stageCard(r, pid) {
    const p = r.pipelines.find(x => x.id === pid) || r.pipelines[0];
    const opts = r.pipelines.map(x => `<option value="${esc(x.id)}" ${x.id === p.id ? 'selected' : ''}>${esc(x.name)} (${n(x.count)})</option>`).join('');
    const note = `${n(p.count)} opportunities · ${n(p.open)} open · ${n(p.won)} won · ${n(p.lost)} lost${p.value ? ` · ${usd(p.value)} value` : ''}`;
    return card('stages', 'Stages in pipeline', note,
      p.count ? hbars(p.stages, p.count, { showValue: true }) : '<p class="msg">No opportunities in this pipeline.</p>',
      table(['Stage', 'Opportunities', 'Value'], p.stages.map(s => [s.name, n(s.count), usd(s.value)])),
      { span: true, controls: `<label class="note" for="pipeSel">Pipeline</label><select id="pipeSel">${opts}</select>` });
  }

  function render(r) {
    const T = r.totals;
    $('#asof').textContent = `Data as of ${fmtDate(r.lastSync || r.generatedAt)}`;
    const tiles = [
      ['Total opportunities', n(T.count), `${T.pipelinesInUse} of ${T.pipelines} pipelines in use`],
      ['Open', n(T.open), pct(T.open, T.count) + ' of total'],
      ['Won', n(T.won), `${usd(T.wonValue)} won value · ${n(T.lost)} lost`],
      ['Open pipeline value', usd(T.openValue), T.openValue ? 'from values entered' : 'no values entered on open deals'],
      ['New in last 30 days', n(T.new30), 'opportunities created'],
    ];
    const months = r.byMonth, mMax = Math.max(1, ...months.map(m => m.count));
    const monthChart = `<div class="cols">${months.map(m => `<div class="col" tabindex="0" aria-label="${monthLong(m.month)}: ${n(m.count)}" data-tip="<b>${monthLong(m.month)}</b><br>${n(m.count)} new opportunities">
        ${m.count ? `<span class="cap" style="bottom:${100 * m.count / mMax * 0.9}%">${n(m.count)}</span><div class="colbar" style="height:${Math.max(1, 100 * m.count / mMax * 0.9)}%"></div>` : ''}</div>`).join('')}</div>
      <div class="xlabels">${months.map(m => `<span>${monthLabel(m.month)}</span>`).join('')}</div>`;
    const openCount = r.stageAge.reduce((s, x) => s + x.count, 0);
    const html = `
      <div class="tiles">${tiles.map(([l, v, h]) => `<div class="tile"><div class="label">${l}</div><div class="value">${v}</div><div class="hint">${h}</div></div>`).join('')}</div>
      <div class="grid">
        ${card('pipes', 'Opportunities by pipeline', 'All statuses', hbars(r.pipelines, T.count, { showValue: true }),
          table(['Pipeline', 'Total', 'Open', 'Won', 'Lost', 'Value'], r.pipelines.map(p => [p.name, n(p.count), n(p.open), n(p.won), n(p.lost), usd(p.value)])), { span: true })}
        <div class="span2" id="stageWrap">${stageCard(r, r.pipelines[0]?.id)}</div>
        ${card('months', 'New opportunities per month', 'Last 12 months, by date created', monthChart,
          table(['Month', 'New opportunities'], months.map(m => [monthLong(m.month), n(m.count)])))}
        ${card('age', 'Open opportunities: time in current stage', `${n(openCount)} open opportunities`, hbars(r.stageAge, openCount),
          table(['Time in stage', 'Open opportunities'], r.stageAge.map(a => [a.name, n(a.count)])))}
        ${card('src', 'Opportunities by source', '', hbars(r.sources.slice(0, 10), T.count),
          table(['Source', 'Opportunities'], r.sources.map(s => [s.name, n(s.count)])), { span: true })}
      </div>
      <p class="foot">Totals only - no contact details are shown. Source: GoHighLevel opportunities.</p>`;
    const c = $('#content'); c.innerHTML = html; bindTips(c); bindToggles(c);
    const wire = () => { const s = $('#pipeSel'); s.addEventListener('change', () => { const w = $('#stageWrap'); w.innerHTML = stageCard(r, s.value); bindTips(w); bindToggles(w); wire(); $('#pipeSel').focus(); }); };
    wire();
  }

  async function load() {
    if (!key) { $('#asof').textContent = ''; $('#content').innerHTML = '<p class="msg">Access denied. Open this report from the link in GoHighLevel.</p>'; return; }
    try {
      const res = await fetch('/api/report', { headers: { 'x-report-key': key }, cache: 'no-store' });
      if (res.status === 401) { store.clear(); $('#asof').textContent = ''; $('#content').innerHTML = '<p class="msg">Access denied. The link is missing the correct access key.</p>'; return; }
      if (!res.ok) throw new Error(res.status);
      render(await res.json());
    } catch (e) { $('#asof').textContent = ''; $('#content').innerHTML = '<p class="msg">The report could not be loaded. Please try again in a moment.</p>'; }
  }
  load();
})();
