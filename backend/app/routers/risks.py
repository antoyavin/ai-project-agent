from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, select
from pydantic import BaseModel
from typing import Optional, List
from app.db.database import get_session
from app.db.models import Risk

router = APIRouter(prefix="/projects/{pid}/risks", tags=["risks"])


class RiskCreate(BaseModel):
    title: str
    description: Optional[str] = None
    category: str = "technical"
    probability: int = 3
    impact: int = 3
    strategy: str = "mitigate"
    owner: Optional[str] = None
    status: str = "open"
    response_plan: Optional[str] = None
    emv: Optional[float] = None
    notes: Optional[str] = None


class RiskRead(RiskCreate):
    id: int
    project_id: int
    risk_id: str
    risk_score: Optional[float]


def _next_risk_id(pid: int, session: Session) -> str:
    existing = session.exec(select(Risk).where(Risk.project_id == pid)).all()
    nums = [int(r.risk_id.split("-")[1]) for r in existing if r.risk_id and "-" in r.risk_id]
    return f"RISK-{max(nums, default=0) + 1:03d}"


@router.get("", response_model=List[RiskRead])
def list_risks(pid: int, session: Session = Depends(get_session)):
    return session.exec(select(Risk).where(Risk.project_id == pid)).all()


@router.post("", response_model=RiskRead, status_code=201)
def create_risk(pid: int, body: RiskCreate, session: Session = Depends(get_session)):
    risk_id = _next_risk_id(pid, session)
    score = body.probability * body.impact
    r = Risk(project_id=pid, risk_id=risk_id, risk_score=float(score), **body.model_dump())
    session.add(r)
    session.commit()
    session.refresh(r)
    return r


@router.get("/{rid}", response_model=RiskRead)
def get_risk(pid: int, rid: int, session: Session = Depends(get_session)):
    r = session.get(Risk, rid)
    if not r or r.project_id != pid:
        raise HTTPException(status_code=404, detail="Risk not found")
    return r


@router.put("/{rid}", response_model=RiskRead)
def update_risk(pid: int, rid: int, body: RiskCreate, session: Session = Depends(get_session)):
    r = session.get(Risk, rid)
    if not r or r.project_id != pid:
        raise HTTPException(status_code=404, detail="Risk not found")
    for k, v in body.model_dump().items():
        setattr(r, k, v)
    r.risk_score = float(body.probability * body.impact)
    session.add(r)
    session.commit()
    session.refresh(r)
    return r


@router.delete("/{rid}", status_code=204)
def delete_risk(pid: int, rid: int, session: Session = Depends(get_session)):
    r = session.get(Risk, rid)
    if not r or r.project_id != pid:
        raise HTTPException(status_code=404, detail="Risk not found")
    session.delete(r)
    session.commit()


@router.get("/heatmap")
def risk_heatmap(pid: int, session: Session = Depends(get_session)):
    risks = session.exec(select(Risk).where(Risk.project_id == pid)).all()
    matrix = [[[] for _ in range(5)] for _ in range(5)]
    for r in risks:
        p = min(r.probability, 5) - 1
        i = min(r.impact, 5) - 1
        matrix[p][i].append(r.risk_id)
    return {"heatmap": matrix, "risks": [{"risk_id": r.risk_id, "title": r.title,
                                           "probability": r.probability, "impact": r.impact,
                                           "score": r.risk_score} for r in risks]}
