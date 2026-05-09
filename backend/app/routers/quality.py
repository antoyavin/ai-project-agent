import json
from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, select
from pydantic import BaseModel
from typing import Optional, List
from app.db.database import get_session
from app.db.models import QualityItem

router = APIRouter(prefix="/projects/{pid}/quality", tags=["quality"])


class QualityCreate(BaseModel):
    deliverable: str
    acceptance_criteria: Optional[str] = None
    checklist: Optional[List[str]] = None
    audit_date: Optional[str] = None
    status: str = "pending"
    ncr_description: Optional[str] = None
    corrective_action: Optional[str] = None
    responsible: Optional[str] = None


class QualityRead(BaseModel):
    id: int
    project_id: int
    deliverable: str
    acceptance_criteria: Optional[str]
    checklist: Optional[List[str]]
    audit_date: Optional[str]
    status: str
    ncr_description: Optional[str]
    corrective_action: Optional[str]
    responsible: Optional[str]


def _to_read(q: QualityItem) -> QualityRead:
    checklist = json.loads(q.checklist) if q.checklist else None
    return QualityRead(
        id=q.id, project_id=q.project_id, deliverable=q.deliverable,
        acceptance_criteria=q.acceptance_criteria, checklist=checklist,
        audit_date=q.audit_date, status=q.status,
        ncr_description=q.ncr_description, corrective_action=q.corrective_action,
        responsible=q.responsible,
    )


@router.get("", response_model=List[QualityRead])
def list_quality(pid: int, session: Session = Depends(get_session)):
    items = session.exec(select(QualityItem).where(QualityItem.project_id == pid)).all()
    return [_to_read(q) for q in items]


@router.post("", response_model=QualityRead, status_code=201)
def create_quality(pid: int, body: QualityCreate, session: Session = Depends(get_session)):
    q = QualityItem(
        project_id=pid,
        deliverable=body.deliverable,
        acceptance_criteria=body.acceptance_criteria,
        checklist=json.dumps(body.checklist) if body.checklist else None,
        audit_date=body.audit_date,
        status=body.status,
        ncr_description=body.ncr_description,
        corrective_action=body.corrective_action,
        responsible=body.responsible,
    )
    session.add(q)
    session.commit()
    session.refresh(q)
    return _to_read(q)


@router.put("/{qid}", response_model=QualityRead)
def update_quality(pid: int, qid: int, body: QualityCreate, session: Session = Depends(get_session)):
    q = session.get(QualityItem, qid)
    if not q or q.project_id != pid:
        raise HTTPException(status_code=404, detail="Quality item not found")
    q.deliverable = body.deliverable
    q.acceptance_criteria = body.acceptance_criteria
    q.checklist = json.dumps(body.checklist) if body.checklist else None
    q.audit_date = body.audit_date
    q.status = body.status
    q.ncr_description = body.ncr_description
    q.corrective_action = body.corrective_action
    q.responsible = body.responsible
    session.add(q)
    session.commit()
    session.refresh(q)
    return _to_read(q)


@router.delete("/{qid}", status_code=204)
def delete_quality(pid: int, qid: int, session: Session = Depends(get_session)):
    q = session.get(QualityItem, qid)
    if not q or q.project_id != pid:
        raise HTTPException(status_code=404, detail="Quality item not found")
    session.delete(q)
    session.commit()
