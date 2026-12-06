(function () {
  const E = Engine, $ = s => document.querySelector(s), AREAS = E.AREAS;
  const un = s => { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return atob(s); };
  async function sha(s) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); }
  $('#salt').addEventListener('input', async e => { $('#hash').textContent = e.target.value ? await sha(e.target.value) : '—'; });
  document.querySelectorAll('input[name=m]').forEach(r => r.onchange = () => { $('#off').style.display = document.querySelector('input[name=m]:checked').value === 'official' ? '' : 'none'; });
  let FILES = [];
  document.addEventListener('change', async e => { if (e.target.id !== 'files') return; FILES = []; for (const f of e.target.files) { try { const o = JSON.parse(await f.text()); if (o.format !== 'four-years-to-decide-result') throw new Error('not a results file'); FILES.push({ name: o.player || f.name.replace(/\.json$/, ''), o }); } catch (err) { FILES.push({ name: f.name, err: err.message }); } } $('#fl').textContent = FILES.filter(x => x.o).length + ' file(s) read' + (FILES.some(x => x.err) ? '; skipped: ' + FILES.filter(x => x.err).map(x => x.name + ' (' + x.err + ')').join(', ') : ''); });
  function parseFile(x) { const d = E.decodePlan(x.o.plan_code); return { name: x.name, cand: d.cand, plan: d.plan, claim: { k: x.o.world.k, u: x.o.world.u, w: x.o.mandate, o: x.o.overall } }; }
  function parse(line) { let name = '', code = line.trim(); if (code.includes('\t')) { [name, code] = code.split('\t'); } if (code.startsWith('RES2.')) { const o = JSON.parse(un(code.slice(5))); const d = E.decodePlan(o.p); return { name: name || 'player', cand: d.cand, plan: d.plan, claim: o }; } const d = E.decodePlan(code); return { name: name || 'player', cand: d.cand, plan: d.plan }; }
  const bar = v => `<div class="bar" style="width:90px;display:inline-block"><i style="width:${v}%"></i></div> ${v.toFixed(0)}`;
  fetch('emulator.json').then(r => r.json()).then(E.load).then(() => {
    $('#run').onclick = () => {
      const mode = document.querySelector('input[name=m]:checked').value, N = +$('#N').value || 1, lines = $('#codes').value.split('\n').filter(x => x.trim()), errs = [], rows = [];
      const salt = $('#salt').value; if (mode === 'official' && !salt) { $('#out').innerHTML = '<div class="card bad">Enter the organiser salt.</div>'; return; }
      const cands = { Lula: 1, Flavio: 1 };
      lines.forEach((l, i) => { try { rows.push({ i, ...parse(l) }); } catch (e) { errs.push(`line ${i + 1}: ${e.message}`); } });
      FILES.forEach((x, i) => { if (x.err) { errs.push(`${x.name}: ${x.err}`); return; } try { rows.push({ i: 'file ' + x.name, ...parseFile(x) }); } catch (e) { errs.push(`${x.name}: ${e.message}`); } });
      const out = [];
      for (const cand of ['Lula', 'Flavio']) {
        const grp = rows.filter(r => r.cand === cand); if (!grp.length) continue;
        let worlds, w;
        if (mode === 'official') { worlds = E.worldsFromSalt(salt + '|' + cand, +$('#nw').value || 8, +$('#sig').value || 0); w = E.mandateFromSalt(salt + '|' + cand); }
        const entries = grp.map(r => {
          if (mode === 'replay') { if (!r.claim) { errs.push(`${r.name}: no result claim`); return null; } const ws = [{ k: r.claim.k, u: r.claim.u }], mw = {}; AREAS.forEach((a, j) => { mw[a] = r.claim.w[j]; }); const ev = E.evaluate(cand, r.plan, ws, mw); const ok = Math.abs(ev.overall - r.claim.o) < 0.06; if (!ok) errs.push(`${r.name}: claimed ${r.claim.o} but replay gives ${ev.overall.toFixed(2)} — MISMATCH`); return { name: r.name, areas: ev.areas, overall: ev.overall, flag: ok ? '' : 'mismatch' }; }
          const ev = E.evaluate(cand, r.plan, worlds, w); return { name: r.name, areas: ev.areas, overall: ev.overall, flag: '' };
        }).filter(Boolean);
        let fill = 0; const single = new Set(rows.map(r => r.cand)).size === 1; if ($('#fill').checked && single && entries.length < N) { fill = N - entries.length; const rr = E.rng(E.hashSeed('fill|' + salt + cand)); const ws = mode === 'official' ? worlds : [{ k: 0, u: .5 }]; for (let i = 0; i < fill; i++) { const ev = E.evaluate(cand, E.randomPlan(cand, rr, i % 3 === 0), ws, w); entries.push({ name: 'ref-' + (i + 1), areas: ev.areas, overall: ev.overall, flag: 'simulated' }); } }
        const g = E.gradeCohort(entries, N); out.push({ cand, g, w, fill, mode });
      }
      let html = errs.length ? `<div class="card bad"><b>Notes</b><br>${errs.map(x => x.replace(/</g, '&lt;')).join('<br>')}</div>` : '';
      for (const o of out) {
        html += `<div class="card" style="margin-top:10px"><h3>${o.cand === 'Lula' ? 'Lula programme' : 'Flávio programme'} — cohort of ${o.g.N} (${o.g.submitted - o.fill} submitted${o.fill ? ', ' + o.fill + ' simulated' : ''})</h3>${o.w ? `<p class="muted" style="font-size:12.5px">Hidden mandate (revealed now): ${AREAS.map(a => E.AREA_LABEL[a] + ' ' + (o.w[a] * 100).toFixed(0) + '%').join(' · ')}</p>` : ''}
        <table><tr><th>Overall rank</th><th>Player</th><th>Overall</th>${AREAS.map(a => `<th>${E.AREA_LABEL[a]} (rank)</th>`).join('')}<th></th></tr>${o.g.rows.map(r => `<tr><td><b>${r.rank_overall}</b></td><td>${r.name}</td><td>${r.overall.toFixed(1)}</td>${AREAS.map(a => `<td>${bar(r.areas[a])} (#${r['rank_' + a]})</td>`).join('')}<td>${r.flag || ''}</td></tr>`).join('')}</table></div>`;
      }
      html += (out.length > 1 ? '<p class="muted" style="font-size:12.5px">Players who chose different candidates have different menus, so they are ranked in separate tables and no simulated players are added.</p>' : '') + `<p class="muted" style="font-size:12.5px;margin-top:8px">Ties share a rank. Identical or near-identical plans will tie — copying a solver's plan earns at most a shared position.</p>`;
      $('#out').innerHTML = html || '<div class="card">No valid codes.</div>';
    };
  });
})();
