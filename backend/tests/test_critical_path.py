import pytest
from app.core.critical_path import CPMActivity, compute_critical_path, CycleError


def make(id, title, duration, preds=None):
    return CPMActivity(id=id, title=title, duration=duration, predecessors=preds or [])


def test_single_activity():
    acts = [make(1, "A", 5)]
    result = compute_critical_path(acts)
    assert result[0].early_finish == 5
    assert result[0].is_critical is True


def test_sequential():
    acts = [make(1, "A", 3), make(2, "B", 4, [1]), make(3, "C", 2, [2])]
    result = compute_critical_path(acts)
    by_id = {a.id: a for a in result}
    assert by_id[3].early_finish == pytest.approx(9)
    assert all(a.is_critical for a in result)


def test_parallel_branches():
    # A(3) → C(2)
    # B(5) → C(2)  ← B is on critical path
    acts = [make(1, "A", 3), make(2, "B", 5), make(3, "C", 2, [1, 2])]
    result = compute_critical_path(acts)
    by_id = {a.id: a for a in result}
    assert by_id[3].early_finish == pytest.approx(7)
    assert by_id[2].is_critical is True
    assert by_id[1].is_critical is False  # A has float


def test_float_computed():
    acts = [make(1, "A", 3), make(2, "B", 5), make(3, "C", 2, [1, 2])]
    result = compute_critical_path(acts)
    by_id = {a.id: a for a in result}
    assert by_id[1].total_float == pytest.approx(2)  # B finishes 2 days later


def test_cycle_raises():
    acts = [make(1, "A", 3, [2]), make(2, "B", 3, [1])]
    with pytest.raises(CycleError):
        compute_critical_path(acts)


def test_invalid_predecessor_raises():
    acts = [make(1, "A", 3, [999])]
    with pytest.raises(ValueError, match="Predecessor 999 not found"):
        compute_critical_path(acts)
