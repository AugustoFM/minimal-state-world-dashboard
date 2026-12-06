# G0 audit report

Audit date: 2026-12-06. Scope: `PLAN_GAME_V2_draft.md`, the consolidated v2 plan, the v2 implementation, the real adapter/model, and the programme/config mappings.

## Findings

1. **Major — the draft and final action menus do not agree.**

   Evidence: the draft specifies 8 Lula and 10 Flavio actions, including Lula efficiency review, Flavio pension freeze, and Flavio health/education-floor indexing. The implemented v2 menu has 7 Lula and 8 Flavio actions (`presidency-game/v2/engine.js`). The consolidated plan says “Lula 7, Flavio 8,” but the request-to-implementation table does not enumerate the dropped actions.

   Fix: keep the consolidated 7/8 menu as authoritative and add a short manual note listing the three draft-only actions as excluded. Do not silently re-add them: the filed programme/config does not provide model-ready, candidate-specific parameters for all three.

2. **Major — several playable sizes are assumptions, not programme observations.**

   Evidence: `config/programs_2026.yaml` labels L3 transfers, L5 tax justice, F3 tax cuts, F5 privatisation, and parts of F8 as `size_source: assumption` or an assumption-based split. `engine.js` exposes these as programme ranges/assumptions, but the UI must preserve that distinction. The programme neutrality rules explicitly prohibit treating an unquantified direction as a measured amount.

   Fix: retain the tags already present in `engine.js`, and show “assumption” beside the size in the planner/manual. Never describe the midpoint as a forecast or as a filed number.

3. **Major — the displayed years are one year early.**

   Evidence: `PresidencyGameAdapter.base_year == 2025`, so the model and current UI generate 2026–2029. `programs_2026.yaml` says the term starts in 2027 and runs through 2030. The same mismatch is visible in `PLAN_GAME_V2.md` and `STATUS_G.md`.

   Fix: either set the game base year to 2026 while keeping the historical model baseline at 2025, or label the four rounds “Year 1–4 (model years 2026–2029; term years 2027–2030).” The second option is safer until all baseline input files are regenerated.

4. **Major — poverty and Gini were not identifiable from the v1 action library at package level.**

   Evidence: the draft correctly notes that the old library identifies composite levers, not pension versus efficiency versus investment, nor the individual revenue instruments. The real model does expose the necessary basis-run inputs: `scenario_package_gaps`, `scenario_revenue_by_instrument`, and `montecarlo.micro_for_draw`; `micro_for_draw` returns Gini and several poverty/poverty-gap measures. Thus the separation is feasible, but only through new one-lever/one-instrument micro runs.

   Fix: run a zero baseline plus a unit pulse for each of the 13 v2 levers in each of four pulse years, using the same draw and micro variants. Retain the model’s published units and signs; do not infer cross-effects from programme prose.

5. **Minor — the social metric is a narrow proxy.**

   Evidence: the v2 social area currently scores only infant mortality. `montecarlo.social_for_draw` also supplies education capacity and innovation outputs, while `micro_for_draw` supplies age-specific poverty/coverage-adjacent measures. These are not direct health-coverage or service-access measures, so the current label “Social coverage” can overstate what is measured.

   Fix: call the current metric “Infant mortality proxy” in the manual, and add a separately labelled coverage candidate only if its output is directly available from the model. G2 should export education capacity/innovation as optional, non-scoring diagnostics unless the product owner selects one.

6. **Minor — business environment is currently only unemployment.**

   Evidence: `src/macro.py` exposes `gdp_level_vs_s0_pct`, `gdp_per_capita`, `primary_balance_gdp`, and the model’s investment-rate inputs. `montecarlo.py` also exposes GDP, investment/capital and human-capital contribution outputs. These are available without inventing coefficients; formal-jobs output was not found in the model output contract.

   Fix: G2 should export GDP level versus S0, real investment/capital output if available from the corner, and primary balance. Use one of these as a clearly labelled business diagnostic only after deciding its direction and area weighting; do not invent “formal jobs.”

7. **Major — the current anti-gaming claim is not met.**

   Evidence: `node presidency-game/v2/engine_test.js` passes all 32 invariants. The current `gaming_test.js` run with 30 trials reports A2 mean scores of 94.11 (Lula) and 92.93 (Flavio), A3−A2 gaps of 0.85 and 0.66, and A2 beating every A1 in all trials. The configured target A2 median percentile <=85 is therefore not met; the consolidated plan correctly discloses this.

   Fix: keep the result disclosed and use the options in section 7 of the consolidated plan. Hidden worlds and mandate salt are not sufficient to make a public linear emulator resistant to optimisation.

8. **Minor — the client-side secrecy language needs careful wording.**

   Evidence: `engine.js` contains the full emulator, benchmark generation, and scoring logic. `worldsFromSalt` changes evaluation worlds, but the model and all response coefficients remain readable in the browser. A determined optimiser can reproduce the scoring function.

   Fix: describe this as measured uncertainty and cohort variation, not parameter secrecy or LLM resistance. If resistance is required, use a server-side private model or a human-judged defence round as already proposed in section 7.

9. **Major — the requested 30-plan fidelity comparison is not yet a committed acceptance result.**

   Evidence: the v2 emulator records a 48-plan holdout validation in `PLAN_GAME_V2.md` and `emulator.json`, but the G0 task asks for 30 random multi-year plans comparing direct `adapter.run_path` results with an emulator fitted from `game_data.json`. A targeted real-model baseline run completed successfully; the full microdata-backed batch is materially slower than the Node emulator and is not represented by a reproducible G0 output file.

   Fix: make the G2 validation script emit the requested plan count, indicator-wise max/median absolute errors, and p10–p90 spread in `emulator.json`. Treat that result as the authoritative fidelity check, rather than carrying forward the draft’s unverified regression claim.

## Basis-run estimate

The minimum separation design is 1 S0 run plus 13 levers × 4 pulse years per draw, with the same 64 draws used by the emulator. Each run must pass the complete macro/social/micro chain; the micro step is the expensive part. A practical implementation should batch all pulse scenarios into one `run_corner`/`micro_for_draw` call per draw, then compute response differences in memory. This preserves same-draw comparisons and avoids inventing coefficients.

## Overall verdict

The v2 implementation is directionally faithful and transparent about its largest limitation: a public linear emulator can be optimised. The blockers before treating the game as fully audited are the year-label mismatch and the missing per-lever micro/GDP validation requested by G2. The final 7/8 action menu is more defensible than the superseded draft menu, provided the manual explicitly records what was excluded and which sizes remain assumptions.
