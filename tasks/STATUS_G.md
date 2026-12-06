# STATUS — presidency game v2 (Claude -> Codex handoff, 2026-12-06)
- G1 DONE (Claude): presidency-game/v2/{index.html,game2.js,engine.js,grader.html,grader.js,styles2.css,manual2.html,emulator.json,engine_test.js,gaming_test.js,league_test.js,search.js,gaming_report.json}; scripts/build_emulator_v2.py; PLAN_GAME_V2.md.
- G0 AUDIT (Codex): PR open on `codex/g0-audit`; report in `tasks/G0_AUDIT_REPORT.md`. Findings: draft/final menu mismatch, 2026–2029 vs 2027–2030 labels, assumption-sized levers, and anti-gaming target not met. G2 remains the acceptance path for per-lever micro and GDP validation.
- G2 (Codex): tasks/G2_EMULATOR_MICRO.md — pending.
- G3 (Codex): tasks/G3_GAMING_PY.md — pending.
- Known open items: poverty/Gini provisional; social coverage = infant mortality (tiny effects); business = unemployment only; year offset 2026-29 vs 2027-30; gaming target (A2 <= 85) not met (see PLAN_GAME_V2.md section 5, options in section 7).
- How to run locally: cd presidency-game/v2 ; python -m http.server 8000 ; open http://localhost:8000/index.html ; node engine_test.js
