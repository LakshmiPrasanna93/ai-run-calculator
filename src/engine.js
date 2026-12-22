// AI Run Calculator: cost engine.
// Pure functions, no DOM. Runs in the browser (window.AIRun) and in Node (module.exports).
(function (root) {
  'use strict';

  const MONTHS = 12;
  const HOURS_PER_MONTH = 730;
  const SCENARIOS = [
    { key: 'c', name: 'Conservative' },
    { key: 'n', name: 'Normal' },
    { key: 'w', name: 'Worst case' },
  ];

  const nz = v => (Number.isFinite(+v) && +v > 0 ? +v : 0);

  function defaults() {
    const fixed = () => [
      { n: 'Vector database', v: 300 },
      { n: 'Observability and evals', v: 150 },
      { n: 'Storage and logs', v: 80 },
    ];
    return {
      workload: { users: 2000, growth: 6, rpd: 5, cap: 20, days: 21, act0: 15, act1: 45, ramp: 6, calls: 2, tin: 3500, tout: 450 },
      scenarios: {
        c: { u: 0.7, g: 0.5, t: 0.9, h: 1.15 },
        n: { u: 1, g: 1, t: 1, h: 1 },
        w: { u: 1, g: 1, t: 1, h: 1 },
      },
      setups: [
        { name: 'Hosted API · large model', host: 'api', where: 'Public cloud · US region', uplift: 0, pin: 3, pout: 15, pcache: 0.3, hit: 40, disc: 0, gpu: 4, tps: 2500, ming: 2, util: 60, fixed: fixed(), vark: 0.4 },
        { name: 'Hosted API · small model', host: 'api', where: 'Public cloud · US region', uplift: 0, pin: 0.25, pout: 1.25, pcache: 0.03, hit: 40, disc: 0, gpu: 4, tps: 2500, ming: 2, util: 60, fixed: fixed(), vark: 0.4 },
        { name: 'Self-hosted · open model', host: 'gpu', where: 'Private cloud · India region', uplift: 0, pin: 3, pout: 15, pcache: 0.3, hit: 40, disc: 0, gpu: 4, tps: 2500, ming: 2, util: 60, fixed: [...fixed(), { n: 'MLOps and on-call', v: 600 }], vark: 0.4 },
      ],
      // Business case: a hypothetical enterprise rolling the feature out to its own employees.
      roi: {
        staff: 5000, act0: 20, act1: 60, ramp: 6, hours: 1, rate: 45, real: 40,
        impl: [
          { n: 'Integration, SSO and data access', v: 140000 },
          { n: 'Security, legal and compliance review', v: 40000 },
          { n: 'Training and change management', v: 70000 },
        ],
        ops: [
          { n: 'Product and engineering support', v: 15000 },
          { n: 'Enablement and admin', v: 6000 },
          { n: 'Governance, evals and audits', v: 4000 },
        ],
      },
    };
  }

  // Requests in month i (0-based). Worst case = every user active from month 1 at the full daily cap.
  function requests(w, m, key, i) {
    const users = nz(w.users) * Math.pow(1 + (nz(w.growth) / 100) * nz(m.g), i);
    if (key === 'w') return { users, req: users * nz(w.cap) * nz(w.days) };
    const ramp = nz(w.ramp);
    const share = (nz(w.act0) + (nz(w.act1) - nz(w.act0)) * Math.min(1, ramp > 0 ? i / ramp : 1)) / 100;
    return { users, req: users * share * nz(w.rpd) * nz(m.u) * nz(w.days) };
  }

  function modelCost(s, tin, tout, m) {
    const uplift = 1 + nz(s.uplift) / 100;
    if (s.host === 'gpu') {
      const needed = (tin + tout) / (Math.max(1, nz(s.tps)) * 3600) / Math.max(0.05, nz(s.util) / 100);
      const gpuh = Math.max(nz(s.ming) * HOURS_PER_MONTH, needed);
      return { model: gpuh * nz(s.gpu) * uplift, gpuh };
    }
    const hit = Math.min(1, (nz(s.hit) / 100) * nz(m.h));
    const disc = 1 - Math.min(100, nz(s.disc)) / 100;
    const model = ((tin * (1 - hit) * nz(s.pin) + tin * hit * nz(s.pcache) + tout * nz(s.pout)) / 1e6) * disc * uplift;
    return { model, gpuh: 0 };
  }

  // 12 monthly rows for one setup under one scenario.
  function project(state, setup, key) {
    const w = state.workload, m = state.scenarios[key];
    const fixed = (setup.fixed || []).reduce((a, x) => a + nz(x.v), 0);
    const rows = [];
    for (let i = 0; i < MONTHS; i++) {
      const { users, req } = requests(w, m, key, i);
      const calls = req * nz(w.calls);
      const tin = calls * nz(w.tin) * nz(m.t);
      const tout = calls * nz(w.tout) * nz(m.t);
      const { model, gpuh } = modelCost(setup, tin, tout, m);
      const infra = fixed + (req / 1000) * nz(setup.vark);
      rows.push({ users, req, tin, tout, model, infra, total: model + infra, gpuh });
    }
    return rows;
  }

  // Yearly figures are the sum of the 12 modelled months, so growth and ramp are included.
  function summarise(rows) {
    const sum = f => rows.reduce((a, r) => a + r[f], 0);
    const year = sum('total'), req = sum('req');
    return {
      year,
      avg: year / rows.length,
      first: rows[0].total,
      last: rows[rows.length - 1].total,
      perRequest: req ? year / req : 0,
      requests: req,
      modelShare: year ? sum('model') / year : 0,
      avgGpus: sum('gpuh') / rows.length / HOURS_PER_MONTH,
    };
  }

  function compare(state) {
    return state.setups.map(s => {
      const out = {};
      SCENARIOS.forEach(({ key }) => (out[key] = summarise(project(state, s, key))));
      return out;
    });
  }

  // ---- Business case (ROI) ----
  // The workload becomes the enterprise's employees: no headcount growth, and the active share follows the adoption ramp.
  // Value = active users × hours saved per week × weeks per month × loaded hourly cost × share of saved time that turns into value.
  // Conservative scales value by its usage multiplier (lighter use saves fewer hours). Worst case raises the run bill to its
  // ceiling but keeps normal value, so it reads as "what if the bill hits the cap and nobody gets more out of it".
  const sumv = a => (a || []).reduce((t, x) => t + nz(x.v), 0);

  function roiState(state, adoption) {
    const r = state.roi, a = adoption == null ? null : Math.min(1, Math.max(0, adoption)) * 100;
    return Object.assign({}, state, {
      workload: Object.assign({}, state.workload, {
        users: nz(r.staff), growth: 0,
        act0: a == null ? nz(r.act0) : a, act1: a == null ? nz(r.act1) : a, ramp: a == null ? nz(r.ramp) : 0,
      }),
    });
  }

  function roiProject(state, setup, key, adoption) {
    const st = roiState(state, adoption), r = state.roi, w = st.workload;
    const runRows = project(st, setup, key);
    const vkey = key === 'w' ? 'n' : key;
    const m = state.scenarios[vkey];
    const weeks = nz(w.days) / 5;
    const perUser = nz(r.hours) * weeks * nz(r.rate) * (Math.min(100, nz(r.real)) / 100) * (vkey === 'c' ? nz(m.u) : 1);
    const impl = sumv(r.impl), ops = sumv(r.ops);
    let cum = 0;
    return runRows.map((x, i) => {
      const ramp = nz(w.ramp);
      const share = (nz(w.act0) + (nz(w.act1) - nz(w.act0)) * Math.min(1, ramp > 0 ? i / ramp : 1)) / 100;
      const active = nz(w.users) * share;
      const value = active * perUser;
      const imp = i === 0 ? impl : 0;
      const cost = imp + ops + x.total;
      cum += value - cost;
      return { active, hours: active * nz(r.hours) * weeks, value, impl: imp, ops, run: x.total, cost, net: value - cost, cum };
    });
  }

  function roiSummary(rows) {
    const sum = f => rows.reduce((a, r) => a + r[f], 0);
    const value = sum('value'), cost = sum('cost'), last = rows[rows.length - 1];
    const pb = rows.findIndex(r => r.cum >= 0);
    const ongoing = last.ops + last.run;
    return {
      value, cost, net: value - cost,
      roi: cost ? (value - cost) / cost : 0,
      impl: sum('impl'), ops: sum('ops'), run: sum('run'), hours: sum('hours'),
      payback: pb < 0 ? null : pb + 1,
      // Year 2 at the month-12 run rate: no implementation cost, adoption at its steady level.
      runRateRoi: ongoing ? (last.value - ongoing) / ongoing : 0,
    };
  }

  // Lowest flat adoption (share of employees active every month) at which 12-month value covers 12-month cost.
  // withImpl = false gives the ongoing break-even, which ignores the one-time implementation cost. Null if even 100% falls short.
  function breakEven(state, setup, key, withImpl = true) {
    const gap = a => {
      const s = roiSummary(roiProject(state, setup, key, a));
      return s.value - (withImpl ? s.cost : s.cost - s.impl);
    };
    if (gap(1) < 0) return null;
    if (gap(0) >= 0) return 0;
    let lo = 0, hi = 1;
    for (let k = 0; k < 40; k++) { const mid = (lo + hi) / 2; if (gap(mid) >= 0) hi = mid; else lo = mid; }
    return hi;
  }

  const api = { MONTHS, HOURS_PER_MONTH, SCENARIOS, defaults, requests, modelCost, project, summarise, compare, roiProject, roiSummary, breakEven };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.AIRun = api;
})(typeof window !== 'undefined' ? window : globalThis);
