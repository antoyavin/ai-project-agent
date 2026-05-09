"""Strict unit tests for EVM formulas."""
import pytest
from app.core.evm import compute_evm, evm_narrative


def test_healthy_project():
    r = compute_evm(bac=100_000, pv=50_000, ev=55_000, ac=48_000)
    assert r.cv == pytest.approx(7_000)
    assert r.sv == pytest.approx(5_000)
    assert r.cpi == pytest.approx(55_000 / 48_000)
    assert r.spi == pytest.approx(55_000 / 50_000)
    assert r.eac == pytest.approx(100_000 / (55_000 / 48_000))
    assert r.etc == pytest.approx(r.eac - 48_000)
    assert r.vac == pytest.approx(100_000 - r.eac)
    assert r.warnings == []


def test_over_budget():
    r = compute_evm(bac=100_000, pv=50_000, ev=40_000, ac=55_000)
    assert r.cv < 0
    assert r.cpi < 1.0
    assert r.eac > r.bac


def test_behind_schedule():
    r = compute_evm(bac=100_000, pv=60_000, ev=40_000, ac=40_000)
    assert r.sv < 0
    assert r.spi < 1.0


def test_eac_remaining_method():
    r = compute_evm(bac=100_000, pv=50_000, ev=40_000, ac=45_000, eac_method="remaining")
    assert r.eac == pytest.approx(45_000 + (100_000 - 40_000))


def test_eac_cpi_method():
    r = compute_evm(bac=100_000, pv=50_000, ev=40_000, ac=45_000, eac_method="cpi")
    expected_cpi = 40_000 / 45_000
    assert r.eac == pytest.approx(100_000 / expected_cpi)


def test_divide_by_zero_ac():
    r = compute_evm(bac=100_000, pv=50_000, ev=40_000, ac=0)
    assert r.cpi is None
    assert any("AC is 0" in w for w in r.warnings)


def test_divide_by_zero_pv():
    r = compute_evm(bac=100_000, pv=0, ev=0, ac=0)
    assert r.spi is None
    assert any("PV is 0" in w for w in r.warnings)


def test_ev_exceeds_bac_warning():
    r = compute_evm(bac=100_000, pv=100_000, ev=110_000, ac=90_000)
    assert any("EV exceeds BAC" in w for w in r.warnings)


def test_tcpi_computed():
    r = compute_evm(bac=100_000, pv=50_000, ev=40_000, ac=45_000)
    expected = (100_000 - 40_000) / (100_000 - 45_000)
    assert r.tcpi == pytest.approx(expected)


def test_narrative_generated():
    r = compute_evm(bac=100_000, pv=50_000, ev=40_000, ac=55_000)
    narrative = evm_narrative(r)
    assert "over budget" in narrative.lower() or "CPI" in narrative


def test_negative_bac_warning():
    r = compute_evm(bac=-1000, pv=0, ev=0, ac=0)
    assert any("BAC must be" in w for w in r.warnings)
