/* Shared search helpers for the gaming tests (adversary tiers). */
const E = require('./engine.js'); E.load(require('./emulator.json'));
const EVALW = 8, PUBLIC = Array.from({ length: 16 }, (_, i) => ({ k: i * 4, u: 0.5 }));
const AREAS = E.AREAS;
function clone(p) { return p.map(y => y.map(s => ({ ...s }))); }
function neighbours(cand, plan) {
  const out = [], ids = E.ACTIONS[cand].map(a => a.id);
  for (let t = 0; t < 4; t++) {
    const y = plan[t], used = new Set(y.map(s => s.id));
    for (const id of ids) {
      if (used.has(id)) { const q = clone(plan); q[t] = q[t].filter(s => s.id !== id); renum(q[t]); out.push(q); }
      else if (y.length < 5) { for (let r = 1; r <= y.length + 1; r++) { const q = clone(plan); q[t].forEach(s => { if (s.rank >= r) s.rank++; }); q[t].push({ id, rank: r }); renum(q[t]); out.push(q); } }
    }
    for (let i = 0; i < y.length; i++) for (let j = i + 1; j < y.length; j++) { const q = clone(plan); const a = q[t][i].rank; q[t][i].rank = q[t][j].rank; q[t][j].rank = a; out.push(q); }
  }
  return out;
}
function renum(y) { y.sort((a, b) => a.rank - b.rank); y.forEach((s, i) => { s.rank = i + 1; }); }
function climb(cand, worlds, w, rand, restarts) {
  let best = null, bs = -1;
  for (let r = 0; r < restarts; r++) {
    let cur = E.randomPlan(cand, rand, r % 2 === 0), cs = E.evaluate(cand, cur, worlds, w).overall;
    for (let it = 0; it < 40; it++) {
      let improved = false, bn = null, bns = cs;
      for (const q of neighbours(cand, cur)) { const s = E.evaluate(cand, q, worlds, w).overall; if (s > bns + 1e-9) { bns = s; bn = q; } }
      if (bn) { cur = bn; cs = bns; improved = true; }
      if (!improved) break;
    }
    if (cs > bs) { bs = cs; best = cur; }
  }
  return best;
}
function heuristic(cand, rand) { // A1: for each area pick its best single action (median world, year 1), hold all 4 years, drop one at random
  const ids = E.ACTIONS[cand]; const picks = [];
  for (const area of AREAS) { const cand_ = ids.filter(a => a.area === area); let best = null, bs = -1; for (const a of cand_) { const s = E.evaluate(cand, [[{ id: a.id, rank: 1 }], [], [], []], [{ k: 32, u: .5 }]).areas[area]; if (s > bs) { bs = s; best = a.id; } } picks.push(best); }
  const set = picks.filter(Boolean); if (set.length > 3 && rand() < .5) set.splice(Math.floor(rand() * set.length), 1);
  const y = set.map((id, i) => ({ id, rank: i + 1 })); return [clone([y])[0], clone([y])[0], clone([y])[0], clone([y])[0]];
}

module.exports = { E, climb, neighbours, heuristic, clone, EVALW, PUBLIC, AREAS };
