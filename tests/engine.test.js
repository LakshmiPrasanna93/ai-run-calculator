// Run with: node --test tests/
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../src/engine.js');

const close = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-6 * Math.max(1, Math.abs(b)), `${msg}: ${a} vs ${b}`);

// A flat, easy-to-check workload: 100 users, no growth, no ramp, 10 requests/day, 20 days.
function flat() {
  const s = E.defaults();
  s.workload = { users: 100, growth: 0, rpd: 10, cap: 30, days: 20, act0: 100, act1: 100, ramp: 0, calls: 1, tin: 1000, tout: 100 };
  s.scenarios = { c: { u: 0.5, g: 1, t: 1, h: 1 }, n: { u: 1, g: 1, t: 1, h: 1 }, w: { u: 1, g: 1, t: 1, h: 1 } };
  return s;
}
const api = o => ({ name: 'API', host: 'api', uplift: 0, pin: 3, pout: 15, pcache: 0.3, hit: 0, disc: 0, fixed: [], vark: 0, ...o });
const gpu = o => ({ name: 'GPU', host: 'gpu', uplift: 0, gpu: 4, tps: 1000, ming: 1, util: 100, fixed: [], vark: 0, ...o });

test('API cost = input and output tokens at their per-million prices', () => {
  const r = E.project(flat(), api(), 'n')[0];
  close(r.req, 20000, 'requests'); // 100 users × 10 × 20 days
  close(r.tin, 20e6, 'input tokens');
  close(r.model, 20 * 3 + 2 * 15, 'model cost'); // 20M in × $3 + 2M out × $15
});

test('cache hits move input tokens to the cached price', () => {
  const r = E.project(flat(), api({ hit: 50 }), 'n')[0];
  close(r.model, 10 * 3 + 10 * 0.3 + 2 * 15, 'model cost at 50% hit rate');
});

test('cache hit rate is capped at 100% when a multiplier pushes it over', () => {
  const s = flat(); s.scenarios.n.h = 3;
  const r = E.project(s, api({ hit: 50 }), 'n')[0];
  close(r.model, 20 * 0.3 + 2 * 15, 'all input at cached price');
});

test('discount and regional uplift both apply to model cost', () => {
  const r = E.project(flat(), api({ disc: 10, uplift: 20 }), 'n')[0];
  close(r.model, 90 * 0.9 * 1.2, 'discounted then uplifted');
});

test('self-hosted never costs less than the always-on GPUs', () => {
  const r = E.project(flat(), gpu({ ming: 2 }), 'n')[0];
  close(r.gpuh, 2 * 730, 'GPU-hours floor');
  close(r.model, 2 * 730 * 4, 'floor cost');
});

test('self-hosted scales with tokens once volume passes the floor', () => {
  const s = flat(); s.workload.users = 100000;
  const r = E.project(s, gpu({ ming: 0, util: 50 }), 'n')[0];
  const hours = (r.tin + r.tout) / (1000 * 3600) / 0.5;
  close(r.gpuh, hours, 'token-driven GPU-hours');
  close(r.model, hours * 4, 'token-driven cost');
});

test('worst case: every user active from month 1 at the full daily cap', () => {
  const s = flat(); s.workload.act0 = 10; s.workload.ramp = 6;
  const r = E.project(s, api(), 'w');
  close(r[0].req, 100 * 30 * 20, 'month 1 at cap, no ramp');
  close(r[11].req, 100 * 30 * 20, 'month 12 at cap');
});

test('active share ramps from launch level to steady state', () => {
  const s = flat(); Object.assign(s.workload, { act0: 20, act1: 60, ramp: 4 });
  const r = E.project(s, api(), 'n');
  close(r[0].req, 100 * 0.2 * 10 * 20, 'month 1');
  close(r[2].req, 100 * 0.4 * 10 * 20, 'month 3, halfway');
  close(r[4].req, 100 * 0.6 * 10 * 20, 'month 5, steady');
  close(r[11].req, r[4].req, 'stays at steady state');
});

test('users compound monthly and the scenario growth multiplier scales the rate', () => {
  const s = flat(); s.workload.growth = 10; s.scenarios.c.g = 0.5;
  close(E.project(s, api(), 'n')[11].users, 100 * 1.1 ** 11, 'normal');
  close(E.project(s, api(), 'c')[11].users, 100 * 1.05 ** 11, 'conservative');
});

test('infrastructure = fixed monthly items + cost per 1,000 requests', () => {
  const r = E.project(flat(), api({ fixed: [{ n: 'a', v: 100 }, { n: 'b', v: 50 }], vark: 2 }), 'n')[0];
  close(r.infra, 150 + 20 * 2, 'infra');
  close(r.total, r.model + r.infra, 'total');
});

test('yearly total is the sum of 12 modelled months, not 12 × month 1', () => {
  const s = E.defaults();
  const rows = E.project(s, s.setups[0], 'n');
  const sum = E.summarise(rows);
  close(sum.year, rows.reduce((a, r) => a + r.total, 0), 'sum of months');
  assert.ok(sum.year > 12 * rows[0].total, 'growth and ramp make the year larger than 12 × month 1');
});

test('with the sample inputs, conservative < normal < worst for every setup', () => {
  E.compare(E.defaults()).forEach((o, i) => {
    assert.ok(o.c.year < o.n.year, `setup ${i}: conservative < normal`);
    assert.ok(o.n.year < o.w.year, `setup ${i}: normal < worst`);
  });
});

test('zero users leaves only fixed infrastructure (and the GPU floor)', () => {
  const s = flat(); s.workload.users = 0;
  const a = E.project(s, api({ fixed: [{ n: 'x', v: 100 }] }), 'n')[0];
  close(a.total, 100, 'API: fixed only');
  const g = E.project(s, gpu({ ming: 1, fixed: [] }), 'n')[0];
  close(g.total, 730 * 4, 'GPU: always-on floor');
});

test('bad inputs (negative, blank, text) are treated as zero, never NaN', () => {
  const s = flat(); Object.assign(s.workload, { users: -5, rpd: '', days: 'abc' });
  const r = E.project(s, api(), 'n')[0];
  assert.equal(r.req, 0);
  assert.ok(Number.isFinite(r.total));
});

// ---- Business case (ROI) ----
// A flat enterprise: 1,000 employees, 50% active from month 1, 2 hours a week saved, $50 an hour, 100% realised, 20 working days (4 weeks).
function biz() {
  const s = flat();
  s.roi = { staff: 1000, act0: 50, act1: 50, ramp: 0, hours: 2, rate: 50, real: 100, impl: [{ n: 'build', v: 500000 }], ops: [{ n: 'support', v: 5000 }] };
  return s;
}

test('ROI value = active users × hours a week × weeks × hourly cost × realisation', () => {
  const s = biz(); s.roi.real = 40;
  const r = E.roiProject(s, api(), 'n')[0];
  close(r.active, 500, 'active users');
  close(r.hours, 500 * 2 * 4, 'hours saved');
  close(r.value, 500 * 2 * 4 * 50 * 0.4, 'value');
});

test('ROI run cost comes from the engine with employees as users and adoption as the active share', () => {
  const s = biz();
  const r = E.roiProject(s, api(), 'n');
  const st = Object.assign({}, s, { workload: Object.assign({}, s.workload, { users: 1000, growth: 0, act0: 50, act1: 50, ramp: 0 }) });
  close(r[3].run, E.project(st, api(), 'n')[3].total, 'run cost');
  close(r[0].cost, 500000 + 5000 + r[0].run, 'month 1 carries implementation');
  close(r[1].cost, 5000 + r[1].run, 'later months do not');
});

test('ROI summary: ROI, payback month and year-2 run rate', () => {
  const s = biz();
  const rows = E.roiProject(s, api(), 'n'), t = E.roiSummary(rows);
  close(t.roi, (t.value - t.cost) / t.cost, 'ROI');
  const pb = rows.findIndex(r => r.cum >= 0) + 1;
  assert.equal(t.payback, pb);
  assert.ok(pb > 1, 'implementation delays payback past month 1');
  assert.ok(rows[pb - 2].cum < 0, 'still negative the month before payback');
  const last = rows[11];
  close(t.runRateRoi, (last.value - last.ops - last.run) / (last.ops + last.run), 'run-rate ROI');
});

test('break-even adoption makes 12-month value equal 12-month cost', () => {
  const s = biz();
  const be = E.breakEven(s, api(), 'n');
  assert.ok(be > 0 && be < 1);
  const t = E.roiSummary(E.roiProject(s, api(), 'n', be));
  close(t.value, t.cost, 'value = cost at break-even');
  const on = E.breakEven(s, api(), 'n', false);
  assert.ok(on < be, 'ongoing break-even is lower once implementation is excluded');
});

test('break-even is null when even full adoption cannot pay back', () => {
  const s = biz(); s.roi.hours = 0.01;
  assert.equal(E.breakEven(s, api(), 'n'), null);
  assert.equal(E.roiSummary(E.roiProject(s, api(), 'n')).payback, null);
});

test('worst case raises the run bill but not the value; conservative lowers value', () => {
  const s = E.defaults(), su = s.setups[0];
  const n = E.roiSummary(E.roiProject(s, su, 'n')), w = E.roiSummary(E.roiProject(s, su, 'w')), c = E.roiSummary(E.roiProject(s, su, 'c'));
  close(w.value, n.value, 'same value');
  assert.ok(w.run > n.run && w.roi < n.roi, 'worst case costs more, returns less');
  assert.ok(c.value < n.value, 'conservative value is lower');
});

test('bad ROI inputs are treated as zero, never NaN', () => {
  const s = biz(); Object.assign(s.roi, { staff: 'abc', hours: -3, impl: [{ n: 'x', v: '' }] });
  const t = E.roiSummary(E.roiProject(s, api(), 'n'));
  assert.ok([t.value, t.cost, t.roi, t.runRateRoi].every(Number.isFinite));
});
