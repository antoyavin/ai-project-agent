from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, select
from pydantic import BaseModel
from typing import Optional, List
from app.db.database import get_session
from app.db.models import Resource, RACIEntry

router = APIRouter(prefix="/projects/{pid}/resources", tags=["resources"])


class ResourceCreate(BaseModel):
    name: str
    role: Optional[str] = None
    resource_type: str = "human"
    rate: Optional[float] = None
    availability_percent: float = 100.0
    notes: Optional[str] = None


class ResourceRead(ResourceCreate):
    id: int
    project_id: int


class RACICreate(BaseModel):
    wbs_or_activity: str
    resource_id: int
    raci_role: str  # R / A / C / I


class RACIRead(RACICreate):
    id: int
    project_id: int


@router.get("", response_model=List[ResourceRead])
def list_resources(pid: int, session: Session = Depends(get_session)):
    return session.exec(select(Resource).where(Resource.project_id == pid)).all()


@router.post("", response_model=ResourceRead, status_code=201)
def create_resource(pid: int, body: ResourceCreate, session: Session = Depends(get_session)):
    r = Resource(project_id=pid, **body.model_dump())
    session.add(r)
    session.commit()
    session.refresh(r)
    return r


@router.put("/{rid}", response_model=ResourceRead)
def update_resource(pid: int, rid: int, body: ResourceCreate, session: Session = Depends(get_session)):
    r = session.get(Resource, rid)
    if not r or r.project_id != pid:
        raise HTTPException(status_code=404, detail="Resource not found")
    for k, v in body.model_dump().items():
        setattr(r, k, v)
    session.add(r)
    session.commit()
    session.refresh(r)
    return r


@router.delete("/{rid}", status_code=204)
def delete_resource(pid: int, rid: int, session: Session = Depends(get_session)):
    r = session.get(Resource, rid)
    if not r or r.project_id != pid:
        raise HTTPException(status_code=404, detail="Resource not found")
    session.delete(r)
    session.commit()


# ── RACI ──────────────────────────────────────────────────────────────────────

@router.get("/raci", response_model=List[RACIRead])
def list_raci(pid: int, session: Session = Depends(get_session)):
    return session.exec(select(RACIEntry).where(RACIEntry.project_id == pid)).all()


@router.post("/raci", response_model=RACIRead, status_code=201)
def create_raci(pid: int, body: RACICreate, session: Session = Depends(get_session)):
    entry = RACIEntry(project_id=pid, **body.model_dump())
    session.add(entry)
    session.commit()
    session.refresh(entry)
    return entry


@router.delete("/raci/{eid}", status_code=204)
def delete_raci(pid: int, eid: int, session: Session = Depends(get_session)):
    e = session.get(RACIEntry, eid)
    if not e or e.project_id != pid:
        raise HTTPException(status_code=404, detail="RACI entry not found")
    session.delete(e)
    session.commit()


@router.get("/raci/matrix")
def raci_matrix(pid: int, session: Session = Depends(get_session)):
    """Return RACI as a 2D matrix: activities × resources."""
    resources = session.exec(select(Resource).where(Resource.project_id == pid)).all()
    entries = session.exec(select(RACIEntry).where(RACIEntry.project_id == pid)).all()

    activities_set = sorted({e.wbs_or_activity for e in entries})
    res_map = {r.id: r.name for r in resources}

    matrix = {}
    for act in activities_set:
        matrix[act] = {}
        for e in entries:
            if e.wbs_or_activity == act:
                matrix[act][res_map.get(e.resource_id, str(e.resource_id))] = e.raci_role

    return {"activities": activities_set, "resources": [r.name for r in resources], "matrix": matrix}
