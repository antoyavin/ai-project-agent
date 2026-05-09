"""
Critical Path Method (CPM) — deterministic, no LLM.
Forward pass → backward pass → float → critical activities.
"""
from dataclasses import dataclass, field
from typing import Dict, List, Optional


@dataclass
class CPMActivity:
    id: int
    title: str
    duration: float
    predecessors: List[int] = field(default_factory=list)
    # Computed
    early_start: float = 0.0
    early_finish: float = 0.0
    late_start: float = 0.0
    late_finish: float = 0.0
    total_float: float = 0.0
    is_critical: bool = False


class CycleError(Exception):
    pass


def compute_critical_path(activities: List[CPMActivity]) -> List[CPMActivity]:
    """
    Perform full CPM analysis. Returns activities with computed dates.
    Raises CycleError if a circular dependency is detected.
    """
    by_id: Dict[int, CPMActivity] = {a.id: a for a in activities}

    # ── Topological sort (Kahn's algorithm) ──────────────────────────────────
    in_degree: Dict[int, int] = {a.id: 0 for a in activities}
    for a in activities:
        for pred_id in a.predecessors:
            if pred_id not in by_id:
                raise ValueError(f"Predecessor {pred_id} not found for activity {a.id}")
            in_degree[a.id] += 1

    queue = [a.id for a, deg in zip(activities, [in_degree[a.id] for a in activities]) if deg == 0]
    topo: List[int] = []
    in_deg_copy = dict(in_degree)

    while queue:
        node = queue.pop(0)
        topo.append(node)
        for a in activities:
            if node in a.predecessors:
                in_deg_copy[a.id] -= 1
                if in_deg_copy[a.id] == 0:
                    queue.append(a.id)

    if len(topo) != len(activities):
        raise CycleError("Circular dependency detected in activity network")

    # ── Forward pass (Early Start / Early Finish) ─────────────────────────────
    for aid in topo:
        act = by_id[aid]
        if not act.predecessors:
            act.early_start = 0.0
        else:
            act.early_start = max(by_id[p].early_finish for p in act.predecessors)
        act.early_finish = act.early_start + act.duration

    project_duration = max(a.early_finish for a in activities) if activities else 0.0

    # ── Backward pass (Late Start / Late Finish) ──────────────────────────────
    for aid in reversed(topo):
        act = by_id[aid]
        successors = [a for a in activities if aid in a.predecessors]
        if not successors:
            act.late_finish = project_duration
        else:
            act.late_finish = min(by_id[s.id].late_start for s in successors)
        act.late_start = act.late_finish - act.duration
        act.total_float = act.late_start - act.early_start
        act.is_critical = abs(act.total_float) < 1e-9

    return activities
