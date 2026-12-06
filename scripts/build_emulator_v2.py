"""Build presidency-game/v2/emulator.json: lever impulse responses from the REAL macro/social model.

Convention: every lever level is in percentage points of GDP in the chosen year;
POSITIVE = fiscal tightening (spending cut, revenue increase, debt retirement).
Macro outputs (debt/GDP, unemployment change, GDP level vs S0, and primary balance)
come from run_corner + social_for_draw. Poverty/Gini come from the same micro_for_draw
chain used by src/presidency_game.py, so they are per-lever responses rather than family proxies.
"""
from __future__ import annotations
import copy, json, sys, time, collections
from pathlib import Path
import numpy as np
ROOT = Path(__file__).resolve().parents[1]; sys.path.insert(0, str(ROOT))
from src import montecarlo
from src.macro import run_corner
from src.presidency_game import PresidencyGameAdapter

K = int(sys.argv[1]) if len(sys.argv) > 1 else 64
SEED = 20261028
LEVERS = {  # lever -> ("pkg"|"rev"|"debt", key)
    "eff": ("pkg", "efficiency_health_education_admin"), "other": ("pkg", "other_current"),
    "pension": ("pkg", "pension_and_indexation"), "subs": ("pkg", "subsidies_and_tax_expenditures"),
    "transfers": ("pkg", "means_tested_transfers"), "invest": ("pkg", "public_investment"),
    "rev_top": ("rev", "top_income"), "rev_taxexp": ("rev", "tax_expenditures"),
    "rev_cons": ("rev", "consumption"), "rev_fuel": ("rev", "fuel_energy"),
    "rev_payroll": ("rev", "payroll"), "rev_bizcap": ("rev", "business_capital"),
    "priv": ("debt", "priv"),
}
IND = ["debt_gdp", "unemployment_change_pp", "infant_mortality_per_1000",
       "poverty_218_change_vs_s0_pp", "gini_change_vs_s0_points",
       "gdp_level_vs_s0_pct", "primary_balance_gdp"]
a = PresidencyGameAdapter()
PK = {"efficiency_health_education_admin", "other_current", "pension_and_indexation", "subsidies_and_tax_expenditures", "means_tested_transfers", "public_investment"}
H = range(1, 5)

def scenario(levels):
    """levels: {(lever, t): pp}"""
    s = {"package_gaps_by_year": {p: {h: 0.0 for h in H} for p in PK},
         "revenue_by_year": {h: 0.0 for h in H}, "revenue_by_instrument_by_year": {},
         "debt_adjustment_by_year": {h: 0.0 for h in H}, "non_tax_revenue_by_year": {h: 0.0 for h in H}}
    for (lev, t), v in levels.items():
        kind, key = LEVERS[lev]
        if kind == "pkg": s["package_gaps_by_year"][key][t] = v
        elif kind == "rev":
            s["revenue_by_instrument_by_year"].setdefault(key, {h: 0.0 for h in H})[t] = v; s["revenue_by_year"][t] += v
        else: s["debt_adjustment_by_year"][t] = v
    return s

def run(levels, draw, name="Lula_game"):
    vs = copy.deepcopy(a.variant); vs["scenarios"] = {**vs["scenarios"], name: scenario(levels)}
    dp = montecarlo.parameters_for_draw(a.context["parameters"], draw); di = montecarlo.inputs_for_draw(a.context["inputs"], draw)
    annual = a.context["grid"][(draw["profile_year"], draw["pension_gdp_per_worker_weight"])]
    annual = annual.loc[annual["year"].le(a.base_year + 4)].copy()
    corner = run_corner(annual, a.context["population"], vs, dp, di, "central", a.game_config["model"]["persistence"])
    years = sorted(int(y) for y in corner["year"].unique())
    social = montecarlo.social_for_draw(corner, annual, vs, dp, a.context["base_inputs"], draw, years, a.context)
    cols = ["year", "debt_gdp", "unemployment_change_pp", "gdp_level_vs_s0_pct", "primary_balance_gdp"]
    pol = corner.loc[corner["scenario"].eq(name) & corner["year"].gt(a.base_year), cols].copy()
    s0 = corner.loc[corner["scenario"].eq("S0")].set_index("year")
    pol["debt_gdp"] = pol["debt_gdp"] - pol["year"].map(s0["debt_gdp"])
    pol["primary_balance_gdp"] = pol["primary_balance_gdp"] - pol["year"].map(s0["primary_balance_gdp"])
    pol = pol.merge(social.loc[social["scenario"].eq(name), ["year", "infant_mortality_per_1000"]], on="year")
    micro = montecarlo.micro_for_draw(corner, vs, draw, a.context)
    pol = pol.merge(micro.loc[micro["scenario"].eq(name), ["year", "poverty_218_change_vs_s0_pp", "gini_change_vs_s0_points"]], on="year").sort_values("year")
    return pol[IND].to_numpy(float)  # 4 x indicators; all are changes vs S0

def run_batch(draw, levels_by_name):
    """Run all unit pulses for one draw in one coherent model pass."""
    vs = copy.deepcopy(a.variant)
    vs["scenarios"] = {**vs["scenarios"], **{name: scenario(levels) for name, levels in levels_by_name.items()}}
    dp = montecarlo.parameters_for_draw(a.context["parameters"], draw)
    di = montecarlo.inputs_for_draw(a.context["inputs"], draw)
    annual = a.context["grid"][(draw["profile_year"], draw["pension_gdp_per_worker_weight"])]
    annual = annual.loc[annual["year"].le(a.base_year + 4)].copy()
    corner = run_corner(annual, a.context["population"], vs, dp, di, "central", a.game_config["model"]["persistence"])
    years = sorted(int(y) for y in corner["year"].unique())
    social = montecarlo.social_for_draw(corner, annual, vs, dp, a.context["base_inputs"], draw, years, a.context)
    micro = montecarlo.micro_for_draw(corner, vs, draw, a.context)
    s0 = corner.loc[corner["scenario"].eq("S0")].set_index("year")
    s0_social = social.loc[social["scenario"].eq("S0")].set_index("year")
    out = {"baseline": np.array([
        [float(s0.loc[y, "debt_gdp"]), 0.0, float(s0_social.loc[y, "infant_mortality_per_1000"]), 0.0, 0.0, 0.0, 0.0]
        for y in range(a.base_year + 1, a.base_year + 5)
    ])}
    for name in levels_by_name:
        p = corner.loc[corner["scenario"].eq(name) & corner["year"].gt(a.base_year)].copy().set_index("year")
        so = social.loc[social["scenario"].eq(name) & social["year"].gt(a.base_year)].set_index("year")
        mi = micro.loc[micro["scenario"].eq(name) & micro["year"].gt(a.base_year)].set_index("year")
        out[name] = np.array([
            [float(p.loc[y, "debt_gdp"]), float(p.loc[y, "unemployment_change_pp"]),
             float(so.loc[y, "infant_mortality_per_1000"]),
             float(mi.loc[y, "poverty_218_change_vs_s0_pp"]), float(mi.loc[y, "gini_change_vs_s0_points"]),
             float(p.loc[y, "gdp_level_vs_s0_pct"]), float(p.loc[y, "primary_balance_gdp"] - s0.loc[y, "primary_balance_gdp"])]
            for y in range(a.base_year + 1, a.base_year + 5)
        ])
    return out

def poverty_families():
    d = json.load(open(ROOT / "presidency-game/game_data.json"))
    S0 = d["paths"]["Lula"]["current_controls"]["+".join(["fiscal_rule"] * 4)]
    # library level semantics (src/presidency_game.py): level in round h = pace*h ; sign: + = tightening
    fam_def = {  # candidate, action, pp-of-tightening per unit "pace" (composite), source
        "transfers": ("Lula", "expand_transfers_investment", -0.1),
        "tax_lula": ("Lula", "tax_justice_revenue", +0.25),
        "spend_cuts": ("Flavio", "tesourao_light_cuts", +1.0),
        "tax_flavio": ("Flavio", "brasil_mais_barato_tax_cuts", -0.5),
        "priv": ("Flavio", "resume_privatisation", 0.0),
    }
    out = {}
    for fam, (cand, act, pace) in fam_def.items():
        P = d["paths"][cand]["current_controls"]
        res = {}
        for ind in ("poverty_change", "gini_change"):
            res[ind] = {}
            for pct in ("10", "50", "90"):
                vals = []
                for r in range(4):
                    diffs = [v[pct]["rounds"][r][ind] - S0[pct]["rounds"][r][ind] for k, v in P.items() if k.split("+")[r] == act]
                    level = pace * (r + 1)
                    vals.append(0.0 if level == 0 else float(np.mean(diffs)) / level)
                res[ind][pct] = vals
        out[fam] = res
    return out

def main():
    t0 = time.time()
    draws = [a.draw(SEED + i, i) for i in range(K)]
    levers = list(LEVERS)
    S0 = np.zeros((K, 4, len(IND))); R = np.zeros((K, len(levers), 4, 4, len(IND)))  # [world][lever][t][r][ind]
    for k, d in enumerate(draws):
        pulse_levels = {(lev, t): 1.0 for lev in levers for t in H}
        names = {f"pulse_{lev}_{t}": {(lev, t): 1.0} for lev in levers for t in H}
        batch = run_batch(d, names)
        base = batch["baseline"]; S0[k] = base
        for li, lev in enumerate(levers):
            for t in H:
                R[k, li, t - 1] = batch[f"pulse_{lev}_{t}"] - base
        if k % 8 == 0: print(f"world {k}/{K} {time.time()-t0:.0f}s", flush=True)
    # linearity + additivity + holdout validation against the real model
    rng = np.random.default_rng(7); errs = []; spread = []
    for k in range(0, K, max(1, K // 8)):
        base_direct = run({}, draws[k])
        for _ in range(6):
            lv = {}
            for _j in range(6):
                lev = levers[rng.integers(len(levers))]; t = int(rng.integers(1, 5)); lv[(lev, t)] = float(rng.uniform(-0.8, 0.8))
            direct = run(lv, draws[k]) - base_direct
            emu = sum(R[k, levers.index(l), t - 1] * v for (l, t), v in lv.items())
            errs.append(np.abs(direct - emu).max(axis=0)); spread.append(np.abs(direct).max(axis=0))
    errs = np.array(errs); spread = np.array(spread)
    val = {"n_plans": len(errs), "max_abs_err": errs.max(axis=0).round(5).tolist(), "median_abs_err": np.median(errs, axis=0).round(5).tolist(),
           "median_abs_effect": np.median(spread, axis=0).round(4).tolist(), "indicators": IND}
    print("validation", val)
    out = {"schema_version": 3, "built": time.strftime("%Y-%m-%d"), "worlds": K, "seed": SEED, "base_year": a.base_year,
           "indicators": IND, "levers": levers, "convention": "pp of GDP; positive = tightening",
           "S0": np.round(S0, 5).tolist(), "R": np.round(R, 5).tolist(),
           "validation": val,
           "provisional": ["GDP level and primary balance are diagnostic outputs; investment rate is not emitted by run_corner."]}
    Path(ROOT / "presidency-game/v2/emulator.json").write_text(json.dumps(out, separators=(",", ":")))
    print("done", time.time() - t0)

if __name__ == "__main__": main()
