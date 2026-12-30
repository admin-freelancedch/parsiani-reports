(() => {
  // The key is read from ?auth= on every load (the link in GHL always carries it) and stays in the URL,
  // so refreshes and GHL iframes work. sessionStorage is only a fallback and may be blocked in iframes.
  const KEY_STORE = 'parsiani-report-key';
  const store = {
    get() { try { return sessionStorage.getItem(KEY_STORE); } catch { return null; } },
    set(v) { try { sessionStorage.setItem(KEY_STORE, v); } catch {} },
    clear() { try { sessionStorage.removeItem(KEY_STORE); } catch {} },
  };
  const params = new URLSearchParams(location.search);
  const key = params.get('auth') || store.get();
  if (params.get('auth')) store.set(key);

  const TABS = ['opportunities', 'agents', 'contacts'];
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const n = v => Number(v || 0).toLocaleString('en-US');
  const usd = v => Number(v || 0).toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  const usdShort = v => { const x = Number(v || 0); return x >= 1e9 ? `$${(x / 1e9).toFixed(2)}B` : x >= 1e6 ? `$${(x / 1e6).toFixed(x >= 1e8 ? 0 : 2)}M` : usd(x); };
  const pct = (a, b) => !b ? '0%' : a && a / b < 0.001 ? '<0.1%' : `${(100 * a / b).toFixed(a && a / b < 0.01 ? 1 : 0)}%`;
  const regionNames = (() => { try { return new Intl.DisplayNames(['en'], { type: 'region' }); } catch { return null; } })();
  const country = c => { if (!/^[A-Z]{2}$/.test(c || '') || !regionNames) return c; try { return regionNames.of(c) || c; } catch { return c; } };
  const fmtDate = s => s ? new Date(s).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' }) : 'unknown';
  const monthLabel = m => new Date(m + '-01T00:00:00Z').toLocaleString('en-US', { month: 'short', timeZone: 'UTC' });
  const monthLong = m => new Date(m + '-01T00:00:00Z').toLocaleString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });

  // ---------- Tooltip ----------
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

  // ---------- Building blocks ----------
  // Horizontal bars. rows: [{name, count, value?}]
  function hbars(rows, total, { unit = 'opportunities', showValue = false, showPct = false } = {}) {
    if (!rows.length) return '<p class="msg">Nothing to show.</p>';
    const max = Math.max(1, ...rows.map(r => r.count));
    return `<div class="hbars">${rows.map(r => {
      const t = `<b>${esc(r.name)}</b><br>${n(r.count)} ${unit}${total ? ` (${pct(r.count, total)})` : ''}${showValue && r.value ? `<br>Value: ${usd(r.value)}` : ''}`;
      return `<div class="name ${r.count ? '' : 'zero'}" title="${esc(r.name)}">${esc(r.name)}</div>
        <div class="barcell" tabindex="0" aria-label="${esc(r.name)}: ${n(r.count)}" data-tip="${esc(t)}">
          ${r.count ? `<div class="bar" style="width:${Math.max(0.6, 100 * r.count / max) * 0.8}%"></div>` : ''}
          <span class="num">${n(r.count)}${showPct && total ? ` <span class="pct">· ${pct(r.count, total)}</span>` : ''}</span></div>`;
    }).join('')}</div>`;
  }
  // Monthly columns. rows: [{month:'YYYY-MM', count}]
  function columns(rows, unit) {
    const max = Math.max(1, ...rows.map(m => m.count));
    return `<div class="cols">${rows.map(m => `<div class="col" tabindex="0" aria-label="${monthLong(m.month)}: ${n(m.count)}" data-tip="<b>${monthLong(m.month)}</b><br>${n(m.count)} ${unit}">
        ${m.count ? `<span class="cap" style="bottom:${100 * m.count / max * 0.9}%">${n(m.count)}</span><div class="colbar" style="height:${Math.max(1, 100 * m.count / max * 0.9)}%"></div>` : ''}</div>`).join('')}</div>
      <div class="xlabels">${rows.map((m, i) => `<span>${monthLabel(m.month)}${i === 0 || m.month.endsWith('-01') ? ` '${m.month.slice(2, 4)}` : ''}</span>`).join('')}</div>`;
  }
  function table(head, rows) {
    return `<table><thead><tr>${head.map((h, i) => `<th class="${i ? 'r' : ''}">${esc(h)}</th>`).join('')}</tr></thead>
      <tbody>${rows.map(r => `<tr>${r.map((c, i) => `<td class="${i ? 'r' : ''}">${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  }
  const countTable = (label, rows, total) => table([label, 'Count', 'Share'], rows.map(r => [r.name, n(r.count), pct(r.count, total)]));
  function card(id, title, note, chart, tbl, { span = false, controls = '' } = {}) {
    return `<section class="card ${span ? 'span2' : ''}" id="${id}">
      <div class="card-head"><div><h2>${esc(title)}</h2>${note ? `<p class="note">${note}</p>` : ''}</div>
      <div class="controls">${controls}<button class="toggle" type="button" data-toggle="${id}" aria-pressed="false">Table</button></div></div>
      <div class="chart-view">${chart}</div><div class="table-view" hidden>${tbl}</div></section>`;
  }
  const tiles = list => `<div class="tiles">${list.map(([l, v, h]) => `<div class="tile"><div class="label">${esc(l)}</div><div class="value">${v}</div><div class="hint">${h}</div></div>`).join('')}</div>`;
  const section = t => `<h3 class="section-title">${esc(t)}</h3>`;
  function bindToggles(root) {
    root.querySelectorAll('[data-toggle]').forEach(b => b.addEventListener('click', () => {
      const c = b.closest('.card'), on = b.getAttribute('aria-pressed') !== 'true';
      b.setAttribute('aria-pressed', on); b.textContent = on ? 'Chart' : 'Table';
      c.querySelector('.chart-view').hidden = on; c.querySelector('.table-view').hidden = !on;
    }));
  }

  // ---------- Opportunities ----------
  function stageCard(r, pid) {
    const p = r.pipelines.find(x => x.id === pid) || r.pipelines[0];
    const opts = r.pipelines.map(x => `<option value="${esc(x.id)}" ${x.id === p.id ? 'selected' : ''}>${esc(x.name)} (${n(x.count)})</option>`).join('');
    const note = `${n(p.count)} opportunities · ${n(p.open)} open · ${n(p.won)} won · ${n(p.lost)} lost${p.value ? ` · ${usd(p.value)} value` : ''}`;
    return card('stages', 'Stages in pipeline', note,
      p.count ? hbars(p.stages, p.count, { showValue: true }) : '<p class="msg">No opportunities in this pipeline.</p>',
      table(['Stage', 'Opportunities', 'Value'], p.stages.map(s => [s.name, n(s.count), usd(s.value)])),
      { span: true, controls: `<label class="note" for="pipeSel">Pipeline</label><select id="pipeSel">${opts}</select>` });
  }
  function renderOpportunities(r, root) {
    const T = r.totals;
    const openCount = r.stageAge.reduce((s, x) => s + x.count, 0);
    root.innerHTML = tiles([
      ['Total opportunities', n(T.count), `${T.pipelinesInUse} of ${T.pipelines} pipelines in use`],
      ['Open', n(T.open), pct(T.open, T.count) + ' of total'],
      ['Won', n(T.won), `${usd(T.wonValue)} won value · ${n(T.lost)} lost`],
      ['Open pipeline value', usd(T.openValue), T.openValue ? 'from values entered' : 'no values entered on open deals'],
      ['New in last 30 days', n(T.new30), 'opportunities created'],
    ]) + `<div class="grid">
      ${card('pipes', 'Opportunities by pipeline', 'All statuses', hbars(r.pipelines, T.count, { showValue: true }),
        table(['Pipeline', 'Total', 'Open', 'Won', 'Lost', 'Value'], r.pipelines.map(p => [p.name, n(p.count), n(p.open), n(p.won), n(p.lost), usd(p.value)])), { span: true })}
      <div class="span2" id="stageWrap">${stageCard(r, r.pipelines[0]?.id)}</div>
      ${card('months', 'New opportunities per month', 'Last 12 months, by date created', columns(r.byMonth, 'new opportunities'),
        table(['Month', 'New opportunities'], r.byMonth.map(m => [monthLong(m.month), n(m.count)])))}
      ${card('age', 'Open opportunities: time in current stage', `${n(openCount)} open opportunities`, hbars(r.stageAge, openCount),
        countTable('Time in stage', r.stageAge, openCount))}
      ${card('src', 'Opportunities by source', '', hbars(r.sources.slice(0, 10), T.count), countTable('Source', r.sources, T.count), { span: true })}
    </div>`;
    const wire = () => {
      const s = $('#pipeSel');
      s.addEventListener('change', () => { const w = $('#stageWrap'); w.innerHTML = stageCard(r, s.value); bindTips(w); bindToggles(w); wire(); $('#pipeSel').focus(); });
    };
    wire();
  }

  // ---------- Agents (AGENT custom object) ----------
  function renderAgents(r, root) {
    const T = r.totals, D = r.deals;
    const yearRows = D.byYear;
    root.innerHTML = tiles([
      ['Agent records', n(T.records), `${n(T.uniqueAgents)} unique agents (by email)`],
      ['Duplicate records', n(T.duplicateRecords), 'repeat an agent already listed'],
      ['Brokerages', n(T.brokerages), `${n(r.brokeragesWithVariants)} written more than one way`],
      ['Units sold', n(T.units), `from ${n(T.dealRecords)} deal records`],
      ['Sales volume', usdShort(T.volume), `avg ${usdShort(T.avgPrice)} per unit`],
    ]) + `<div class="grid">
      ${section('Agent directory')}
      ${card('brok', 'Top brokerages by number of agents', 'Unique agents (by email). Spelling variants grouped, e.g. "EXP Realty" and "Exp Realty LLC".',
        hbars(r.brokerages, T.uniqueAgents, { unit: 'agents' }),
        table(['Brokerage', 'Agents', 'Records', 'Deal records', 'Spellings'], r.brokerages.map(b => [b.name, n(b.count), n(b.records), n(b.deals), n(b.spellings)])), { span: true })}
      ${card('dup', 'How often each agent appears', `${n(T.uniqueAgents)} agents with an email`, hbars(r.duplicates, T.uniqueAgents, { unit: 'agents', showPct: true }),
        countTable('Records per agent', r.duplicates, T.uniqueAgents))}
      ${card('dq', 'Fields filled in', `Out of ${n(T.records)} records`, hbars(r.dataQuality, T.records, { unit: 'records', showPct: true }),
        countTable('Field', r.dataQuality, T.records))}
      ${card('amonth', 'Records added per month', 'Last 14 months, by date created', columns(r.recordsAddedByMonth, 'records added'),
        table(['Month', 'Records added'], r.recordsAddedByMonth.map(m => [monthLong(m.month), n(m.count)])))}
      ${card('aby', 'How records were created', '', hbars(r.addedBy, T.records, { unit: 'records', showPct: true }), countTable('Created by', r.addedBy, T.records))}

      ${section('Aria Reserve deals')}
      ${card('bld', 'Units by building', `${n(T.units)} units · each unit counted once (${n(T.dealRecords)} deal records)`,
        hbars(D.buildings, T.units, { unit: 'units', showValue: true }),
        table(['Building', 'Units', 'Volume'], D.buildings.map(b => [b.name, n(b.count), usd(b.value)])))}
      ${card('yr', 'Units by contract year', 'By reservation / contract date',
        hbars(yearRows, T.units, { unit: 'units', showValue: true }),
        table(['Year', 'Units', 'Volume'], yearRows.map(y => [y.name, n(y.count), usd(y.value)])))}
      ${card('sp', 'Units by Parsiani salesperson', `A unit can credit more than one salesperson · ${n(D.unitsNoSalesperson)} units have none`,
        hbars(D.salespeople, 0, { unit: 'units' }), table(['Salesperson', 'Units'], D.salespeople.map(s => [s.name, n(s.count)])))}
      ${card('ct', 'Contract type', '', hbars(D.contractTypes, T.units, { unit: 'units', showPct: true }), countTable('Contract type', D.contractTypes, T.units))}
      ${card('cb', 'Top co-broker companies', 'By units sold', hbars(D.coBrokers, T.units, { unit: 'units', showValue: true }),
        table(['Company', 'Units', 'Volume'], D.coBrokers.map(c => [c.name, n(c.count), usd(c.value)])))}
      ${card('ta', 'Top agents', 'By units sold', hbars(D.agents, T.units, { unit: 'units', showValue: true }),
        table(['Agent', 'Units', 'Volume'], D.agents.map(c => [c.name, n(c.count), usd(c.value)])))}
    </div>
    <p class="foot">Sales volume counts each building + unit once (the furthest-along contract). Counting every deal record instead gives ${usdShort(T.volumeAllRecords)}.</p>`;
  }

  // ---------- Contacts ----------
  function renderContacts(r, root) {
    const T = r.totals, N = T.count;
    const tagLimit = 15;
    r = { ...r, countries: r.countries.map(c => ({ ...c, name: country(c.name) })) };
    root.innerHTML = tiles([
      ['Total contacts', n(N), `${n(T.new30)} added in last 30 days`],
      ['Can be contacted', n(r.dnd[0].count), `${pct(r.dnd[0].count, N)} not on DND`],
      ['On DND', n(T.workflowDnd + T.optOut), `${n(T.optOut)} opted out themselves`],
      ['With an opportunity', n(T.withOpportunity), pct(T.withOpportunity, N) + ' of contacts'],
      ['Active in last 90 days', n(T.active90), 'any recorded activity'],
    ]) + `<div class="grid">
      ${card('cmonth', 'Contacts added per month', 'Last 13 months, by date added', columns(r.byMonth, 'contacts added'),
        table(['Month', 'Contacts added'], r.byMonth.map(m => [monthLong(m.month), n(m.count)])), { span: true })}
      ${card('dnd', 'Do Not Disturb status', 'Workflow DND was set by the "DND - Enable" automation, not by the contact', hbars(r.dnd, N, { unit: 'contacts', showPct: true }),
        countTable('Status', r.dnd, N))}
      ${card('info', 'Email and phone', `${n(T.reachable)} contacts have at least one`, hbars(r.contactInfo, N, { unit: 'contacts', showPct: true }),
        countTable('Contact info', r.contactInfo, N))}
      ${card('tags', 'Top tags', `${n(T.tags)} tags in use · ${n(T.tagged)} contacts have at least one tag. Table lists every tag.`,
        hbars(r.tags.slice(0, tagLimit), N, { unit: 'contacts', showPct: true }), countTable('Tag', r.tags, N), { span: true })}
      ${card('act', 'Last activity', 'Most recent recorded activity on the contact', hbars(r.lastActivity, N, { unit: 'contacts', showPct: true }),
        countTable('Last activity', r.lastActivity, N))}
      ${card('other', 'Other fields filled in', `Out of ${n(N)} contacts`, hbars(r.otherFields, N, { unit: 'contacts', showPct: true }),
        countTable('Field', r.otherFields, N))}
      ${card('added', 'How contacts were added', '', hbars(r.addedBy, N, { unit: 'contacts', showPct: true }), countTable('Added by', r.addedBy, N))}
      ${card('type', 'Leads and customers', '', hbars(r.type, N, { unit: 'contacts', showPct: true }), countTable('Type', r.type, N))}
      ${card('ctry', 'Country', '', hbars(r.countries, N, { unit: 'contacts', showPct: true }), countTable('Country', r.countries, N))}
      ${card('st', 'State / region', `Only ${n(r.states.reduce((s, x) => s + x.count, 0))} contacts have one`, hbars(r.states, N, { unit: 'contacts' }),
        countTable('State', r.states, N))}
    </div>`;
  }

  // ---------- Tabs + loading ----------
  const RENDER = { opportunities: renderOpportunities, agents: renderAgents, contacts: renderContacts };
  const cache = {};
  const content = $('#content');
  const deny = msg => { $('#asof').textContent = ''; $('#tabs').hidden = true; content.innerHTML = `<p class="msg">${msg}</p>`; };

  async function show(tab) {
    if (!TABS.includes(tab)) tab = 'opportunities';
    document.querySelectorAll('#tabs [role=tab]').forEach(b => {
      const on = b.dataset.tab === tab; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1;
    });
    content.setAttribute('aria-labelledby', 'tab-' + tab);
    hideTip();
    if (!cache[tab]) {
      content.innerHTML = '<p class="msg">Loading report…</p>';
      try {
        const res = await fetch(`/api/report?tab=${tab}`, { headers: { 'x-report-key': key }, cache: 'no-store' });
        if (res.status === 401) { store.clear(); return deny('Access denied. The link is missing the correct access key.'); }
        if (!res.ok) throw new Error(res.status);
        cache[tab] = await res.json();
      } catch { content.innerHTML = '<p class="msg">The report could not be loaded. Please try again in a moment.</p>'; return; }
    }
    const r = cache[tab];
    $('#tabs').hidden = false;
    $('#asof').textContent = `Data as of ${fmtDate(r.lastSync || r.generatedAt)}`;
    RENDER[tab](r, content);
    bindTips(content); bindToggles(content);
  }

  const current = () => (location.hash || '').slice(1);
  document.querySelectorAll('#tabs [role=tab]').forEach(b => b.addEventListener('click', () => {
    if (current() === b.dataset.tab) return show(b.dataset.tab);
    history.replaceState(null, '', location.pathname + location.search + '#' + b.dataset.tab); show(b.dataset.tab);
  }));
  $('#tabs').addEventListener('keydown', e => {
    if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    const i = TABS.indexOf(current() || 'opportunities'), next = TABS[(i + (e.key === 'ArrowRight' ? 1 : TABS.length - 1)) % TABS.length];
    history.replaceState(null, '', location.pathname + location.search + '#' + next); show(next).then(() => $('#tab-' + next).focus());
  });
  window.addEventListener('hashchange', () => show(current()));

  if (!key) deny('Access denied. Open this report from the link in GoHighLevel.');
  else show(current());
})();
