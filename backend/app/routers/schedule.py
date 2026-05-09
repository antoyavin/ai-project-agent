import json
from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, select
from pydantic import BaseModel
from typing import Optional, List
from app.db.database import get_session
from app.db.models import Activity
from app.core.critical_path import CPMActivity, compute_critical_path, CycleError

router = APIRouter(prefix="/projects/{pid}/schedule", tags=["schedule"])


class ActivityCreate(BaseModel):
    title: str
    description: Optional[str] = None
    wbs_item_id: Optional[int] = None
    duration: float = 1.0
    predecessors: List[int] = []  # list of activity DB ids
    resource_names: Optional[str] = None
    is_milestone: bool = False


class ActivityRead(BaseModel):
    id: int
    project_id: int
    activity_id: str
    title: str
    description: Optional[str]
    wbs_item_id: Optional[int]
    duration: float
    predecessors: List[int]
    resource_names: Optional[str]
    is_milestone: bool
    early_start: Optional[float]
    early_finish: Optional[float]
    late_start: Optional[float]
    late_finish: Optional[float]
    total_float: Optional[float]
    is_critical: bool


def _parse_preds(a: Activity) -> List[int]:
    if not a.predecessors:
        return []
    try:
        return json.loads(a.predecessors)
    except Exception:
        return []


def _next_act_id(pid: int, session: Session) -> str:
    existing = session.exec(select(Activity).where(Activity.project_id == pid)).all()
    nums = []
    for a in existing:
        try:
            nums.append(int(a.activity_id.split("-")[1]))
        except Exception:
            pass
    return f"ACT-{max(nums, default=0) + 1:03d}"


def _to_read(a: Activity) -> ActivityRead:
    return ActivityRead(
        id=a.id, project_id=a.project_id, activity_id=a.activity_id,
        title=a.title, description=a.description, wbs_item_id=a.wbs_item_id,
        duration=a.duration, predecessors=_parse_preds(a),
        resource_names=a.resource_names, is_milestone=a.is_milestone,
        early_start=a.early_start, early_finish=a.early_finish,
        late_start=a.late_start, late_finish=a.late_finish,
        total_float=a.total_float, is_critical=a.is_critical,
    )


@router.get("", response_model=List[ActivityRead])
def list_activities(pid: int, session: Session = Depends(get_session)):
    acts = session.exec(select(Activity).where(Activity.project_id == pid)).all()
    return [_to_read(a) for a in acts]


@router.post("", response_model=ActivityRead, status_code=201)
def create_activity(pid: int, body: ActivityCreate, session: Session = Depends(get_session)):
    act_id = _next_act_id(pid, session)
    a = Activity(
        project_id=pid, activity_id=act_id,
        title=body.title, description=body.description,
        wbs_item_id=body.wbs_item_id, duration=body.duration,
        predecessors=json.dumps(body.predecessors),
        resource_names=body.resource_names, is_milestone=body.is_milestone,
    )
    session.add(a)
    session.commit()
    session.refresh(a)
    return _to_read(a)


@router.get("/{aid}", response_model=ActivityRead)
def get_activity(pid: int, aid: int, session: Session = Depends(get_session)):
    a = session.get(Activity, aid)
    if not a or a.project_id != pid:
        raise HTTPException(status_code=404, detail="Activity not found")
    return _to_read(a)


@router.put("/{aid}", response_model=ActivityRead)
def update_activity(pid: int, aid: int, body: ActivityCreate, session: Session = Depends(get_session)):
    a = session.get(Activity, aid)
    if not a or a.project_id != pid:
        raise HTTPException(status_code=404, detail="Activity not found")
    a.title = body.title
    a.description = body.description
    a.wbs_item_id = body.wbs_item_id
    a.duration = body.duration
    a.predecessors = json.dumps(body.predecessors)
    a.resource_names = body.resource_names
    a.is_milestone = body.is_milestone
    session.add(a)
    session.commit()
    session.refresh(a)
    return _to_read(a)


@router.delete("/{aid}", status_code=204)
def delete_activity(pid: int, aid: int, session: Session = Depends(get_session)):
    a = session.get(Activity, aid)
    if not a or a.project_id != pid:
        raise HTTPException(status_code=404, detail="Activity not found")
    session.delete(a)
    session.commit()


@router.post("/compute-cpm")
def compute_cpm(pid: int, session: Session = Depends(get_session)):
    """Run Critical Path Method and persist results."""
    acts = session.exec(select(Activity).where(Activity.project_id == pid)).all()
    if not acts:
        raise HTTPException(status_code=400, detail="No activities to compute")

    cpm_acts = [CPMActivity(id=a.id, title=a.title, duration=a.duration,
                            predecessors=_parse_preds(a)) for a in acts]
    try:
        computed = compute_critical_path(cpm_acts)
    except CycleError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    by_id = {c.id: c for c in computed}
    for a in acts:
        c = by_id[a.id]
        a.early_start = c.early_start
        a.early_finish = c.early_finish
        a.late_start = c.late_start
        a.late_finish = c.late_finish
        a.total_float = c.total_float
        a.is_critical = c.is_critical
        session.add(a)
    session.commit()

    project_duration = max(c.early_finish for c in computed)
    critical_path = [c.title for c in computed if c.is_critical]
    return {"project_duration_days": project_duration, "critical_path": critical_path}
