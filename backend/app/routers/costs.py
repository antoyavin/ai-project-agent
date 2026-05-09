from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, select
from pydantic import BaseModel
from typing import Optional, List
from app.db.database import get_session
from app.db.models import CostItem

router = APIRouter(prefix="/projects/{pid}/costs", tags=["costs"])


class CostCreate(BaseModel):
    description: str
    cost_type: str = "labor"
    wbs_item_id: Optional[int] = None
    estimated_cost: float = 0.0
    actual_cost: float = 0.0
    contingency_percent: float = 0.0


class CostRead(CostCreate):
    id: int
    project_id: int
    total_with_contingency: float


@router.get("", response_model=List[CostRead])
def list_costs(pid: int, session: Session = Depends(get_session)):
    items = session.exec(select(CostItem).where(CostItem.project_id == pid)).all()
    return [_enrich(c) for c in items]


@router.post("", response_model=CostRead, status_code=201)
def create_cost(pid: int, body: CostCreate, session: Session = Depends(get_session)):
    c = CostItem(project_id=pid, **body.model_dump())
    session.add(c)
    session.commit()
    session.refresh(c)
    return _enrich(c)


@router.put("/{cid}", response_model=CostRead)
def update_cost(pid: int, cid: int, body: CostCreate, session: Session = Depends(get_session)):
    c = session.get(CostItem, cid)
    if not c or c.project_id != pid:
        raise HTTPException(status_code=404, detail="Cost item not found")
    for k, v in body.model_dump().items():
        setattr(c, k, v)
    session.add(c)
    session.commit()
    session.refresh(c)
    return _enrich(c)


@router.delete("/{cid}", status_code=204)
def delete_cost(pid: int, cid: int, session: Session = Depends(get_session)):
    c = session.get(CostItem, cid)
    if not c or c.project_id != pid:
        raise HTTPException(status_code=404, detail="Cost item not found")
    session.delete(c)
    session.commit()


@router.get("/summary")
def cost_summary(pid: int, session: Session = Depends(get_session)):
    items = session.exec(select(CostItem).where(CostItem.project_id == pid)).all()
    bac = sum(c.estimated_cost * (1 + c.contingency_percent / 100) for c in items)
    actual = sum(c.actual_cost for c in items)
    by_type: dict = {}
    for c in items:
        by_type[c.cost_type] = by_type.get(c.cost_type, 0) + c.estimated_cost
    return {"bac": round(bac, 2), "total_actual": round(actual, 2), "by_type": by_type, "item_count": len(items)}


def _enrich(c: CostItem) -> CostRead:
    total = c.estimated_cost * (1 + c.contingency_percent / 100)
    return CostRead(
        id=c.id, project_id=c.project_id, description=c.description,
        cost_type=c.cost_type, wbs_item_id=c.wbs_item_id,
        estimated_cost=c.estimated_cost, actual_cost=c.actual_cost,
        contingency_percent=c.contingency_percent,
        total_with_contingency=round(total, 2),
    )
