const { E, climb, EVALW, PUBLIC } = require('./search.js');
const FLOOR = +(process.argv[2] || 0.1), SIGMA = +(process.argv[3] || 0);
function mand(salt) { const r = E.rng(E.hashSeed('m|' + salt)); const e = E.AREAS.map(() => -Math.log(1 - r())); const t = e.reduce((s, x) => s + x, 0); const raw = e.map(x => FLOOR + x / t); const z = raw.reduce((s, x) => s + x, 0); const w = {}; E.AREAS.forEach((a, i) => { w[a] = raw[i] / z; }); return w; }
for (const cand of ['Lula', 'Flavio']) {
  const league = []; for (let i = 0; i < 12; i++) league.push(climb(cand, PUBLIC.slice(i % 4, 16).filter((_, j) => j % 2 === i % 2), E.EQUAL, E.rng(300 + i), 1));
  const wins = new Array(12).fill(0), gaps = [], ranks = league.map(() => []); const T = 40;
  for (let tr = 0; tr < T; tr++) {
    const salt = 'lg-' + cand + tr, worlds = E.worldsFromSalt(salt, EVALW, SIGMA), w = mand(salt);
    const sc = league.map(p => E.evaluate(cand, p, worlds, w).overall); const m = Math.max(...sc); wins[sc.indexOf(m)]++;
    const a3 = E.evaluate(cand, climb(cand, worlds, w, E.rng(tr), 1), worlds, w).overall; gaps.push(a3 - Math.max(...sc));
    const order = sc.map((v, i) => [v, i]).sort((a, b) => b[0] - a[0]); order.forEach(([v, i], r) => ranks[i].push(r + 1));
  }
  const mr = ranks.map(r => r.reduce((s, x) => s + x, 0) / T);
  console.log(cand, 'floor', FLOOR, 'sigma', SIGMA, 'league winner shares', wins.map(x => (x / T).toFixed(2)).join(' '), '| best-of-12 mean rank range', Math.min(...mr).toFixed(1), '-', Math.max(...mr).toFixed(1), '| A3 minus best league plan', (gaps.reduce((s, x) => s + x, 0) / T).toFixed(2), '| league score mean', (league.map((p, i) => 0).length));
}
