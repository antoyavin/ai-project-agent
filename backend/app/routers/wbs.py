from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, select
from pydantic import BaseModel
import json
from typing import Optional, List, Any
from app.db.database import get_session
from app.db.models import WBSItem, LLMSettings
from app.agents.assistant import generate_artifact

router = APIRouter(prefix="/projects/{pid}/wbs", tags=["wbs"])


class WBSItemCreate(BaseModel):
    wbs_code: str
    title: str
    description: Optional[str] = None
    parent_id: Optional[int] = None
    level: int = 1
    is_work_package: bool = False
    deliverable: Optional[str] = None
    responsible: Optional[str] = None
    estimated_cost: Optional[float] = None
    estimated_duration: Optional[float] = None
    wbs_dictionary: Optional[str] = None


class WBSItemRead(WBSItemCreate):
    id: int
    project_id: int


def _build_tree(items: List[WBSItem]) -> List[dict]:
    """Convert flat list to nested tree."""
    by_id = {i.id: {**i.model_dump(), "children": []} for i in items}
    roots = []
    for item in items:
        node = by_id[item.id]
        if item.parent_id and item.parent_id in by_id:
            by_id[item.parent_id]["children"].append(node)
        else:
            roots.append(node)
    return roots

def save_wbs_tree(session: Session, project_id: int, tree: list, parent_id=None):
    for node in tree:
        item = WBSItem(
            project_id=project_id,
            wbs_code=node["wbs_code"],
            title=node["title"],
            level=node.get("level", 1),
            is_work_package=node.get("is_work_package", False),
            parent_id=parent_id,
        )
        session.add(item)
        session.commit()
        session.refresh(item)

        # récursion sur les enfants
        children = node.get("children", [])
        if children:
            save_wbs_tree(session, project_id, children, item.id)

def parse_wbs(content: str) -> dict:
    try:
        return json.loads(content)
    except Exception:
        # fallback si le modèle met du markdown
        import re
        match = re.search(r"\{.*\}", content, re.DOTALL)
        if match:
            return json.loads(match.group(0))
        raise ValueError("Invalid JSON from LLM")
    

@router.get("", response_model=List[WBSItemRead])
def list_wbs(pid: int, session: Session = Depends(get_session)):
    return session.exec(select(WBSItem).where(WBSItem.project_id == pid).order_by(WBSItem.wbs_code)).all()


@router.get("/tree")
def get_wbs_tree(pid: int, session: Session = Depends(get_session)):
    items = session.exec(select(WBSItem).where(WBSItem.project_id == pid).order_by(WBSItem.wbs_code)).all()
    return {"tree": _build_tree(items)}


@router.post("", response_model=WBSItemRead, status_code=201)
def create_wbs_item(pid: int, body: WBSItemCreate, session: Session = Depends(get_session)):
    item = WBSItem(project_id=pid, **body.model_dump())
    session.add(item)
    session.commit()
    session.refresh(item)
    return item


@router.get("/{wid}", response_model=WBSItemRead)
def get_wbs_item(pid: int, wid: int, session: Session = Depends(get_session)):
    item = session.get(WBSItem, wid)
    if not item or item.project_id != pid:
        raise HTTPException(status_code=404, detail="WBS item not found")
    return item


@router.put("/{wid}", response_model=WBSItemRead)
def update_wbs_item(pid: int, wid: int, body: WBSItemCreate, session: Session = Depends(get_session)):
    item = session.get(WBSItem, wid)
    if not item or item.project_id != pid:
        raise HTTPException(status_code=404, detail="WBS item not found")
    for k, v in body.model_dump().items():
        setattr(item, k, v)
    session.add(item)
    session.commit()
    session.refresh(item)
    return item


@router.delete("/{wid}", status_code=204)
def delete_wbs_item(pid: int, wid: int, session: Session = Depends(get_session)):
    item = session.get(WBSItem, wid)
    if not item or item.project_id != pid:
        raise HTTPException(status_code=404, detail="WBS item not found")
    session.delete(item)
    session.commit()


@router.post("/generate")
async def generate_wbs(
    pid: int,
    confirm: bool = False,
    session: Session = Depends(get_session)
):
    from app.db.models import ProjectCharter, Requirement
    
    charter = session.exec(
        select(ProjectCharter)
        .where(ProjectCharter.project_id == pid)
        .order_by(ProjectCharter.version.desc())
    ).first()

    reqs = session.exec(
        select(Requirement).where(Requirement.project_id == pid)
    ).all()

    db_settings = session.get(LLMSettings, 1)

    context = {
        "charter": {
            "objectives": charter.objectives if charter else None,
            "scope": charter.scope if charter else None,
            "deliverables": charter.deliverables if charter else None,
        } if charter else {},
        "requirements": [
            {"req_id": r.req_id, "title": r.title, "category": r.category}
            for r in reqs
        ],
    }

    result = await generate_artifact("wbs", pid, context, db_settings)

    if not confirm:
        # 👉 preview only
        return result

    # 👉 SAVE MODE
    parsed = parse_wbs(result["content"])

    # delete old WBS
    existing = session.exec(
        select(WBSItem).where(WBSItem.project_id == pid)
    ).all()
    for item in existing:
        session.delete(item)
    session.commit()

    # save new
    save_wbs_tree(session, pid, parsed["wbs"])

    return {"status": "saved"}