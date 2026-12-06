(function () {
  'use strict';
  const E = Engine, $ = (s, r) => (r || document).querySelector(s), app = $('#app');
  const COL = { fiscal: 'var(--fis)', poverty: 'var(--pov)', social: 'var(--soc)', business: 'var(--bus)' };
  const AREA_ORDER = E.AREAS, AL = E.AREA_LABEL;
  const S = { step: 'setup', cand: null, plan: [[], [], [], []], year: 0, world: null, w: null, N: 30 };
  const f = (x, d = 2) => (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(d);
  const rnd = () => { const a = new Uint32Array(2); crypto.getRandomValues(a); return a; };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const actions = () => E.ACTIONS[S.cand];
  const cur = () => S.plan[S.year];
  function setStep(s) { S.step = s; render(); window.scrollTo(0, 0); }

  function render() { ({ setup: rSetup, plan: rPlan, reveal: rReveal, final: rFinal })[S.step](); }

  function rSetup() {
    app.innerHTML = `<h2>Whose presidency are you playing?</h2><p class="sub">Both menus are drawn from each candidate's own filed 2026 programme and run through the same model. Menus differ in size because the programmes propose different things.</p>
    <div class="cards">${['Lula', 'Flavio'].map(c => `<button class="card pick" data-c="${c}"><h3>${c === 'Lula' ? 'Lula (PT)' : 'Flávio Bolsonaro (PL)'}</h3><div class="muted">${E.ACTIONS[c].length} playable measures</div><ul>${AREA_ORDER.map(a => { const n = E.ACTIONS[c].filter(x => x.area === a).length; return `<li>${AL[a]}: ${n}</li>`; }).join('')}</ul></button>`).join('')}</div>
    <div class="card" style="margin-top:12px"><h3>How many players should your final grade be compared with?</h3><p class="muted" style="margin:0 0 6px">Practice mode simulates a reference cohort of this size (random and rule-of-thumb players). For real cohorts use the <a href="grader.html">grader</a>.</p><input type="number" id="N" min="2" max="1000" value="${S.N}" style="max-width:120px"> players</div>
    <div class="nav"><span></span><button class="primary" id="go" disabled>Begin year 1</button></div>`;
    app.querySelectorAll('.pick').forEach(b => b.onclick = () => { S.cand = b.dataset.c; app.querySelectorAll('.pick').forEach(x => x.classList.toggle('on', x === b)); $('#go').disabled = false; });
    $('#go').onclick = () => { S.N = Math.max(2, Math.min(1000, +$('#N').value || 30)); const r = rnd(); S.world = { k: r[0] % E.EMU.worlds, u: (r[1] % 10000) / 10000 }; S.w = E.mandateFromSalt('p' + r[0] + '-' + r[1]); S.plan = [[], [], [], []]; S.year = 0; setStep('plan'); };
  }

  function stanceHeld() { const p = S.plan.map(y => y.map(s => ({ ...s }))); for (let t = S.year + 1; t < 4; t++) p[t] = cur().map(s => ({ ...s })); return p; }
  const SAMPLE = Array.from({ length: 16 }, (_, i) => ({ k: i * 4, u: 0.5 }));
  function rPlan() {
    const y = S.year, stance = cur(), used = new Set(stance.map(s => s.id));
    const grp = AREA_ORDER.map(a => { const list = actions().filter(x => x.area === a); if (!list.length) return ''; return `<div class="area"><h3><span class="dot" style="background:${COL[a]}"></span>${AL[a]}</h3>${list.map(x => `<div class="act"><div><b>${esc(x.label)}</b><br><small>${esc(x.desc)}</small><br><span class="chip ${x.tag.split(' ')[0]}">${esc(x.tag)}</span><span class="chip ${x.tag === 'assumption' ? 'assumption' : ''}">max ${x.size} pp GDP${x.tag === 'assumption' ? ' (assumed size)' : ''}</span><span class="chip" title="${esc(x.source)}">source ⓘ</span></div><div><button class="mini add" data-id="${x.id}" ${used.has(x.id) || stance.length >= 5 ? 'disabled' : ''}>+ Add</button></div></div>`).join('')}</div>`; }).join('');
    const slots = [1, 2, 3, 4, 5].map(r => { const s = stance.find(z => z.rank === r), a = s && E.actionById(S.cand, s.id); return `<div class="slot ${s ? 'full' : ''}"><div class="rk">${r}</div><div>${s ? `<b>${esc(a.label)}</b><div class="bar"><i style="width:${E.INTENSITY[r] * 100}%;background:${COL[a.area]}"></i></div><small class="muted">intensity ${Math.round(E.INTENSITY[r] * 100)}% → ${(a.size * E.INTENSITY[r]).toFixed(3)} pp GDP</small>` : `<span class="muted">${r === 1 ? 'Rank 1 — applied to the maximum' : r === 5 ? 'Rank 5 — minimum intensity' : 'empty'}</span>`}</div><div>${s ? `<button class="mini up" data-id="${s.id}">▲</button><button class="mini dn" data-id="${s.id}">▼</button><button class="mini rm" data-id="${s.id}">✕</button>` : ''}</div></div>`; }).join('');
    app.innerHTML = `<div class="eyebrow">${S.cand === 'Lula' ? 'Lula' : 'Flávio Bolsonaro'} · year ${y + 1} of 4 · model year ${2026 + y} (programme term year ${2027 + y})</div><h2>Set this year's stance</h2><p class="sub">Up to 5 measures, ranked. Rank 1 is applied at full programme size, rank 5 at 20%. The charts assume you <b>hold this stance through year 4</b>, and show how it lands across 16 sampled model worlds.</p>
    <div class="planner"><div>${grp}</div><div><div class="card"><h3>Your stance — year ${y + 1}</h3><div class="slots">${slots}</div>${y > 0 ? '<div style="margin-top:8px"><button class="mini" id="copy">Copy last year\'s stance</button></div>' : ''}</div><div class="charts" id="charts" style="margin-top:10px"></div></div></div>
    <div class="nav"><button class="ghost" id="back">${y === 0 ? 'Change candidate' : 'Previous year'}</button><button class="primary" id="next">${y === 3 ? 'See four-year results' : 'See what happens in year ' + (y + 1)}</button></div>`;
    app.querySelectorAll('.add').forEach(b => b.onclick = () => { const used = new Set(stance.map(s => s.rank)); let r = 1; while (used.has(r)) r++; stance.push({ id: b.dataset.id, rank: r }); render(); });
    const swap = (id, d) => { const s = stance.find(z => z.id === id), o = stance.find(z => z.rank === s.rank + d); if (s.rank + d < 1 || s.rank + d > 5) return; if (o) { o.rank = s.rank; } s.rank += d; render(); };
    app.querySelectorAll('.up').forEach(b => b.onclick = () => swap(b.dataset.id, -1)); app.querySelectorAll('.dn').forEach(b => b.onclick = () => swap(b.dataset.id, 1));
    app.querySelectorAll('.rm').forEach(b => b.onclick = () => { S.plan[y] = stance.filter(s => s.id !== b.dataset.id); render(); });
    if ($('#copy')) $('#copy').onclick = () => { S.plan[y] = S.plan[y - 1].map(s => ({ ...s })); render(); };
    $('#back').onclick = () => { if (y === 0) setStep('setup'); else { S.year--; setStep('plan'); } };
    $('#next').onclick = () => setStep('reveal');
    drawCharts();
  }

  function drawCharts() {
    const held = stanceHeld(), per = SAMPLE.map(w => E.areaScores(S.cand, held, w.k, w.u).areas), box = $('#charts');
    const q = (arr, p) => { const s = arr.slice().sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
    // A: area percentile ranges
    let A = `<div class="card"><h3>Where this stance lands, by area</h3><p class="muted" style="margin:0 0 4px;font-size:12.5px">% of 300 reference plans you would beat (higher = better), across 16 worlds: bar = 10th–90th percentile of worlds, dot = median.</p><svg viewBox="0 0 420 ${AREA_ORDER.length * 34 + 22}" width="100%">`;
    AREA_ORDER.forEach((a, i) => { const v = per.map(p => p[a]), y = 18 + i * 34; A += `<text x="0" y="${y + 4}">${AL[a]}</text><rect x="130" y="${y - 5}" width="280" height="10" rx="5" fill="#eceae2"/><rect x="${130 + 2.8 * q(v, .1)}" y="${y - 5}" width="${Math.max(3, 2.8 * (q(v, .9) - q(v, .1)))}" height="10" rx="5" fill="${COL[a]}" opacity=".55"/><circle cx="${130 + 2.8 * q(v, .5)}" cy="${y}" r="6" fill="${COL[a]}"/><text x="${130 + 2.8 * q(v, .5) - 8}" y="${y - 10}">${Math.round(q(v, .5))}</text>`; });
    A += `<text x="130" y="${AREA_ORDER.length * 34 + 14}">0</text><text x="400" y="${AREA_ORDER.length * 34 + 14}">100</text></svg></div>`;
    // B: debt fan
    const paths = SAMPLE.map(w => E.simulate(S.cand, held, w.k, w.u).map(y => y.debtAbs)), base = SAMPLE.map(w => E.EMU.S0[w.k].map(r => r[0]));
    const all = [].concat(...paths, ...base), lo = Math.min(...all) - 1, hi = Math.max(...all) + 1, X = i => 40 + i * 120, Y = v => 150 - (v - lo) / (hi - lo) * 125;
    const band = pts => pts.map(([x, y]) => x + ',' + y).join(' ');
    const lo10 = [0, 1, 2, 3].map(t => q(paths.map(p => p[t]), .1)), med = [0, 1, 2, 3].map(t => q(paths.map(p => p[t]), .5)), hi90 = [0, 1, 2, 3].map(t => q(paths.map(p => p[t]), .9)), b50 = [0, 1, 2, 3].map(t => q(base.map(p => p[t]), .5));
    const poly = [...hi90.map((v, t) => [X(t), Y(v)]), ...lo10.map((v, t) => [X(3 - t) , Y(lo10[3 - t])])];
    const B = `<div class="card"><h3>Debt / GDP path</h3><p class="muted" style="margin:0 0 4px;font-size:12.5px">Median (solid) and 10–90% band of worlds under your held stance vs the median do-nothing baseline (dashed).</p><svg viewBox="0 0 420 175" width="100%"><polygon points="${band([...hi90.map((v, t) => [X(t), Y(v)]), ...[3, 2, 1, 0].map(t => [X(t), Y(lo10[t])])])}" fill="var(--blue)" opacity=".18"/><polyline points="${band(med.map((v, t) => [X(t), Y(v)]))}" fill="none" stroke="var(--blue)" stroke-width="2.5"/><polyline points="${band(b50.map((v, t) => [X(t), Y(v)]))}" fill="none" stroke="#777" stroke-dasharray="5 4"/>${[0, 1, 2, 3].map(t => `<text x="${X(t) - 12}" y="168">Yr ${t + 1}</text>`).join('')}<text x="2" y="${Y(hi)+10}">${hi.toFixed(0)}%</text><text x="2" y="150">${lo.toFixed(0)}%</text><text x="${X(3) - 62}" y="${Y(med[3]) - 6}">${med[3].toFixed(1)}% vs ${b50[3].toFixed(1)}%</text></svg></div>`;
    // C: fiscal impulse this year
    const imp = cur().map(s => { const a = E.actionById(S.cand, s.id), g = a.size * E.INTENSITY[s.rank]; const net = Object.values(a.vec).reduce((x, y) => x + y, 0) * g; return { a, net, g }; });
    const tot = imp.reduce((s, x) => s + x.net, 0);
    const C = `<div class="card"><h3>This year's fiscal impulse</h3><p class="muted" style="margin:0 0 4px;font-size:12.5px">Net tightening (+) or loosening (−), pp of GDP, before any growth feedback.</p>${imp.length ? imp.map(x => `<div style="display:grid;grid-template-columns:1fr 70px;gap:8px;font-size:12.5px"><span>${esc(x.a.label)}</span><b class="${x.net >= 0 ? 'good' : 'bad'}">${f(x.net, 3)}</b></div>`).join('') + `<hr><div style="display:grid;grid-template-columns:1fr 70px;gap:8px"><b>Net</b><b>${f(tot, 3)}</b></div>` : '<span class="muted">No measures selected: baseline (current law).</span>'}</div>`;
    box.innerHTML = A + B + C;
  }

  function rReveal() {
    const sim = E.simulate(S.cand, S.plan.map((y, t) => t <= S.year ? y : []), S.world.k, S.world.u), y = sim[S.year], base = E.EMU.S0[S.world.k][S.year];
    const tile = (l, v, d, u, good) => `<div class="card"><div class="muted">${l}</div><div class="big">${v}</div><div class="${good ? 'good' : 'bad'}">${d} ${u}</div></div>`;
    app.innerHTML = `<h2>Year ${S.year + 1} results <span class="muted" style="font-size:14px">(model year ${2026 + S.year}; programme term year ${2027 + S.year})</span></h2><p class="sub">One hidden model world is in play for the whole run. Differences are against the do-nothing baseline of that world.</p>
    <div class="grid5">${tile('Debt / GDP', y.debtAbs.toFixed(1) + '%', f(y.debt), 'pp vs baseline', y.debt <= 0)}${tile('Unemployment', f(y.unemp), '', 'pp vs baseline', y.unemp <= 0)}${tile('Infant mortality', f(y.im, 3), '', 'per 1000 vs baseline', y.im <= 0)}${tile('Poverty (provisional)', f(y.pov), '', 'pp vs baseline', y.pov <= 0)}${tile('Gini (provisional)', f(y.gini), '', 'points vs baseline', y.gini <= 0)}</div>
    <div class="nav"><button class="ghost" id="re">Reconsider this year</button><button class="primary" id="nx">${S.year === 3 ? 'See four-year results' : 'Year ' + (S.year + 2)}</button></div>`;
    $('#re').onclick = () => setStep('plan'); $('#nx').onclick = () => { if (S.year === 3) setStep('final'); else { S.year++; if (!S.plan[S.year].length) S.plan[S.year] = []; setStep('plan'); } };
  }

  function spark(vals, color, lbl, goodLow) { const m = Math.max(...vals.map(Math.abs), 1e-9), pts = vals.map((v, i) => `${10 + i * 60},${30 - v / m * 22}`).join(' '); return `<svg viewBox="0 0 200 60" width="100%"><line x1="10" y1="30" x2="190" y2="30" stroke="#ccc"/><polyline points="${pts}" fill="none" stroke="${color}" stroke-width="2.5"/>${vals.map((v, i) => `<circle cx="${10 + i * 60}" cy="${30 - v / m * 22}" r="3.5" fill="${color}"/>`).join('')}<text x="2" y="58">${lbl}</text></svg>`; }
  function referenceCohort(n) { const r = E.rng(E.hashSeed('cohort|' + S.world.k + '|' + S.world.u)), list = []; for (let i = 0; i < n; i++) list.push(E.randomPlan(S.cand, r, i % 3 === 0)); return list; }
  function rFinal() {
    const w = S.world, wl = [{ k: w.k, u: w.u }], sim = E.simulate(S.cand, S.plan, w.k, w.u), res = E.evaluate(S.cand, S.plan, wl, S.w), m = res.raw;
    const cohort = referenceCohort(S.N - 1).map(p => E.evaluate(S.cand, p, wl, S.w).overall), rank = 1 + cohort.filter(v => v > res.overall).length;
    const planCode = E.encodePlan(S.cand, S.plan, { k: w.k, u: +w.u.toFixed(4) });
    const resCode = 'RES2.' + btoa(JSON.stringify({ p: planCode, k: w.k, u: +w.u.toFixed(4), w: AREA_ORDER.map(a => +S.w[a].toFixed(4)), a: AREA_ORDER.map(a => +res.areas[a].toFixed(2)), o: +res.overall.toFixed(2) })).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    const series = { fiscal: [sim.map(y => y.debt), 'Debt vs baseline (pp)'], poverty: [sim.map(y => y.pov), 'Poverty vs baseline (pp)'], social: [sim.map(y => y.im * 1000), 'Infant mortality (per million births)'], business: [sim.map(y => y.unemp), 'Unemployment vs baseline (pp)'] };
    const rawTxt = { fiscal: `${f(m.debt)} pp debt/GDP (60% end-year + 40% average)`, poverty: `${f(m.pov)} pp poverty, ${f(m.gini)} Gini pts (4-yr means, provisional)`, social: `${f(m.im, 3)} infant deaths per 1000 (4-yr mean; small effects)`, business: `${f(m.unemp)} pp unemployment (4-yr mean)` };
    app.innerHTML = `<h2>Four years, in full</h2><p class="sub">${S.cand === 'Lula' ? 'Lula' : 'Flávio Bolsonaro'} programme · your hidden world #${w.k} · mandate revealed below.</p>
    <div class="card"><div class="eyebrow">Overall grade under the voters' mandate</div><div class="score">${res.overall.toFixed(1)}</div><div>Rank <b>${rank}</b> of <b>${S.N}</b> (you + ${S.N - 1} simulated reference players) · equal-weights grade ${res.overallEqual.toFixed(1)}</div>
      <p class="muted" style="font-size:12.5px;margin:6px 0 0">Grade = Σ mandate weight × area score. Area score = % of 300 fixed reference plans you beat in your world (50 = typical, 100 = best). The mandate (how much voters care about each area) is drawn <i>after</i> you lock your plan.</p></div>
    <div class="cards" style="margin-top:10px">${AREA_ORDER.map(a => `<div class="card"><h3><span class="dot" style="background:${COL[a]}"></span>${AL[a]}${a === 'social' ? ' <span class="muted" style="font-size:11px">(infant-mortality proxy)</span>' : ''}</h3><div class="big">${res.areas[a].toFixed(0)}<span class="muted" style="font-size:14px"> / 100</span></div><div class="muted" style="font-size:12.5px">mandate weight ${(S.w[a] * 100).toFixed(0)}%</div>${spark(series[a][0], COL[a], series[a][1])}<div style="font-size:12.5px">${rawTxt[a]}</div></div>`).join('')}</div>
    <div class="card" style="margin-top:10px"><h3>Your four stances</h3><table><tr><th>Year</th><th>Ranked measures (1 = maximum)</th></tr>${S.plan.map((y, t) => `<tr><td>${t + 1}</td><td>${y.length ? y.slice().sort((a, b) => a.rank - b.rank).map(s => `${s.rank}. ${esc(E.actionById(S.cand, s.id).label)}`).join(' · ') : '<span class="muted">no measures (baseline)</span>'}</td></tr>`).join('')}</table></div>
    <div class="card" style="margin-top:10px"><h3>Submit to a cohort</h3><p class="muted" style="font-size:12.5px">Official grading uses the <b>plan code</b> only: the organiser re-scores everyone's plan in hidden worlds with a hidden mandate (<a href="grader.html">grader</a>). The result code is for practice replay.</p><div>Plan code</div><div class="codebox" id="pc">${planCode}</div><div style="margin-top:6px">Result code</div><div class="codebox">${resCode}</div></div>
    <div class="nav"><button class="ghost" id="again">Play again</button><button class="primary" id="other">Try the other candidate</button></div>`;
    $('#again').onclick = () => setStep('setup'); $('#other').onclick = () => { S.cand = S.cand === 'Lula' ? 'Flavio' : 'Lula'; const r = rnd(); S.world = { k: r[0] % E.EMU.worlds, u: (r[1] % 10000) / 10000 }; S.w = E.mandateFromSalt('p' + r[0] + '-' + r[1]); S.plan = [[], [], [], []]; S.year = 0; setStep('plan'); };
  }

  fetch('emulator.json').then(r => r.json()).then(j => { E.load(j); render(); }).catch(e => { app.innerHTML = '<div class="card bad">Could not load emulator.json: ' + esc(e.message) + '. Serve the folder over HTTP (GitHub Pages or <code>python -m http.server</code>).</div>'; });
})();
