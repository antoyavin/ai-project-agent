from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, select
from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime
from app.db.database import get_session
from app.db.models import ChatMessage, Project, LLMSettings
from app.agents.assistant import run_assistant

router = APIRouter(prefix="/projects/{pid}/assistant", tags=["assistant"])


class ChatRequest(BaseModel):
    message: str


class ChatResponse(BaseModel):
    id: int
    role: str
    content: str
    created_at: datetime
    structured_data: Optional[dict] = None


@router.get("/history", response_model=List[ChatResponse])
def get_history(pid: int, session: Session = Depends(get_session)):
    msgs = session.exec(
        select(ChatMessage)
        .where(ChatMessage.project_id == pid)
        .order_by(ChatMessage.created_at)
    ).all()
    return [
        ChatResponse(
            id=m.id, role=m.role, content=m.content, created_at=m.created_at,
        )
        for m in msgs
    ]


@router.post("/chat", response_model=ChatResponse)
async def chat(pid: int, body: ChatRequest, session: Session = Depends(get_session)):
    # Validate project exists
    project = session.get(Project, pid)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    # Fetch chat history for context
    history_rows = session.exec(
        select(ChatMessage)
        .where(ChatMessage.project_id == pid)
        .order_by(ChatMessage.created_at)
    ).all()
    history = [{"role": m.role, "content": m.content} for m in history_rows]

    # Persist user message
    user_msg = ChatMessage(project_id=pid, role="user", content=body.message)
    session.add(user_msg)
    session.commit()
    session.refresh(user_msg)

    # Get LLM settings
    db_settings = session.get(LLMSettings, 1)

    # Run agent
    try:
        result = await run_assistant(body.message, pid, history, db_settings)
    except Exception as e:
        result = {"content": f"Assistant error: {str(e)}", "structured_data": None}

    # Persist assistant response
    import json
    assistant_msg = ChatMessage(
        project_id=pid, role="assistant", content=result["content"],
        metadata_json=json.dumps(result.get("structured_data")) if result.get("structured_data") else None,
    )
    session.add(assistant_msg)
    session.commit()
    session.refresh(assistant_msg)

    return ChatResponse(
        id=assistant_msg.id, role="assistant",
        content=assistant_msg.content,
        created_at=assistant_msg.created_at,
        structured_data=result.get("structured_data"),
    )


@router.delete("/history", status_code=204)
def clear_history(pid: int, session: Session = Depends(get_session)):
    msgs = session.exec(select(ChatMessage).where(ChatMessage.project_id == pid)).all()
    for m in msgs:
        session.delete(m)
    session.commit()
