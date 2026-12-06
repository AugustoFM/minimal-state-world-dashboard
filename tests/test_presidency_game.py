from __future__ import annotations

import json
from pathlib import Path

import pandas as pd
import pytest

from src import montecarlo
from src.macro import run_corner
from src.presidency_game import INDICATORS, PRIMARY_ACTIONS, PresidencyGameAdapter, validate_action_mappings


ROOT = Path(__file__).resolve().parents[1]


@pytest.fixture(scope="module")
def adapter() -> PresidencyGameAdapter:
    return PresidencyGameAdapter()


def test_action_sequence_is_deterministic(adapter: PresidencyGameAdapter) -> None:
    sequence = (PRIMARY_ACTIONS["Lula"][0],) * 4
    first = adapter.run_path("Lula", sequence, draw=adapter.draw(17))
    second = adapter.run_path("Lula", sequence, draw=adapter.draw(17))
    pd.testing.assert_frame_equal(first, second)
    assert len(first) == 4


def test_every_sequence_has_four_rounds() -> None:
    assert all(len(actions) ** 4 == 256 for actions in PRIMARY_ACTIONS.values())
    adapter = PresidencyGameAdapter()
    gaps = adapter.scenario_for_sequence((PRIMARY_ACTIONS["Lula"][0],) * 4, "Lula")["package_gaps_by_year"]
    assert all(value == 0.0 for path in gaps.values() for value in path.values())


def test_debt_is_carried_and_early_action_changes_later_debt(adapter: PresidencyGameAdapter) -> None:
    protected = adapter.run_path("Lula", (PRIMARY_ACTIONS["Lula"][0],) * 4, draw=adapter.draw(19))
    changed = adapter.run_path("Lula", (PRIMARY_ACTIONS["Lula"][1],) * 4, draw=adapter.draw(19))
    assert changed.loc[changed["round"].eq(1), "debt_gdp"].iloc[0] != protected.loc[protected["round"].eq(1), "debt_gdp"].iloc[0]
    assert changed.loc[changed["round"].eq(4), "debt_gdp"].iloc[0] != protected.loc[protected["round"].eq(4), "debt_gdp"].iloc[0]


def test_root_emulator_schema_and_validation() -> None:
    data = json.loads((ROOT / "presidency-game/emulator.json").read_text(encoding="utf-8"))
    assert data["worlds"] == 64
    assert len(data["R"]) == 64
    assert data["validation"]["n_plans"] == 50
    assert "poverty_218_change_vs_s0_pp" in data["indicators"]
    assert "gini_change_vs_s0_points" in data["indicators"]
    assert "gdp_level_vs_s0_pct" in data["indicators"]
    assert "primary_balance_gdp" in data["indicators"]


def test_action_mappings_exist() -> None:
    validate_action_mappings()


def test_candidate_actions_diverge(adapter: PresidencyGameAdapter) -> None:
    lula = adapter.run_path("Lula", ("expand_transfers_investment",) * 4, draw=adapter.draw(31))
    flavio = adapter.run_path("Flavio", ("tesourao_light_cuts",) * 4, draw=adapter.draw(31))
    assert not lula.equals(flavio)


def test_no_deviation_reproduces_current_law_s0(adapter: PresidencyGameAdapter) -> None:
    draw = montecarlo.central_draw(adapter.context["parameters"], adapter.context["inputs"])
    actual = adapter.run_path("Lula", ("fiscal_rule",) * 4, draw=draw)
    annual = adapter.context["grid"][(draw["profile_year"], draw["pension_gdp_per_worker_weight"])]
    annual = annual.loc[annual["year"].le(adapter.base_year + 4)]
    expected = run_corner(
        annual,
        adapter.context["population"],
        adapter.variant,
        montecarlo.parameters_for_draw(adapter.context["parameters"], draw),
        montecarlo.inputs_for_draw(adapter.context["inputs"], draw),
        "central",
        "transitory",
    )
    expected = expected.loc[expected["scenario"].eq("S0") & expected["year"].gt(adapter.base_year), ["year", "debt_gdp"]]
    pd.testing.assert_frame_equal(
        actual[["year", "debt_gdp"]].reset_index(drop=True), expected.reset_index(drop=True),
        check_exact=False, rtol=1e-9, atol=1e-9,
    )
