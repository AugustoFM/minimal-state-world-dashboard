/* Four Years to Decide v2 — engine (browser + Node). No server, no secrets: everything here is public.
 * Outcomes = real-model impulse responses (emulator.json, 64 parameter-draw "worlds") x the player's ranked stance.
 * Convention: lever levels are pp of GDP in the chosen year; POSITIVE = fiscal tightening. */
(function (root) {
  'use strict';
  const INTENSITY = { 1: 1.0, 2: 0.8, 3: 0.6, 4: 0.4, 5: 0.2 };       // game rule: rank 1 = apply to the max, 5 = minimum
  const AREAS = ['fiscal', 'poverty', 'social', 'business'];
  const AREA_LABEL = { fiscal: 'Fiscal policy', poverty: 'Poverty', social: 'Social coverage', business: 'Business environment' };
  const FAMILY = { transfers: 'transfers', pension: 'transfers', eff: 'spend_cuts', other: 'spend_cuts', subs: 'spend_cuts', invest: null,
    rev_top: 'tax_lula', rev_taxexp: 'tax_lula', rev_cons: 'tax_flavio', rev_fuel: 'tax_flavio', rev_payroll: 'tax_flavio', rev_bizcap: 'tax_flavio', priv: 'priv' };
  const A = (id, area, label, desc, size, tag, source, vec) => ({ id, area, label, desc, size, tag, source, vec });
  const ACTIONS = {
    Lula: [
      A('L_top', 'fiscal', 'Tax top incomes', 'Raise revenue from the highest incomes.', 0.25, 'programme range', 'L5 tax justice: 0 to +0.5 pp GDP, split equally with the next item', { rev_top: 1 }),
      A('L_taxexp', 'fiscal', 'Trim tax expenditures', 'Cut tax breaks and exemptions.', 0.25, 'programme range', 'L5 tax justice: 0 to +0.5 pp GDP, split equally', { rev_taxexp: 1 }),
      A('L_ctrl', 'fiscal', 'Control spending growth (LC 200)', 'Squeeze discretionary spending inside the fiscal rule.', 0.5, 'assumption', 'L1 rule; size not stated (assumption, 0.5 pp GDP); composition other 50 / subsidies 25 / efficiency 25', { other: 0.5, subs: 0.25, eff: 0.25 }),
      A('L_bf', 'poverty', 'Expand Bolsa Família, Pé-de-Meia, Gás do Povo', 'Larger means-tested transfers.', 0.2, 'programme range', 'L3 transfers: 0 to +0.2 pp GDP', { transfers: -1 }),
      A('L_mw', 'poverty', 'Real minimum-wage gains', 'Keep lifting the floor that indexes pensions and BPC.', 0.257, 'record trend', 'Record 2022-25: 0.643 pp GDP/yr x 40% pension share (programme_2026.yaml lula_record_trend)', { pension: -1 }),
      A('L_floors', 'social', 'Expand health & education (SUS, Farmácia Popular)', 'Raise service spending above the constitutional floors.', 0.161, 'record trend', 'Record trend x 25% efficiency/health/education share', { eff: -1 }),
      A('L_pac', 'business', 'Novo PAC public investment', 'More public infrastructure investment.', 0.064, 'record trend', 'Record trend x 10% public-investment share', { invest: -1 })
    ],
    Flavio: [
      A('F_tes', 'fiscal', 'Tesourão: administrative reform & ministry cuts', 'Cut admin costs, ministries, commissioned posts, subsidised credit.', 1.0, 'programme', 'F2 low scenario, 1.0 pp GDP; efficiency 50 / other 25 / subsidies 25', { eff: 0.5, other: 0.25, subs: 0.25 }),
      A('F_priv', 'fiscal', 'Resume privatisation (case by case)', 'Sell state companies; proceeds retire debt (lost dividends not modelled).', 0.5, 'programme range', 'F5: 0 to 2 pp GDP over four years = 0.5 pp per year', { priv: 1 }),
      A('F_care', 'poverty', 'Childcare vouchers & Casa Verde e Amarela', 'New family-support spending.', 0.15, 'assumption', 'F8: 0 to +0.3 pp GDP, cost not stated; split equally with SUS fee table', { transfers: -1 }),
      A('F_sus', 'social', 'SUS fee-table correction', 'Pay health providers more.', 0.15, 'assumption', 'F8: 0 to +0.3 pp GDP split equally', { eff: -1 }),
      A('F_vat', 'business', 'Lower VAT (revise consumption-tax reform)', 'Cut consumption taxes.', 0.4, 'programme range', 'F3: 0 to -1.0 pp GDP x 40% consumption', { rev_cons: -1 }),
      A('F_fuel', 'business', 'Cut fuel & energy taxes', 'Lower energy and fuel taxation.', 0.2, 'programme range', 'F3 x 20%', { rev_fuel: -1 }),
      A('F_pay', 'business', 'Payroll-cost relief', 'Cut employer contributions.', 0.3, 'programme range', 'F3 x 30%', { rev_payroll: -1 }),
      A('F_inv', 'business', 'Investment & export tax exemptions', 'Exempt exports and investment.', 0.1, 'programme range', 'F3 x 10%', { rev_bizcap: -1 })
    ]
  };
  // area -> sub-metrics (name, accessor over per-world result, 'lower is better')
  const METRICS = {
    fiscal: [{ k: 'debt', label: 'Debt/GDP vs baseline (60% end + 40% average)', unit: 'pp' }],
    poverty: [{ k: 'pov', label: 'Poverty rate change (4-yr mean)', unit: 'pp' }, { k: 'gini', label: 'Gini change (4-yr mean)', unit: 'pts' }],
    social: [{ k: 'im', label: 'Infant mortality vs baseline (4-yr mean)', unit: 'per 1000' }],
    business: [{ k: 'unemp', label: 'Unemployment change vs baseline (4-yr mean)', unit: 'pp' }]
  };
  let EMU = null;
  const levers = () => EMU.levers;
  function load(emu) { EMU = emu; return EMU; }
  function rng(seed) { let a = seed >>> 0; return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function actionById(cand, id) { return ACTIONS[cand].find(a => a.id === id); }
  function validatePlan(cand, plan) {
    if (!Array.isArray(plan) || plan.length !== 4) return 'plan needs 4 years';
    for (const y of plan) {
      if (y.length > 5) return 'max 5 actions per year';
      const ids = new Set(), ranks = new Set();
      for (const s of y) { if (!actionById(cand, s.id)) return 'unknown action ' + s.id; if (!(s.rank >= 1 && s.rank <= 5)) return 'rank 1-5'; if (ids.has(s.id) || ranks.has(s.rank)) return 'duplicate'; ids.add(s.id); ranks.add(s.rank); }
    }
    return null;
  }
  function levelsOf(cand, plan) { // -> {lever: [l1..l4]}
    const L = {}; for (const lv of levers()) L[lv] = [0, 0, 0, 0];
    plan.forEach((year, t) => year.forEach(s => { const a = actionById(cand, s.id), g = a.size * INTENSITY[s.rank]; for (const [lv, w] of Object.entries(a.vec)) L[lv][t] += w * g; }));
    return L;
  }
  function interp(p, u) { return u < 0.5 ? p['10'] + (p['50'] - p['10']) * (u / 0.5) : p['50'] + (p['90'] - p['50']) * ((u - 0.5) / 0.5); }
  /* simulate: world k (0..63). Poverty/Gini are now per-lever micro-model responses
   * in R, alongside the macro/social responses; u is retained for code compatibility. */
  function simulate(cand, plan, k, u, mult) {
    const L = levelsOf(cand, plan); if (mult) for (const l in L) { const m = mult[l] == null ? 1 : mult[l]; L[l] = L[l].map(x => x * m); }
    const lv = levers(), R = EMU.R[k], S0 = EMU.S0[k], out = [];
    for (let r = 0; r < 4; r++) {
      let d = [0, 0, 0, 0, 0, 0, 0], pov = 0, gini = 0;
      for (let li = 0; li < lv.length; li++) {
        for (let t = 0; t <= r; t++) { const x = L[lv[li]][t]; if (x !== 0) { const c = R[li][t][r]; for (let j = 0; j < 3; j++) d[j] += x * c[j]; d[5] += x * (c[5] || 0); d[6] += x * (c[6] || 0); } }
        for (let t = 0; t <= r; t++) { const x = L[lv[li]][t]; if (x !== 0) { const c = R[li][t][r]; pov += x * (c[3] || 0); gini += x * (c[4] || 0); } }
      }
      out.push({ debtAbs: S0[r][0] + d[0], debt: d[0], unemp: d[1], im: d[2], pov, gini,
        gdp: d[5] || 0, primaryBalance: d[6] || 0 });
    }
    return out;
  }
  function metrics(sim) { // lower is better for all
    const m = a => sim.reduce((s, y) => s + y[a], 0) / 4;
    return { debt: 0.6 * sim[3].debt + 0.4 * m('debt'), pov: m('pov'), gini: m('gini'), im: m('im'), unemp: m('unemp') };
  }
  function randomPlan(cand, rand, held) {
    const ids = ACTIONS[cand].map(a => a.id);
    const one = () => { const n = Math.floor(rand() * 6), pool = ids.slice(); for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; } return pool.slice(0, n).map((id, i) => ({ id, rank: i + 1 })); };
    if (held) { const s = one(); return [s, s, s, s].map(y => y.map(x => ({ ...x }))); }
    return [one(), one(), one(), one()];
  }
  const BENCH = {}; function benchPlans(cand) { if (!BENCH[cand]) { const r = rng(1234567), p = []; for (let i = 0; i < 300; i++) p.push(randomPlan(cand, r, i % 2 === 1)); BENCH[cand] = p; } return BENCH[cand]; }
  const BM = {}; function benchMetrics(cand, k, u, mult) { const key = cand + '|' + k + '|' + u.toFixed(3) + (mult ? '|' + JSON.stringify(mult) : ''); if (!BM[key]) BM[key] = benchPlans(cand).map(p => metrics(simulate(cand, p, k, u, mult))); return BM[key]; }
  function pct(arr, x) { let b = 0; for (const v of arr) b += v > x ? 1 : v === x ? 0.5 : 0; return 100 * b / arr.length; } // share of benchmark plans the player beats (lower metric = better)
  function areaScores(cand, plan, k, u, mult) {
    const mine = metrics(simulate(cand, plan, k, u, mult)), bm = benchMetrics(cand, k, u, mult), res = {};
    for (const a of AREAS) { const parts = METRICS[a].map(M => pct(bm.map(b => b[M.k]), mine[M.k])); res[a] = parts.reduce((s, v) => s + v, 0) / parts.length; }
    return { areas: res, raw: mine };
  }
  const EQUAL = { fiscal: 0.25, poverty: 0.25, social: 0.25, business: 0.25 };
  /* overall = sum_a w_a * percentile_a. w = the "mandate" (voters' unknown priorities), drawn after the plan is locked. */
  function overall(areas, w) { w = w || EQUAL; return AREAS.reduce((s, a) => s + w[a] * areas[a], 0); }
  function mandateFromSalt(salt) { const r = rng(hashSeed('mandate|' + salt)); const e = AREAS.map(() => -Math.log(1 - r())); const t = e.reduce((s, x) => s + x, 0); const raw = e.map(x => 0.1 + 0.6 * x / t); const z = raw.reduce((s, x) => s + x, 0); const w = {}; AREAS.forEach((a, i) => { w[a] = raw[i] / z; }); return w; }
  function evaluate(cand, plan, worlds, w) { // worlds: [{k,u}] -> mean area percentile across worlds
    const acc = { fiscal: 0, poverty: 0, social: 0, business: 0 }; let raw = null;
    for (const w of worlds) { const s = areaScores(cand, plan, w.k, w.u, w.mult); for (const a of AREAS) acc[a] += s.areas[a] / worlds.length; raw = s.raw; }
    return { areas: acc, overall: overall(acc, w), overallEqual: overall(acc), raw };
  }
  // ---- codes ----
  const b64 = s => (typeof btoa !== 'undefined' ? btoa(s) : Buffer.from(s, 'binary').toString('base64')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const unb64 = s => { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return typeof atob !== 'undefined' ? atob(s) : Buffer.from(s, 'base64').toString('binary'); };
  function encodePlan(cand, plan, extra) { const o = { v: 2, c: cand === 'Lula' ? 'L' : 'F', y: plan.map(y => y.map(s => s.id + ':' + s.rank)) }; if (extra) Object.assign(o, extra); return 'PLAN2.' + b64(JSON.stringify(o)); }
  function decodePlan(code) { const t = code.trim(); if (!t.startsWith('PLAN2.')) throw new Error('not a PLAN2 code'); const o = JSON.parse(unb64(t.slice(6))); const cand = o.c === 'L' ? 'Lula' : 'Flavio'; const plan = o.y.map(y => y.map(s => { const [id, rank] = s.split(':'); return { id, rank: +rank }; })); const err = validatePlan(cand, plan); if (err) throw new Error(err); return { cand, plan, meta: o }; }
  // ---- official worlds derived from an organiser salt (string) ----
  function hashSeed(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function gauss(r) { return Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r()); }
  /* Hidden evaluation worlds: model parameter draw k, poverty/Gini quantile u, and (game-layer, declared) lever-effectiveness factors exp(sigma*z). */
  function worldsFromSalt(salt, n, sigma) { const r = rng(hashSeed(salt)), ks = []; while (ks.length < n) { const k = Math.floor(r() * EMU.worlds); if (!ks.includes(k)) ks.push(k); }
    return ks.map(k => { const w = { k, u: r() }; if (sigma) { w.mult = {}; for (const l of EMU.levers) w.mult[l] = Math.exp(sigma * gauss(r)); } return w; }); }
  // ---- cohort grading ----
  const TIE = 1.0; // scores within 1 point share a rank: copying a solver's plan earns at most a shared position
  function rankOf(vals, v) { return 1 + vals.filter(x => x > v + TIE).length; }
  function gradeCohort(entries, N) { // entries: [{name, areas, overall}] ; N = declared cohort size (>= entries.length)
    const rows = entries.map(e => ({ ...e })); const cat = {};
    for (const a of AREAS) { const vals = rows.map(r => r.areas[a]); rows.forEach(r => { r['rank_' + a] = rankOf(vals, r.areas[a]); }); }
    const ov = rows.map(r => r.overall); rows.forEach(r => { r.rank_overall = rankOf(ov, r.overall); });
    rows.sort((x, y) => y.overall - x.overall);
    return { rows, N: Math.max(N | 0, rows.length), submitted: rows.length };
  }
  const api = { INTENSITY, AREAS, AREA_LABEL, ACTIONS, METRICS, load, rng, actionById, validatePlan, levelsOf, simulate, metrics, randomPlan, benchPlans, areaScores, overall, evaluate, encodePlan, decodePlan, worldsFromSalt, mandateFromSalt, EQUAL, hashSeed, gradeCohort, pct, FAMILY, get EMU() { return EMU; } };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Engine = api;
})(typeof window !== 'undefined' ? window : globalThis);
