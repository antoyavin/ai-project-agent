from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, select
from pydantic import BaseModel
from typing import Optional, List
from app.db.database import get_session
from app.db.models import Stakeholder

router = APIRouter(prefix="/projects/{pid}/stakeholders", tags=["stakeholders"])


class StakeholderCreate(BaseModel):
    name: str
    role: Optional[str] = None
    organization: Optional[str] = None
    email: Optional[str] = None
    power: int = 3
    interest: int = 3
    engagement_level: str = "neutral"
    engagement_plan: Optional[str] = None
    notes: Optional[str] = None


class StakeholderRead(StakeholderCreate):
    id: int
    project_id: int


@router.get("", response_model=List[StakeholderRead])
def list_stakeholders(pid: int, session: Session = Depends(get_session)):
    return session.exec(select(Stakeholder).where(Stakeholder.project_id == pid)).all()


@router.post("", response_model=StakeholderRead, status_code=201)
def create_stakeholder(pid: int, body: StakeholderCreate, session: Session = Depends(get_session)):
    s = Stakeholder(project_id=pid, **body.model_dump())
    session.add(s)
    session.commit()
    session.refresh(s)
    return s


@router.get("/{sid}", response_model=StakeholderRead)
def get_stakeholder(pid: int, sid: int, session: Session = Depends(get_session)):
    s = session.get(Stakeholder, sid)
    if not s or s.project_id != pid:
        raise HTTPException(status_code=404, detail="Stakeholder not found")
    return s


@router.put("/{sid}", response_model=StakeholderRead)
def update_stakeholder(pid: int, sid: int, body: StakeholderCreate, session: Session = Depends(get_session)):
    s = session.get(Stakeholder, sid)
    if not s or s.project_id != pid:
        raise HTTPException(status_code=404, detail="Stakeholder not found")
    for k, v in body.model_dump().items():
        setattr(s, k, v)
    session.add(s)
    session.commit()
    session.refresh(s)
    return s


@router.delete("/{sid}", status_code=204)
def delete_stakeholder(pid: int, sid: int, session: Session = Depends(get_session)):
    s = session.get(Stakeholder, sid)
    if not s or s.project_id != pid:
        raise HTTPException(status_code=404, detail="Stakeholder not found")
    session.delete(s)
    session.commit()
