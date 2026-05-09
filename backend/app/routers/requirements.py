from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, select
from pydantic import BaseModel
from typing import Optional, List
from app.db.database import get_session
from app.db.models import Requirement

router = APIRouter(prefix="/projects/{pid}/requirements", tags=["requirements"])


class RequirementCreate(BaseModel):
    title: str
    description: Optional[str] = None
    category: str = "functional"
    source: Optional[str] = None
    priority: str = "medium"
    status: str = "draft"
    rationale: Optional[str] = None
    linked_deliverables: Optional[str] = None
    linked_tests: Optional[str] = None


class RequirementRead(RequirementCreate):
    id: int
    project_id: int
    req_id: str


def _next_req_id(pid: int, session: Session) -> str:
    existing = session.exec(select(Requirement).where(Requirement.project_id == pid)).all()
    nums = []
    for r in existing:
        try:
            nums.append(int(r.req_id.split("-")[1]))
        except Exception:
            pass
    next_num = max(nums, default=0) + 1
    return f"REQ-{next_num:03d}"


@router.get("", response_model=List[RequirementRead])
def list_requirements(pid: int, session: Session = Depends(get_session)):
    return session.exec(select(Requirement).where(Requirement.project_id == pid)).all()


@router.post("", response_model=RequirementRead, status_code=201)
def create_requirement(pid: int, body: RequirementCreate, session: Session = Depends(get_session)):
    req_id = _next_req_id(pid, session)
    r = Requirement(project_id=pid, req_id=req_id, **body.model_dump())
    session.add(r)
    session.commit()
    session.refresh(r)
    return r


@router.get("/{rid}", response_model=RequirementRead)
def get_requirement(pid: int, rid: int, session: Session = Depends(get_session)):
    r = session.get(Requirement, rid)
    if not r or r.project_id != pid:
        raise HTTPException(status_code=404, detail="Requirement not found")
    return r


@router.put("/{rid}", response_model=RequirementRead)
def update_requirement(pid: int, rid: int, body: RequirementCreate, session: Session = Depends(get_session)):
    r = session.get(Requirement, rid)
    if not r or r.project_id != pid:
        raise HTTPException(status_code=404, detail="Requirement not found")
    for k, v in body.model_dump().items():
        setattr(r, k, v)
    session.add(r)
    session.commit()
    session.refresh(r)
    return r


@router.delete("/{rid}", status_code=204)
def delete_requirement(pid: int, rid: int, session: Session = Depends(get_session)):
    r = session.get(Requirement, rid)
    if not r or r.project_id != pid:
        raise HTTPException(status_code=404, detail="Requirement not found")
    session.delete(r)
    session.commit()
