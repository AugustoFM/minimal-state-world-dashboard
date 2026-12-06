/* Gaming-resistance test (Node). Metrics defined in PLAN_GAME_V2.md section 6. Usage: node gaming_test.js [trials] */
const { E, climb, heuristic, clone, EVALW, PUBLIC, AREAS } = require('./search.js');
const TRIALS = +(process.argv[2] || 30);
const report = { trials: TRIALS, evalWorlds: EVALW, candidates: {} };
for (const cand of ['Lula', 'Flavio']) {
  const rand0 = E.rng(99);
  const a2 = climb(cand, PUBLIC, E.EQUAL, rand0, 4);                      // public-model optimiser (knows model, not the hidden worlds/mandate)
  const rows = [];
  for (let tr = 0; tr < TRIALS; tr++) {
    const salt = 'trial-' + cand + '-' + tr, worlds = E.worldsFromSalt(salt, EVALW, 0.3), w = E.mandateFromSalt(salt), rand = E.rng(1000 + tr);
    const cohort = []; for (let i = 0; i < 40; i++) cohort.push(E.randomPlan(cand, rand, i % 2 === 1));
    for (let i = 0; i < 20; i++) cohort.push(heuristic(cand, rand));
    const sc = p => E.evaluate(cand, p, worlds, w).overall;
    const cs = cohort.map(sc), s2 = sc(a2), a3 = climb(cand, worlds, w, rand, 2), s3 = sc(a3);
    const pc = x => 100 * cs.filter(v => v < x).length / cs.length;
    const h = cs.slice(40), best1 = Math.max(...h);
    rows.push({ a2pct: pc(s2), a3pct: pc(s3), a2: s2, a3: s3, a2BeatsAllA1: s2 > best1 ? 1 : 0, a1mean: h.reduce((s, x) => s + x, 0) / h.length, a0mean: cs.slice(0, 40).reduce((s, x) => s + x, 0) / 40 });
  }
  const med = a => { const s = a.slice().sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; }, mean = a => a.reduce((s, x) => s + x, 0) / a.length;
  // trade-off width: best plan per single area on public worlds, scored in all areas
  const per = {}; for (const ar of AREAS) { const w = Object.fromEntries(AREAS.map(x => [x, x === ar ? 1 : 0])); const p = climb(cand, PUBLIC, w, E.rng(5), 3); per[ar] = E.evaluate(cand, p, PUBLIC, E.EQUAL).areas; }
  report.candidates[cand] = {
    A2_median_cohort_percentile: med(rows.map(r => r.a2pct)), A3_median_cohort_percentile: med(rows.map(r => r.a3pct)),
    A2_mean_score: mean(rows.map(r => r.a2)), A3_mean_score: mean(rows.map(r => r.a3)), A1_mean_score: mean(rows.map(r => r.a1mean)), A0_mean_score: mean(rows.map(r => r.a0mean)),
    secrecy_value_A3_minus_A2: mean(rows.map(r => r.a3 - r.a2)), A2_beats_every_A1_share: mean(rows.map(r => r.a2BeatsAllA1)),
    A2_plan: a2.map(y => y.map(s => s.id + ':' + s.rank).join(' ')), single_area_optima_scored_in_each_area: per
  };
  console.log(cand, JSON.stringify(report.candidates[cand], null, 1));
}
require('fs').writeFileSync(__dirname + '/gaming_report.json', JSON.stringify(report, null, 1));
