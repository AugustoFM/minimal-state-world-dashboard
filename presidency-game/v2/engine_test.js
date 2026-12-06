const assert = require('assert'); const E = require('./engine.js'); const emu = require('./emulator.json'); E.load(emu);
let n = 0; const ok = (c, m) => { assert(c, m); n++; };
for (const cand of ['Lula', 'Flavio']) {
  const empty = [[], [], [], []]; const z = E.simulate(cand, empty, 3, .5); ok(z.every(y => y.debt === 0 && y.unemp === 0 && y.pov === 0), cand + ' empty plan = baseline');
  const id = E.ACTIONS[cand][0].id, p1 = [[{ id, rank: 1 }], [], [], []], p5 = [[{ id, rank: 5 }], [], [], []];
  const a = E.simulate(cand, p1, 7, .5)[3].debt, b = E.simulate(cand, p5, 7, .5)[3].debt; ok(Math.abs(b - a * 0.2) < 1e-9, cand + ' rank 5 = 20% of rank 1 (linear)');
  ok(E.validatePlan(cand, [[1, 2, 3, 4, 5, 6].map((r, i) => ({ id, rank: 1 }))], 0) !== null, 'bad plan rejected');
  const big = [E.ACTIONS[cand].slice(0, 6).map((x, i) => ({ id: x.id, rank: Math.min(5, i + 1) })), [], [], []]; ok(E.validatePlan(cand, big) !== null, '>5 actions / duplicate ranks rejected');
  const plan = [[{ id, rank: 2 }], [{ id, rank: 1 }], [], [{ id, rank: 3 }]]; const d = E.decodePlan(E.encodePlan(cand, plan)); ok(d.cand === cand && JSON.stringify(d.plan) === JSON.stringify(plan), 'plan code roundtrip');
  const w = [{ k: 1, u: .3 }], r1 = E.evaluate(cand, plan, w, E.EQUAL); ok(r1.overall >= 0 && r1.overall <= 100, 'score range');
  for (const x of E.ACTIONS[cand]) ok(x.size > 0 && Object.keys(x.vec).every(l => emu.levers.includes(l)), 'action ' + x.id + ' maps to known levers');
  ok(E.ACTIONS[cand].length <= 10, 'max 10 actions');
}
ok(emu.worlds === 64 && emu.R.length === 64, 'emulator worlds');
const g = E.gradeCohort([{ name: 'a', areas: { fiscal: 90, poverty: 80, social: 70, business: 60 }, overall: 80 }, { name: 'b', areas: { fiscal: 90, poverty: 80, social: 70, business: 60 }, overall: 79.6 }, { name: 'c', areas: { fiscal: 50, poverty: 50, social: 50, business: 50 }, overall: 50 }], 10);
ok(g.rows[0].rank_overall === 1 && g.rows[1].rank_overall === 1 && g.rows[2].rank_overall === 3 && g.N === 10, 'tie band shares rank; N respected');
const W = E.worldsFromSalt('s', 8, 0.3); ok(W.length === 8 && JSON.stringify(W) === JSON.stringify(E.worldsFromSalt('s', 8, 0.3)), 'salt determinism');
console.log('engine tests passed:', n);
