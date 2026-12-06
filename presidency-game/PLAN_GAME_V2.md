# Presidency game v2 — consolidated plan (Claude, 2026-12-06; revised after 2 Claude reviews; Codex audit G0 pending)

## 1. Request -> implementation map
| Request | v2 |
|---|---|
| <=10 actions per candidate by area | Lula 7, Flavio 8 playable (fiscal / poverty / social coverage / business). Unplayable programme items listed in manual (not modelled). |
| pick <=5, rank 1-5 (1 = max) | Per year; rank -> intensity 100/80/60/40/20 % of programme size; unchosen = 0 |
| graphics to decide | live: area-score range bars across 16 model worlds, debt/GDP fan vs baseline, fiscal-impulse breakdown |
| results per area, no VSL | 4 area scorecards + per-year sparklines; VSL removed |
| grading, N players input | area score = % of 300 fixed reference plans beaten; overall = mandate-weighted; N input in game (simulated cohort) and in grader (real plan codes, filled with labelled simulated players) |
| reviews | 2 Claude reviews done (below); Codex audit = tasks/G0_AUDIT.md (pending) |
| anti-LLM reverse engineering | See section 5: NOT achieved by obscurity; measured and disclosed; options in 7 |

## 2. Review findings and how the plan changed
Economics reviewer: (B1) end-year scoring favours last-year actions -> flows scored as 4-year means, debt 60% end + 40% mean; (B2) library sizes grow with year chosen (pace x h) -> v2 uses programme-sized levels per year, no h-scaling, privatisation capped by 0.5pp/yr = 2pp total; (M3) 'LC200 discipline' not calibratable from library -> now calibrated from real single-lever model runs; (M4) record-trend split is an assumption -> tagged `record trend`; (M5) neutrality/asymmetry & denied 'mid' scenario -> reported scenarios removed from the playable set; sizes tagged programme / range / assumption / record; (M6) linear rank scaling untested -> model is linear in level (probe: +/-0.5, 1.0 pulses exact), mapping declared a game rule; (M7) infant mortality flat -> labelled 'small effects', G2 to add coverage outputs; (m9) business env = unemployment only until GDP/investment output exists; (m11) year labels -> disclosed offset.
Game-design reviewer: (B1) client-side seed readable -> official mode scores plans organiser-side with salt-derived worlds + hidden mandate; salt committed by SHA-256; (B2) search space is a red herring, response is linear -> accepted and measured; (B7) wrong threat model -> adversary tiers A0-A3 + 12-optimiser league; (M8) mean-of-ranks unstable -> percentile vs fixed benchmark, mandate weights, ties within 1 point share rank; (M4) forged scores -> grader re-scores plans, replay check for result codes; (M11) UX heavy -> kept the user's 5-slot ranking (explicit request) but added copy-last-year, live charts, rank bars.

## 3. Engine
y = baseline_world + sum_{lever,t<=r} level[lever,t] * R[world][lever][t->r]; R from 13 real-model unit pulses x 4 years x 64 parameter draws (scripts/build_emulator_v2.py; macro + social chain of src/presidency_game.py). Hold-out validation vs the real model is recorded in `emulator.json -> validation`; poverty/Gini use per-lever micro responses. 32 unit tests (engine_test.js).

## 4. Grading
Area percentile vs 300 fixed reference plans in the same world(s); overall = sum(mandate weight x area score), mandate = Dirichlet-like weights (floor 0.1) from the salt (official) or random (practice), shown at the end. Rank per area and overall; N input; tie band 1 point.

## 5. Gaming-resistance results (measured, not asserted) — gaming_test.js, 30 trials/candidate, 8 hidden worlds, sigma 0.3
A0 random ~49-50; A1 rule of thumb ~60-65; A2 public-model optimiser ~93-94 (beats every A1 in 100% of trials); A3 (knows hidden worlds+mandate) +0.7 to +0.9 over A2. Optimiser league (12): one Lula plan wins 38%, one Flavio plan 35% (chance 8%) -> a robust near-best plan exists. CONCLUSION: with a public deterministic model, an LLM-built optimiser works; hidden worlds/mandate/sigma buy <1 point. Pre-stated target "A2 median percentile <= 85" is NOT met. What the design does guarantee: identical plans tie; trade-offs are real (fiscal-optimal plan scores 6-38 in poverty/business); the grader never trusts client scores.

## 6. Acceptance tests
Run `cd presidency-game ; node engine_test.js ; node gaming_test.js 12 ; node league_test.js`. The emulator validation is recorded in `emulator.json`.

## 7. Options if LLM use must be ineffective (decision for the project owner)
(a) Hidden server-side model: tiny Cloudflare Worker/Apps Script holds a private perturbed emulator (secret coefficients), returns only outcomes; players' solver can only query it (rate-limit). Strongest; needs hosting. (b) Add a graded justification/defence round (human judgement) — LLM-resistant by design. (c) Sequential real-time rounds in class with unseen shock cards. (d) Accept: treat optimisation as skill, rank ties, make the lesson the trade-offs.

## 8. Work split
Claude: G1 (this implementation) done. Codex: G0 audit; G2 per-lever micro runs (poverty/Gini, GDP/investment/primary balance outputs) and emulator re-fit; G3 reproduce gaming tests in Python on real-model outputs; G4 optional server-side option (a).
