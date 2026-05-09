"""
LangChain tools — deterministic DB reads used by the agent.
These tools fetch live project data so the LLM can be grounded.
"""
import json
from typing import Optional
from langchain_core.tools import tool
from sqlmodel import Session, select
from app.db.database import engine
from app.db.models import (
    Project, ProjectCharter, WBSItem, Activity, Risk,
    Requirement, Stakeholder, CostItem, EVMSnapshot,
    QualityItem, Resource,
)
from app.core.evm import compute_evm, evm_narrative


def _session():
    return Session(engine)


@tool
def get_project_summary(project_id: int) -> str:
    """Get a summary of the project including name, description and status."""
    with _session() as s:
        project = s.get(Project, project_id)
        if not project:
            return f"Project {project_id} not found."
        charter = s.exec(
            select(ProjectCharter)
            .where(ProjectCharter.project_id == project_id)
            .order_by(ProjectCharter.version.desc())
        ).first()
        data = {
            "id": project.id,
            "name": project.name,
            "description": project.description,
            "status": project.status,
        }
        if charter:
            data["charter"] = {
                "objectives": charter.objectives,
                "scope": charter.scope,
                "constraints": charter.constraints,
            }
        return json.dumps(data, indent=2)


@tool
def get_wbs(project_id: int) -> str:
    """Get the Work Breakdown Structure for a project."""
    with _session() as s:
        items = s.exec(
            select(WBSItem).where(WBSItem.project_id == project_id)
            .order_by(WBSItem.wbs_code)
        ).all()
        if not items:
            return "No WBS items found for this project."
        result = [
            {"wbs_code": i.wbs_code, "title": i.title, "level": i.level,
             "is_work_package": i.is_work_package, "estimated_cost": i.estimated_cost}
            for i in items
        ]
        return json.dumps(result, indent=2)


@tool
def get_risks(project_id: int) -> str:
    """Get the risk register for a project."""
    with _session() as s:
        risks = s.exec(select(Risk).where(Risk.project_id == project_id)).all()
        if not risks:
            return "No risks registered for this project."
        result = [
            {"risk_id": r.risk_id, "title": r.title, "category": r.category,
             "probability": r.probability, "impact": r.impact,
             "score": r.risk_score, "strategy": r.strategy, "status": r.status}
            for r in risks
        ]
        return json.dumps(result, indent=2)


@tool
def get_requirements(project_id: int) -> str:
    """Get requirements for a project."""
    with _session() as s:
        reqs = s.exec(select(Requirement).where(Requirement.project_id == project_id)).all()
        if not reqs:
            return "No requirements found for this project."
        result = [
            {"req_id": r.req_id, "title": r.title, "category": r.category,
             "priority": r.priority, "status": r.status}
            for r in reqs
        ]
        return json.dumps(result, indent=2)


@tool
def calculate_evm_for_project(project_id: int) -> str:
    """Calculate and return EVM metrics for the latest EVM snapshot of a project."""
    with _session() as s:
        snapshot = s.exec(
            select(EVMSnapshot)
            .where(EVMSnapshot.project_id == project_id)
            .order_by(EVMSnapshot.created_at.desc())
        ).first()
        if not snapshot:
            return "No EVM data found. Please enter EVM values (BAC, PV, EV, AC) first."
        result = compute_evm(
            bac=snapshot.bac, pv=snapshot.pv,
            ev=snapshot.ev, ac=snapshot.ac,
            eac_method=snapshot.eac_method,
        )
        narrative = evm_narrative(result)
        return json.dumps({
            "metrics": {
                "bac": result.bac, "pv": result.pv, "ev": result.ev, "ac": result.ac,
                "cv": result.cv, "sv": result.sv,
                "cpi": result.cpi, "spi": result.spi,
                "eac": result.eac, "etc": result.etc, "vac": result.vac,
                "tcpi": result.tcpi,
            },
            "narrative": narrative,
            "warnings": result.warnings,
        }, indent=2)


@tool
def get_schedule(project_id: int) -> str:
    """Get the schedule activities for a project."""
    with _session() as s:
        acts = s.exec(select(Activity).where(Activity.project_id == project_id)).all()
        if not acts:
            return "No schedule activities found."
        result = [
            {"activity_id": a.activity_id, "title": a.title,
             "duration": a.duration, "is_critical": a.is_critical,
             "early_start": a.early_start, "early_finish": a.early_finish,
             "total_float": a.total_float}
            for a in acts
        ]
        return json.dumps(result, indent=2)


@tool
def get_cost_summary(project_id: int) -> str:
    """Get cost summary for a project including BAC and totals by WBS."""
    with _session() as s:
        costs = s.exec(select(CostItem).where(CostItem.project_id == project_id)).all()
        if not costs:
            return "No cost items found."
        total_est = sum(c.estimated_cost * (1 + c.contingency_percent / 100) for c in costs)
        total_actual = sum(c.actual_cost for c in costs)
        items = [
            {"description": c.description, "type": c.cost_type,
             "estimated": c.estimated_cost, "actual": c.actual_cost}
            for c in costs
        ]
        return json.dumps({
            "total_estimated_with_contingency": round(total_est, 2),
            "total_actual": round(total_actual, 2),
            "items": items,
        }, indent=2)


# Expose all tools as a list for agent use
ALL_TOOLS = [
    get_project_summary,
    get_wbs,
    get_risks,
    get_requirements,
    calculate_evm_for_project,
    get_schedule,
    get_cost_summary,
]
