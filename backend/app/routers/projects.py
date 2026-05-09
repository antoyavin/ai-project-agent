from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, select
from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime, UTC
from app.db.database import get_session
from app.db.models import Project, ProjectCharter
from app.services.llm_factory import create_llm
from app.db.models import LLMSettings
from app.agents.assistant import generate_artifact

router = APIRouter(prefix="/projects", tags=["projects"])


class ProjectCreate(BaseModel):
    name: str
    description: Optional[str] = None
    status: str = "active"


class ProjectRead(BaseModel):
    id: int
    name: str
    description: Optional[str]
    status: str
    created_at: datetime
    updated_at: datetime


class CharterCreate(BaseModel):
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
    content_md: Optional[str] = None


class CharterRead(CharterCreate):
    id: int
    project_id: int
    version: int
    created_at: datetime


def _get_project_or_404(pid: int, session: Session) -> Project:
    p = session.get(Project, pid)
    if not p:
        raise HTTPException(status_code=404, detail=f"Project {pid} not found")
    return p


# ── Projects CRUD ─────────────────────────────────────────────────────────────

@router.get("", response_model=List[ProjectRead])
def list_projects(session: Session = Depends(get_session)):
    return session.exec(select(Project)).all()


@router.post("", response_model=ProjectRead, status_code=201)
def create_project(body: ProjectCreate, session: Session = Depends(get_session)):
    p = Project(**body.model_dump())
    session.add(p)
    session.commit()
    session.refresh(p)
    return p


@router.get("/{pid}", response_model=ProjectRead)
def get_project(pid: int, session: Session = Depends(get_session)):
    return _get_project_or_404(pid, session)


@router.put("/{pid}", response_model=ProjectRead)
def update_project(pid: int, body: ProjectCreate, session: Session = Depends(get_session)):
    p = _get_project_or_404(pid, session)
    for k, v in body.model_dump(exclude_unset=True).items():
        setattr(p, k, v)
    p.updated_at = datetime.now(UTC).replace(tzinfo=None)
    session.add(p)
    session.commit()
    session.refresh(p)
    return p


@router.delete("/{pid}", status_code=204)
def delete_project(pid: int, session: Session = Depends(get_session)):
    p = _get_project_or_404(pid, session)
    session.delete(p)
    session.commit()


# ── Charter ─────────────────────────────────────────────────────────────────

@router.get("/{pid}/charter", response_model=Optional[CharterRead])
def get_charter(pid: int, session: Session = Depends(get_session)):
    _get_project_or_404(pid, session)
    charter = session.exec(
        select(ProjectCharter)
        .where(ProjectCharter.project_id == pid)
        .order_by(ProjectCharter.version.desc())
    ).first()
    return charter


@router.post("/{pid}/charter", response_model=CharterRead, status_code=201)
def create_or_update_charter(pid: int, body: CharterCreate, session: Session = Depends(get_session)):
    _get_project_or_404(pid, session)
    # Get current version
    existing = session.exec(
        select(ProjectCharter)
        .where(ProjectCharter.project_id == pid)
        .order_by(ProjectCharter.version.desc())
    ).first()
    version = (existing.version + 1) if existing else 1
    charter = ProjectCharter(project_id=pid, version=version, **body.model_dump())
    session.add(charter)
    session.commit()
    session.refresh(charter)
    return charter


@router.post("/{pid}/charter/generate")
async def generate_charter(pid: int, session: Session = Depends(get_session)):
    """AI-generate a project charter draft using existing project data."""
    p = _get_project_or_404(pid, session)
    db_settings = session.get(LLMSettings, 1)
    context = {"project_name": p.name, "description": p.description, "status": p.status}
    result = await generate_artifact("charter", pid, context, db_settings)
    return result
