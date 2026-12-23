// AI Run Calculator: interface. Needs src/engine.js (window.AIRun) and the markup in src/calculator.html.
(function () {
  'use strict';
  const app = document.getElementById('arc-app');
  if (!app || !window.AIRun) return;
  const E = window.AIRun;
  const $ = s => app.querySelector(s);
  const COL = { c: 'var(--arc-c)', n: 'var(--arc-n)', w: 'var(--arc-w)' };
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const now = new Date(), nx = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  const startDefault = `${nx.getFullYear()}-${String(nx.getMonth() + 1).padStart(2, '0')}`;
  let S = Object.assign(E.defaults(), { start: startDefault, sel: 0 });

  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const cur = () => S.setups[S.sel];
  const ref = p => {
    const a = p.split('.'), head = a.shift();
    let o = head === 's' ? cur() : head === 'w' ? S.workload : head === 'r' ? S.roi : S.scenarios;
    for (let i = 0; i < a.length - 1; i++) o = o[a[i]];
    return [o, a[a.length - 1]];
  };
  const usd = (v, dp = 0) => (v < 0 ? '−$' : '$') + Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: dp, maximumFractionDigits: dp });
  const kfmt = v => (v >= 1e6 ? '$' + (v / 1e6).toFixed(v >= 1e7 ? 0 : 1) + 'M' : v >= 1e3 ? '$' + (v / 1e3).toFixed(v >= 1e4 ? 0 : 1) + 'K' : '$' + Math.round(v));
  const num = v => Math.round(v).toLocaleString('en-US');
  const mlabel = i => { const [y, m] = S.start.split('-').map(Number); const t = new Date(y, m - 1 + i, 1); return MON[t.getMonth()] + ' ' + String(t.getFullYear()).slice(2); };

  const fld = (label, path, unit, hint = '') => {
    const [o, k] = ref(path);
    return `<label class="arc-fld"><span>${label}${hint ? `<small>${hint}</small>` : ''}</span><span class="arc-in"><input type="number" inputmode="decimal" step="any" min="0" data-p="${path}" value="${esc(o[k])}">${unit ? `<em>${unit}</em>` : ''}</span></label>`;
  };
  const txt = (label, path) => {
    const [o, k] = ref(path);
    return `<label class="arc-fld arc-wide"><span>${label}</span><span class="arc-in"><input type="text" data-t="${path}" value="${esc(o[k])}"></span></label>`;
  };

  function renderWorkload() {
    $('#arc-wl').innerHTML = `<label class="arc-fld arc-wide"><span>First month</span><span class="arc-in"><input type="month" data-start="1" value="${esc(S.start)}"></span></label>` + [
      fld('Users at launch', 'w.users', 'people'), fld('User growth', 'w.growth', '% / mo'),
      fld('Requests per active user', 'w.rpd', '/ day', 'typical use'), fld('Daily cap per user', 'w.cap', '/ day', 'used by the worst case'),
      fld('Active users at launch', 'w.act0', '%'), fld('Active users at steady state', 'w.act1', '%'),
      fld('Months to steady state', 'w.ramp', 'months'), fld('Working days', 'w.days', '/ month'),
      fld('Model calls per request', 'w.calls', 'calls', 'agents and tools add calls'), fld('Input tokens per call', 'w.tin', 'tokens', 'prompt, context, history'),
      fld('Output tokens per call', 'w.tout', 'tokens'),
    ].join('');
  }

  function renderTabs() {
    $('#arc-tabs').innerHTML = S.setups.map((s, i) => `<button type="button" data-a="tab" data-i="${i}" aria-pressed="${i === S.sel}">${esc(s.name || 'Setup ' + (i + 1))}</button>`).join('') +
      (S.setups.length < 3 ? '<button type="button" class="arc-add" data-a="add">+ Add setup</button>' : '');
  }

  function renderSetup() {
    const s = cur(), isApi = s.host === 'api';
    $('#arc-ed').innerHTML = `<div class="arc-f">${txt('Setup name', 's.name')}
      <label class="arc-fld"><span>How the model runs</span><select data-h="1"><option value="api"${isApi ? ' selected' : ''}>Pay-per-token API</option><option value="gpu"${isApi ? '' : ' selected'}>Self-hosted on GPUs</option></select></label>
      ${fld('Regional price uplift', 's.uplift', '%', '0 if none')}${txt('Where it is hosted', 's.where')}
      ${isApi
        ? fld('Input price', 's.pin', '$ / 1M tok') + fld('Output price', 's.pout', '$ / 1M tok') + fld('Cached input price', 's.pcache', '$ / 1M tok') + fld('Cache hit rate', 's.hit', '%', 'share of input cached') + fld('Negotiated discount', 's.disc', '%')
        : fld('GPU rate', 's.gpu', '$ / GPU-hr') + fld('Throughput per GPU', 's.tps', 'tok / sec', 'input + output') + fld('Always-on GPUs', 's.ming', 'GPUs', 'kept running 24×7') + fld('Target GPU utilisation', 's.util', '%')}
      </div>
      <p class="arc-sub">Infrastructure around the model</p>
      ${s.fixed.map((x, i) => `<div class="arc-fx"><span class="arc-in"><input type="text" aria-label="Cost item name" data-t="s.fixed.${i}.n" value="${esc(x.n)}"></span><span class="arc-in"><input type="number" inputmode="decimal" min="0" step="any" aria-label="${esc(x.n)}, monthly cost" data-p="s.fixed.${i}.v" value="${esc(x.v)}"><em>$ / mo</em></span><button type="button" class="arc-link" data-a="rmfix" data-i="${i}" aria-label="Remove ${esc(x.n)}">Remove</button></div>`).join('')}
      <button type="button" class="arc-link" data-a="addfix">+ Add fixed cost</button>
      <div class="arc-f" style="margin-top:8px">${fld('Variable infrastructure', 's.vark', '$ / 1K req', 'queue, database, network')}</div>
      <div class="arc-row"><button type="button" class="arc-link" data-a="dup">Duplicate setup</button>${S.setups.length > 1 ? '<button type="button" class="arc-link" data-a="rm">Remove setup</button>' : ''}</div>`;
  }

  function renderScenarios() {
    const rows = [['Requests per user', 'u'], ['User growth', 'g'], ['Tokens per call', 't'], ['Cache hit rate', 'h']];
    $('#arc-sc').innerHTML = `<thead><tr><th>Multiplier</th>${E.SCENARIOS.map(x => `<th>${x.name}</th>`).join('')}</tr></thead><tbody>` +
      rows.map(([l, k]) => `<tr><td>${l}</td>${E.SCENARIOS.map(({ key, name }) => key === 'w' && k === 'u'
        ? '<td class="arc-cap">100% of cap, every user, from month 1</td>'
        : `<td><span class="arc-in"><input type="number" inputmode="decimal" step="0.05" min="0" aria-label="${l}, ${name}" data-p="sc.${key}.${k}" value="${esc(S.scenarios[key][k])}"><em>×</em></span></td>`).join('')}</tr>`).join('') + '</tbody>';
  }

  const items = (list, key, add, label) => list.map((x, i) => `<div class="arc-fx"><span class="arc-in"><input type="text" aria-label="${label} item name" data-t="r.${key}.${i}.n" value="${esc(x.n)}"></span><span class="arc-in"><input type="number" inputmode="decimal" min="0" step="any" aria-label="${esc(x.n)}, cost" data-p="r.${key}.${i}.v" value="${esc(x.v)}"><em>${key === 'impl' ? '$ once' : '$ / mo'}</em></span><button type="button" class="arc-link" data-a="rmroi" data-k="${key}" data-i="${i}" aria-label="Remove ${esc(x.n)}">Remove</button></div>`).join('') +
    `<button type="button" class="arc-link" data-a="addroi" data-k="${key}">+ Add ${add}</button>`;
  function renderRoiInputs() {
    $('#arc-roi-in').innerHTML = [
      fld('Eligible employees', 'r.staff', 'people'), fld('Hours saved per active user', 'r.hours', 'hrs / week'),
      fld('Adoption at launch', 'r.act0', '%', 'share of employees active'), fld('Target adoption', 'r.act1', '%'),
      fld('Months to target adoption', 'r.ramp', 'months'), fld('Loaded cost per hour', 'r.rate', '$ / hr', 'salary, benefits, overhead'),
      fld('Time that becomes value', 'r.real', '%', 'not every saved hour is reused'),
    ].join('');
    $('#arc-roi-cost').innerHTML = '<p class="arc-sub" style="margin-top:0">Implementation, one-time</p>' + items(S.roi.impl, 'impl', 'one-time cost', 'Implementation') +
      '<p class="arc-sub">Operations, every month</p>' + items(S.roi.ops, 'ops', 'monthly cost', 'Operations') +
      '<p class="arc-hint" style="margin-top:8px">The AI run cost (model and infrastructure) comes from the selected setup and is added on top.</p>';
  }

  const pct = v => (v == null ? 'Above 100%' : (v * 100).toFixed(v < 0.1 ? 1 : 0) + '%');
  const roiTxt = v => (v >= 0 ? '' : '−') + Math.round(Math.abs(v) * 100).toLocaleString('en-US') + '%';
  const pbTxt = m => (m == null ? 'Not in 12 months' : 'Month ' + m);
  function calcRoi() {
    const s = cur(), rows = E.roiProject(S, s, 'n'), t = E.roiSummary(rows);
    const be = E.breakEven(S, s, 'n'), beOn = E.breakEven(S, s, 'n', false);
    const w = E.roiSummary(E.roiProject(S, s, 'w'));
    $('#arc-roi-kpi').innerHTML = [
      ['arc-hero', 'Productivity-value ROI · year 1', roiTxt(t.roi), `estimated value, not cash savings<br>${usd(t.net)} net on ${usd(t.cost)} spent<br>Year 2 at the month-12 run rate: ${roiTxt(t.runRateRoi)}`],
      ['', 'Payback', pbTxt(t.payback), 'when cumulative value first covers cumulative cost, implementation included'],
      ['', 'Break-even adoption', pct(be), `share of employees who must be active all year to cover year-1 cost<br>${pct(beOn)} once implementation is paid off`],
      ['', 'Hours saved · 12 months', num(t.hours), `capacity released; worth an estimated ${usd(t.value)} at ${S.roi.real}% realisation`],
    ].map(([c, l, b, sm]) => `<div class="arc-kpi ${c}"><span>${l}</span><b${b.startsWith('−') ? ' class="arc-neg"' : ''}>${b}</b><small>${sm}</small></div>`).join('');
    const target = Math.min(100, Math.max(S.roi.act0, S.roi.act1)) / 100;
    $('#arc-roi-note').textContent = (be == null
      ? `With these inputs ${s.name} doesn't pay back in year 1 even if every employee uses it.`
      : `${s.name} breaks even in year 1 if ${pct(be)} of employees use it, against a target of ${pct(target)}${be <= target ? '' : ', so year 1 does not pay back at the target'}.`) +
      ` AI run cost is ${Math.round((t.run / Math.max(1, t.cost)) * 100)}% of year-1 cost. If the run bill hits its worst-case ceiling, year-1 productivity-value ROI is ${roiTxt(w.roi)}. Value is an estimate of time freed up; it becomes cash savings only if spending changes.`;
    const bars = [['Value created', t.value, 'var(--arc-c)'], ['Implementation', t.impl, 'var(--muted)'], ['Operations', t.ops, 'var(--muted)'], ['AI run cost', t.run, 'var(--arc-n)']];
    const bm = Math.max(1, ...bars.map(b => b[1]));
    $('#arc-roi-bars').innerHTML = '<p class="arc-sub" style="margin:14px 0 2px">12 months, normal scenario</p>' + bars.map(([l, v, c]) => `<div class="arc-bar" style="--c:${c}"><span>${l}</span><i style="width:${((v / bm) * 100).toFixed(1)}%"></i><b>${kfmt(v)}</b></div>`).join('');

    $('#arc-roi-cmp').innerHTML = `<thead><tr><th>Setup</th><th>AI run cost, normal</th><th>Total cost, normal</th>${E.SCENARIOS.map(x => `<th>Productivity-value ROI · ${x.name}</th>`).join('')}<th>Payback</th><th>Break-even adoption</th></tr></thead><tbody>` +
      S.setups.map(su => {
        const o = {}; E.SCENARIOS.forEach(({ key }) => (o[key] = E.roiSummary(E.roiProject(S, su, key))));
        return `<tr><td><b>${esc(su.name)}</b></td><td class="arc-num">${usd(o.n.run)}</td><td class="arc-num">${usd(o.n.cost)}</td>${E.SCENARIOS.map(({ key }) => `<td class="arc-num${o[key].roi < 0 ? ' arc-neg' : ''}">${key === 'n' ? '<b>' + roiTxt(o[key].roi) + '</b>' : roiTxt(o[key].roi)}</td>`).join('')}<td class="arc-num">${pbTxt(o.n.payback)}</td><td class="arc-num">${pct(E.breakEven(S, su, 'n'))}</td></tr>`;
      }).join('') + '</tbody>';
    $('#arc-roi-mt').innerHTML = `<thead><tr><th>Month</th><th>Active users</th><th>Value</th><th>Implementation</th><th>Operations</th><th>AI run cost</th><th>Net</th><th>Cumulative</th></tr></thead><tbody>` +
      rows.map((x, i) => `<tr><td>${mlabel(i)}</td><td class="arc-num">${num(x.active)}</td><td class="arc-num">${usd(x.value)}</td><td class="arc-num">${usd(x.impl)}</td><td class="arc-num">${usd(x.ops)}</td><td class="arc-num">${usd(x.run)}</td><td class="arc-num${x.net < 0 ? ' arc-neg' : ''}">${usd(x.net)}</td><td class="arc-num${x.cum < 0 ? ' arc-neg' : ''}">${usd(x.cum)}</td></tr>`).join('') +
      `<tr class="arc-tot"><td>12 months</td><td></td><td class="arc-num">${usd(t.value)}</td><td class="arc-num">${usd(t.impl)}</td><td class="arc-num">${usd(t.ops)}</td><td class="arc-num">${usd(t.run)}</td><td class="arc-num">${usd(t.net)}</td><td></td></tr></tbody>`;
  }

  let R = null, geo = null;
  function calc() {
    const s = cur();
    R = {}; E.SCENARIOS.forEach(({ key }) => (R[key] = E.project(S, s, key)));
    $('#arc-cards').innerHTML = E.SCENARIOS.map(({ key, name }) => {
      const t = E.summarise(R[key]);
      return `<div class="arc-card" style="--c:${COL[key]}"><span>${name} · 12 months</span><b>${usd(t.year)}</b><small>${usd(t.avg)} a month on average<br>${usd(t.first)} in month 1 → ${usd(t.last)} in month 12<br>${usd(t.perRequest, 4)} a request</small></div>`;
    }).join('');
    $('#arc-lg').innerHTML = E.SCENARIOS.map(({ key, name }) => `<span style="--c:${COL[key]}"><i></i>${name}</span>`).join('') + `<span>${esc(s.name)} · monthly cost, model + infrastructure</span>`;

    const all = E.compare(S);
    const lo = all.reduce((b, o, i) => (o.n.year < all[b].n.year ? i : b), 0);
    $('#arc-cmp').innerHTML = `<thead><tr><th>Setup</th>${E.SCENARIOS.map(x => `<th>${x.name}</th>`).join('')}<th>Normal, per 1K requests</th><th>Model share</th></tr></thead><tbody>` +
      S.setups.map((su, i) => {
        const o = all[i];
        return `<tr><td><b>${esc(su.name)}</b>${i === lo && S.setups.length > 1 ? '<span class="arc-tag">Lowest normal</span>' : ''}<span class="arc-meta">${su.host === 'api' ? 'API' : 'Self-hosted · ≈' + o.n.avgGpus.toFixed(1) + ' GPUs on average'} · ${esc(su.where)}</span></td>` +
          `<td class="arc-num">${usd(o.c.year)}</td><td class="arc-num"><b>${usd(o.n.year)}</b></td><td class="arc-num">${usd(o.w.year)}</td><td class="arc-num">${usd(o.n.perRequest * 1000, 2)}</td><td class="arc-num">${Math.round(o.n.modelShare * 100)}%</td></tr>`;
      }).join('') + '</tbody>';
    const ord = all.map((o, i) => [o.n.year, i]).sort((a, b) => a[0] - b[0]);
    const sel = all[S.sel];
    $('#arc-cmpn').textContent = (all.length > 1
      ? `On the normal scenario, ${S.setups[ord[0][1]].name} costs ${usd(ord[ord.length - 1][0] - ord[0][0])} less over 12 months than ${S.setups[ord[ord.length - 1][1]].name}. `
      : '') + `For ${s.name}, the worst case is ${(sel.w.year / Math.max(1, sel.n.year)).toFixed(1)}× normal.`;
    $('#arc-mt').innerHTML = `<thead><tr><th>Month</th><th>Requests, normal</th>${E.SCENARIOS.map(x => `<th>${x.name}</th>`).join('')}</tr></thead><tbody>` +
      R.n.map((x, i) => `<tr><td>${mlabel(i)}</td><td class="arc-num">${num(x.req)}</td>${E.SCENARIOS.map(({ key }) => `<td class="arc-num">${usd(R[key][i].total)}</td>`).join('')}</tr>`).join('') +
      `<tr class="arc-tot"><td>12 months</td><td class="arc-num">${num(R.n.reduce((a, x) => a + x.req, 0))}</td>${E.SCENARIOS.map(({ key }) => `<td class="arc-num">${usd(E.summarise(R[key]).year)}</td>`).join('')}</tr></tbody>`;
    calcRoi();
    draw();
  }

  const svg = $('#arc-ch'), tip = $('#arc-tip');
  function draw() {
    if (!R) return;
    const W = svg.clientWidth, H = svg.clientHeight;
    if (!W || !H) return;
    const nar = W < 520, p = { l: nar ? 44 : 56, r: nar ? 12 : 96, t: 12, b: 26 };
    let mx = Math.max(1, ...E.SCENARIOS.flatMap(({ key }) => R[key].map(x => x.total)));
    const raw = mx / 4, e = 10 ** Math.floor(Math.log10(raw)), f = raw / e; mx = 4 * e * (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10);
    const x = i => p.l + (i * (W - p.l - p.r)) / 11, y = v => H - p.b - (v / mx) * (H - p.t - p.b);
    geo = { x, p, W };
    let g = '';
    for (let i = 0; i <= 4; i++) { const v = (mx * i) / 4; g += `<line x1="${p.l}" x2="${W - p.r}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${p.l - 8}" y="${y(v) + 4}" text-anchor="end" font-size="12" fill="var(--muted)">${kfmt(v)}</text>`; }
    for (let i = 0; i < 12; i++) if (!nar || i % 2 === 0) g += `<text x="${x(i)}" y="${H - 6}" text-anchor="middle" font-size="12" fill="var(--muted)">${mlabel(i).split(' ')[0]}</text>`;
    g += E.SCENARIOS.map(({ key }) => `<path d="${R[key].map((d, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(d.total).toFixed(1)).join('')}" fill="none" stroke="${COL[key]}" stroke-width="2" stroke-linejoin="round"/>`).join('');
    if (!nar) {
      const L = E.SCENARIOS.map(({ key, name }) => ({ name, v: R[key][11].total, y: y(R[key][11].total) })).sort((a, b) => a.y - b.y);
      for (let i = 1; i < L.length; i++) if (L[i].y - L[i - 1].y < 30) L[i].y = L[i - 1].y + 30;
      g += L.map(o => `<text x="${W - p.r + 8}" y="${o.y - 2}" font-size="12" fill="var(--text)">${o.name}</text><text x="${W - p.r + 8}" y="${o.y + 12}" font-size="12" fill="var(--muted)">${kfmt(o.v)}</text>`).join('');
    }
    g += `<line class="arc-xh" y1="${p.t}" y2="${H - p.b}" stroke="var(--muted)" stroke-dasharray="3 3" visibility="hidden"/>`;
    svg.innerHTML = g;
  }
  const ro = new ResizeObserver(draw); ro.observe(svg);
  function leave() { tip.hidden = true; const xh = svg.querySelector('.arc-xh'); if (xh) xh.setAttribute('visibility', 'hidden'); }
  svg.addEventListener('pointermove', ev => {
    if (!geo || !R) return;
    const r = svg.getBoundingClientRect();
    const i = Math.round((ev.clientX - r.left - geo.p.l) / ((geo.W - geo.p.l - geo.p.r) / 11));
    if (i < 0 || i > 11) return leave();
    const xh = svg.querySelector('.arc-xh');
    xh.setAttribute('x1', geo.x(i)); xh.setAttribute('x2', geo.x(i)); xh.setAttribute('visibility', 'visible');
    tip.innerHTML = `<b>${mlabel(i)}</b><br>` + E.SCENARIOS.map(({ key, name }) => `<span style="color:${COL[key]}">●</span> ${name}: ${usd(R[key][i].total)}`).join('<br>') + `<br><small>${num(R.n[i].req)} requests, normal</small>`;
    tip.hidden = false;
    tip.style.left = Math.min(Math.max(0, geo.x(i) + 12), r.width - tip.offsetWidth) + 'px';
  });
  svg.addEventListener('pointerleave', leave);

  app.addEventListener('input', ev => {
    const t = ev.target;
    if (t.dataset.start) { if (t.value) S.start = t.value; }
    else if (t.dataset.p) { const [o, k] = ref(t.dataset.p); const v = parseFloat(t.value); o[k] = Number.isFinite(v) && v >= 0 ? v : 0; }
    else if (t.dataset.t) { const [o, k] = ref(t.dataset.t); o[k] = t.value; if (t.dataset.t === 's.name') renderTabs(); }
    else return;
    calc();
  });
  app.addEventListener('change', ev => { if (ev.target.dataset.h) { cur().host = ev.target.value; renderSetup(); calc(); } });
  app.addEventListener('click', ev => {
    const b = ev.target.closest('[data-a]'); if (!b) return;
    const a = b.dataset.a, i = +b.dataset.i;
    $('#arc-msg').textContent = '';
    if (a === 'tab') S.sel = i;
    else if (a === 'add') { const n = E.defaults().setups[1]; n.name = 'Setup ' + (S.setups.length + 1); S.setups.push(n); S.sel = S.setups.length - 1; }
    else if (a === 'dup') { if (S.setups.length >= 3) { $('#arc-msg').textContent = 'Up to three setups. Remove one to duplicate.'; return; } const c = JSON.parse(JSON.stringify(cur())); c.name += ' (copy)'; S.setups.push(c); S.sel = S.setups.length - 1; }
    else if (a === 'rm') { S.setups.splice(S.sel, 1); S.sel = Math.max(0, S.sel - 1); }
    else if (a === 'addfix') cur().fixed.push({ n: 'New item', v: 0 });
    else if (a === 'rmfix') cur().fixed.splice(i, 1);
    else if (a === 'addroi') { S.roi[b.dataset.k].push({ n: 'New item', v: 0 }); renderRoiInputs(); }
    else if (a === 'rmroi') { S.roi[b.dataset.k].splice(i, 1); renderRoiInputs(); }
    else if (a === 'reset') { S = Object.assign(E.defaults(), { start: startDefault, sel: 0 }); renderWorkload(); renderScenarios(); renderRoiInputs(); }
    else if (a === 'copy') {
      const rows = [['Setup', 'Hosting', 'Where', 'Scenario', 'Month', 'Requests', 'Model cost (USD)', 'Infrastructure (USD)', 'Total (USD)']];
      S.setups.forEach(su => E.SCENARIOS.forEach(({ key, name }) => E.project(S, su, key).forEach((x, j) =>
        rows.push([su.name, su.host === 'api' ? 'API' : 'Self-hosted', su.where, name, mlabel(j), Math.round(x.req), x.model.toFixed(2), x.infra.toFixed(2), x.total.toFixed(2)]))));
      const csv = rows.map(r => r.map(c => (/[",\n]/.test(c) ? `"${String(c).replace(/"/g, '""')}"` : c)).join(',')).join('\n');
      navigator.clipboard.writeText(csv).then(() => ($('#arc-msg').textContent = 'Copied. Paste into any spreadsheet.'), () => ($('#arc-msg').textContent = 'Your browser blocked the copy.'));
      return;
    }
    renderTabs(); renderSetup(); calc();
  });

  renderWorkload(); renderTabs(); renderSetup(); renderScenarios(); renderRoiInputs(); calc();
})();
