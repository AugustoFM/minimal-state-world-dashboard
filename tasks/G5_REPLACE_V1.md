# Task G5 — finish replacing v1 with v2 (Codex; needs git)
Claude has written the v2 game into the ROOT of `presidency-game/` (index.html, game.js, styles.css, manual.html, grader.html, grader.js, engine.js, emulator.json, tests). Claude cannot delete files, so please:
1. `git rm -r presidency-game/v2` (duplicate copy) and the orphaned v1 files: `presidency-game/game_data.json`, `presidency-game/MANUAL.md`, and the old `presidency-game/PLAN_GAME_V2_draft.md` if superseded. Keep `PLAN_GAME_V2.md`.
2. Fix any path that still references `v2/` or `game2.js`/`styles2.css`/`manual2.html` (grep the repo: README.md, dashboard/, docs/, PLAN_*.md, scripts/build_emulator_v2.py output path -> `presidency-game/emulator.json`, tests/, tasks/*.md).
3. Run `cd presidency-game && node engine_test.js && node gaming_test.js 12`; serve with `python -m http.server` and play one run: no player-count question must appear; the final page must offer "Download results file"; upload 2-3 downloaded files on grader.html (both modes) and confirm ranks render.
4. Raise the emulator validation sampler to exactly 50 plans (open item from G2) and rerun the build.
5. Commit on `codex/g5-replace-v1`, merge to main, push, and report in tasks/STATUS_G.md.
