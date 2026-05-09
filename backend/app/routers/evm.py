from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, select
from pydantic import BaseModel
from typing import Optional, List
from datetime import date
from app.db.database import get_session
from app.db.models import EVMSnapshot
from app.core.evm import compute_evm, evm_narrative

router = APIRouter(prefix="/projects/{pid}/evm", tags=["evm"])


class EVMInput(BaseModel):
    status_date: str  # ISO date YYYY-MM-DD
    bac: float
    pv: float
    ev: float
    ac: float
    eac_method: str = "cpi"  # cpi | remaining | tcpi


class EVMReport(BaseModel):
    snapshot_id: int
    status_date: str
    bac: float
    pv: float
    ev: float
    ac: float
    cv: Optional[float]
    sv: Optional[float]
    cpi: Optional[float]
    spi: Optional[float]
    eac: Optional[float]
    etc: Optional[float]
    vac: Optional[float]
    tcpi: Optional[float]
    eac_method: str
    narrative: Optional[str]
    warnings: List[str]


@router.post("/status", response_model=EVMReport)
def record_evm_status(pid: int, body: EVMInput, session: Session = Depends(get_session)):
    result = compute_evm(body.bac, body.pv, body.ev, body.ac, body.eac_method)
    narrative = evm_narrative(result)

    snap = EVMSnapshot(
        project_id=pid,
        status_date=body.status_date,
        bac=body.bac, pv=body.pv, ev=body.ev, ac=body.ac,
        eac_method=body.eac_method,
        cv=result.cv, sv=result.sv,
        cpi=result.cpi, spi=result.spi,
        eac=result.eac, etc=result.etc, vac=result.vac,
        tcpi=result.tcpi,
        narrative=narrative,
    )
    session.add(snap)
    session.commit()
    session.refresh(snap)

    return EVMReport(
        snapshot_id=snap.id,
        status_date=snap.status_date,
        bac=snap.bac, pv=snap.pv, ev=snap.ev, ac=snap.ac,
        cv=result.cv, sv=result.sv,
        cpi=result.cpi, spi=result.spi,
        eac=result.eac, etc=result.etc, vac=result.vac,
        tcpi=result.tcpi,
        eac_method=body.eac_method,
        narrative=narrative,
        warnings=result.warnings,
    )


@router.get("/report")
def get_evm_report(pid: int, session: Session = Depends(get_session)):
    """Return all EVM snapshots (history) for a project."""
    snaps = session.exec(
        select(EVMSnapshot).where(EVMSnapshot.project_id == pid)
        .order_by(EVMSnapshot.created_at.desc())
    ).all()
    return {"snapshots": [s.model_dump() for s in snaps]}


@router.get("/latest")
def get_latest_evm(pid: int, session: Session = Depends(get_session)):
    snap = session.exec(
        select(EVMSnapshot).where(EVMSnapshot.project_id == pid)
        .order_by(EVMSnapshot.created_at.desc())
    ).first()
    if not snap:
        raise HTTPException(status_code=404, detail="No EVM data for this project")
    result = compute_evm(snap.bac, snap.pv, snap.ev, snap.ac, snap.eac_method)
    return {
        **snap.model_dump(),
        "narrative": evm_narrative(result),
        "warnings": result.warnings,
    }
