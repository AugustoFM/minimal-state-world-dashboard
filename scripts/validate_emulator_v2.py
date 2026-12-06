"""Run the exact 50-plan holdout validation for an existing root emulator."""
from __future__ import annotations
import copy, json
import importlib.util
from pathlib import Path
import numpy as np

_spec = importlib.util.spec_from_file_location("build_emulator_v2", Path(__file__).with_name("build_emulator_v2.py"))
_build = importlib.util.module_from_spec(_spec)
assert _spec.loader is not None
_spec.loader.exec_module(_build)
IND, LEVERS, H, a, run_batch = _build.IND, _build.LEVERS, _build.H, _build.a, _build.run_batch

ROOT = Path(__file__).resolve().parents[1]
EMU_PATH = ROOT / "presidency-game/emulator.json"

def main() -> None:
    emu = json.loads(EMU_PATH.read_text())
    K = int(emu["worlds"])
    draws = [a.draw(int(emu["seed"]) + i, i) for i in range(K)]
    R = np.asarray(emu["R"], dtype=float)
    lever_names = list(LEVERS)
    rng = np.random.default_rng(7007)
    plans = []
    for i in range(50):
        levels = {}
        for _ in range(6):
            lev = lever_names[int(rng.integers(len(lever_names)))]
            t = int(rng.integers(1, 5))
            levels[(lev, t)] = float(rng.uniform(-0.8, 0.8))
        plans.append((i % min(K, 8), levels))
    errs, spread = [], []
    for k in range(min(K, 8)):
        group = [(i, lv) for i, (world, lv) in enumerate(plans) if world == k]
        names = {f"validation_{i}": lv for i, lv in group}
        batch = run_batch(draws[k], names)
        base = np.asarray(batch["baseline"], dtype=float)
        for i, lv in group:
            direct = np.asarray(batch[f"validation_{i}"], dtype=float) - base
            emu_direct = np.zeros_like(direct)
            for li, lev in enumerate(lever_names):
                for t in H:
                    value = lv.get((lev, t), 0.0)
                    if value:
                        emu_direct += value * R[k, li, t - 1]
            errs.append(np.abs(direct - emu_direct).max(axis=0))
            spread.append(np.abs(direct).max(axis=0))
    e, s = np.asarray(errs), np.asarray(spread)
    emu["validation"] = {
        "n_plans": len(errs),
        "max_abs_err": np.max(e, axis=0).round(5).tolist(),
        "median_abs_err": np.median(e, axis=0).round(5).tolist(),
        "median_abs_effect": np.median(s, axis=0).round(4).tolist(),
        "indicators": IND,
    }
    EMU_PATH.write_text(json.dumps(emu, separators=(",", ":")))
    print(json.dumps(emu["validation"], indent=2))

if __name__ == "__main__":
    main()
