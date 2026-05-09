from datetime import datetime, date, UTC
from typing import Optional, List
from sqlmodel import SQLModel, Field, Column, JSON
import sqlalchemy as sa


# ── LLM Settings (singleton, id=1) ─────────────────────────────────────────
class LLMSettings(SQLModel, table=True):
    __tablename__ = "llm_settings"
    id: Optional[int] = Field(default=None, primary_key=True)
    provider: str = Field(default="openai_compatible")
    base_url: str = Field(default="https://api.openai.com/v1")
    api_key: Optional[str] = Field(default=None)
    model: str = Field(default="gpt-4o-mini")
    temperature: float = Field(default=0.3)


# ── Projects ────────────────────────────────────────────────────────────────
class Project(SQLModel, table=True):
    __tablename__ = "projects"
    id: Optional[int] = Field(default=None, primary_key=True)
    name: str
    description: Optional[str] = None
    status: str = Field(default="active")  # active | on_hold | closed
    created_at: datetime = Field(default_factory=lambda: datetime.now(UTC).replace(tzinfo=None))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(UTC).replace(tzinfo=None))


# ── Project Charter ─────────────────────────────────────────────────────────
class ProjectCharter(SQLModel, table=True):
    __tablename__ = "project_charters"
    id: Optional[int] = Field(default=None, primary_key=True)
    project_id: int = Field(foreign_key="projects.id")
    version: int = Field(default=1)
    objectives: Optional[str] = None
    scope: Optional[str] = None
    out_of_scope: Optional[str] = None
    constraints: Optional[str] = None
    assumptions: Optional[str] = None
    deliverables: Optional[str] = None
    success_criteria: Optional[str] = None
    sponsor: Optional[str] = None
    budget_estimate: Optional[float] = None
    timeline: Optional[str] = None
    content_md: Optional[str] = None  # Full AI-generated Markdown
    created_at: datetime = Field(default_factory=lambda: datetime.now(UTC).replace(tzinfo=None))


# ── Stakeholders ────────────────────────────────────────────────────────────
class Stakeholder(SQLModel, table=True):
    __tablename__ = "stakeholders"
    id: Optional[int] = Field(default=None, primary_key=True)
    project_id: int = Field(foreign_key="projects.id")
    name: str
    role: Optional[str] = None
    organization: Optional[str] = None
    email: Optional[str] = None
    power: int = Field(default=3)        # 1-5
    interest: int = Field(default=3)     # 1-5
    engagement_level: str = Field(default="neutral")  # unaware/resistant/neutral/supportive/leading
    engagement_plan: Optional[str] = None
    notes: Optional[str] = None


# ── Requirements ────────────────────────────────────────────────────────────
class Requirement(SQLModel, table=True):
    __tablename__ = "requirements"
    id: Optional[int] = Field(default=None, primary_key=True)
    project_id: int = Field(foreign_key="projects.id")
    req_id: str  # REQ-001
    title: str
    description: Optional[str] = None
    category: str = Field(default="functional")  # functional/non-functional/business/technical
    source: Optional[str] = None
    priority: str = Field(default="medium")  # low/medium/high/critical
    status: str = Field(default="draft")  # draft/approved/deferred/rejected
    rationale: Optional[str] = None
    linked_deliverables: Optional[str] = None  # comma-separated WBS codes
    linked_tests: Optional[str] = None


# ── WBS Items ───────────────────────────────────────────────────────────────
class WBSItem(SQLModel, table=True):
    __tablename__ = "wbs_items"
    id: Optional[int] = Field(default=None, primary_key=True)
    project_id: int = Field(foreign_key="projects.id")
    wbs_code: str   # e.g. 1.2.3
    title: str
    description: Optional[str] = None
    parent_id: Optional[int] = Field(default=None, foreign_key="wbs_items.id")
    level: int = Field(default=1)
    is_work_package: bool = Field(default=False)
    deliverable: Optional[str] = None
    responsible: Optional[str] = None
    estimated_cost: Optional[float] = None
    estimated_duration: Optional[float] = None  # days
    wbs_dictionary: Optional[str] = None  # JSON string


# ── Schedule Activities ──────────────────────────────────────────────────────
class Activity(SQLModel, table=True):
    __tablename__ = "activities"
    id: Optional[int] = Field(default=None, primary_key=True)
    project_id: int = Field(foreign_key="projects.id")
    wbs_item_id: Optional[int] = Field(default=None, foreign_key="wbs_items.id")
    activity_id: str   # ACT-001
    title: str
    description: Optional[str] = None
    duration: float = Field(default=1.0)  # days
    predecessors: Optional[str] = None    # JSON list of activity IDs (int)
    resource_names: Optional[str] = None  # comma-separated
    is_milestone: bool = Field(default=False)
    # CPM computed fields
    early_start: Optional[float] = None
    early_finish: Optional[float] = None
    late_start: Optional[float] = None
    late_finish: Optional[float] = None
    total_float: Optional[float] = None
    is_critical: bool = Field(default=False)


# ── Costs ───────────────────────────────────────────────────────────────────
class CostItem(SQLModel, table=True):
    __tablename__ = "cost_items"
    id: Optional[int] = Field(default=None, primary_key=True)
    project_id: int = Field(foreign_key="projects.id")
    wbs_item_id: Optional[int] = Field(default=None, foreign_key="wbs_items.id")
    description: str
    cost_type: str = Field(default="labor")  # labor/material/equipment/subcontract/other
    estimated_cost: float = Field(default=0.0)
    actual_cost: float = Field(default=0.0)
    contingency_percent: float = Field(default=0.0)


# ── EVM Snapshots ────────────────────────────────────────────────────────────
class EVMSnapshot(SQLModel, table=True):
    __tablename__ = "evm_snapshots"
    id: Optional[int] = Field(default=None, primary_key=True)
    project_id: int = Field(foreign_key="projects.id")
    status_date: str  # ISO date string
    bac: float        # Budget at Completion
    pv: float         # Planned Value
    ev: float         # Earned Value
    ac: float         # Actual Cost
    eac_method: str = Field(default="cpi")  # cpi / remaining / tcpi
    # Computed
    cv: Optional[float] = None
    sv: Optional[float] = None
    cpi: Optional[float] = None
    spi: Optional[float] = None
    eac: Optional[float] = None
    etc: Optional[float] = None
    vac: Optional[float] = None
    tcpi: Optional[float] = None
    narrative: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(UTC).replace(tzinfo=None))


# ── Risk Register ────────────────────────────────────────────────────────────
class Risk(SQLModel, table=True):
    __tablename__ = "risks"
    id: Optional[int] = Field(default=None, primary_key=True)
    project_id: int = Field(foreign_key="projects.id")
    risk_id: str   # RISK-001
    title: str
    description: Optional[str] = None
    category: str = Field(default="technical")  # technical/schedule/cost/quality/external
    probability: int = Field(default=3)   # 1-5
    impact: int = Field(default=3)        # 1-5
    risk_score: Optional[float] = None    # prob * impact
    strategy: str = Field(default="mitigate")  # avoid/transfer/mitigate/accept/escalate
    owner: Optional[str] = None
    status: str = Field(default="open")   # open/closed/monitoring
    response_plan: Optional[str] = None
    emv: Optional[float] = None           # Expected Monetary Value
    notes: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(UTC).replace(tzinfo=None))


# ── Quality ──────────────────────────────────────────────────────────────────
class QualityItem(SQLModel, table=True):
    __tablename__ = "quality_items"
    id: Optional[int] = Field(default=None, primary_key=True)
    project_id: int = Field(foreign_key="projects.id")
    deliverable: str
    acceptance_criteria: Optional[str] = None
    checklist: Optional[str] = None  # JSON list of strings
    audit_date: Optional[str] = None  # ISO date
    status: str = Field(default="pending")  # pending/pass/fail/waived
    ncr_description: Optional[str] = None
    corrective_action: Optional[str] = None
    responsible: Optional[str] = None


# ── Resources ─────────────────────────────────────────────────────────────────
class Resource(SQLModel, table=True):
    __tablename__ = "resources"
    id: Optional[int] = Field(default=None, primary_key=True)
    project_id: int = Field(foreign_key="projects.id")
    name: str
    role: Optional[str] = None
    resource_type: str = Field(default="human")  # human/material/equipment
    rate: Optional[float] = None  # cost per hour/day
    availability_percent: float = Field(default=100.0)
    notes: Optional[str] = None


# ── RACI Entries ─────────────────────────────────────────────────────────────
class RACIEntry(SQLModel, table=True):
    __tablename__ = "raci_entries"
    id: Optional[int] = Field(default=None, primary_key=True)
    project_id: int = Field(foreign_key="projects.id")
    wbs_or_activity: str   # WBS code or activity ID
    resource_id: int = Field(foreign_key="resources.id")
    raci_role: str  # R / A / C / I


# ── Chat Messages ─────────────────────────────────────────────────────────────
class ChatMessage(SQLModel, table=True):
    __tablename__ = "chat_messages"
    id: Optional[int] = Field(default=None, primary_key=True)
    project_id: int = Field(foreign_key="projects.id")
    role: str   # user / assistant / system
    content: str
    metadata_json: Optional[str] = None  # JSON string for structured data
    created_at: datetime = Field(default_factory=lambda: datetime.now(UTC).replace(tzinfo=None))
