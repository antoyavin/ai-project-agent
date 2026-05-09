from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, select
from pydantic import BaseModel
from typing import Optional
from app.db.database import get_session
from app.db.models import LLMSettings
from app.services.llm_factory import test_llm_connection

router = APIRouter(prefix="/settings", tags=["settings"])


class LLMSettingsUpdate(BaseModel):
    provider: Optional[str] = None
    base_url: Optional[str] = None
    api_key: Optional[str] = None
    model: Optional[str] = None
    temperature: Optional[float] = None


class LLMSettingsRead(BaseModel):
    id: int
    provider: str
    base_url: str
    api_key: Optional[str]
    model: str
    temperature: float


def _get_or_create_settings(session: Session) -> LLMSettings:
    s = session.get(LLMSettings, 1)
    if not s:
        s = LLMSettings(id=1)
        session.add(s)
        session.commit()
        session.refresh(s)
    return s


@router.get("/llm", response_model=LLMSettingsRead)
def get_llm_settings(session: Session = Depends(get_session)):
    s = _get_or_create_settings(session)
    return LLMSettingsRead(
        id=s.id, provider=s.provider, base_url=s.base_url,
        api_key="***" if s.api_key else None,
        model=s.model, temperature=s.temperature,
    )


@router.put("/llm", response_model=LLMSettingsRead)
def update_llm_settings(body: LLMSettingsUpdate, session: Session = Depends(get_session)):
    s = _get_or_create_settings(session)
    if body.provider is not None:
        s.provider = body.provider
    if body.base_url is not None:
        s.base_url = body.base_url
    if body.api_key is not None and body.api_key != "***":
        s.api_key = body.api_key
    if body.model is not None:
        s.model = body.model
    if body.temperature is not None:
        s.temperature = body.temperature
    session.add(s)
    session.commit()
    session.refresh(s)
    return LLMSettingsRead(
        id=s.id, provider=s.provider, base_url=s.base_url,
        api_key="***" if s.api_key else None,
        model=s.model, temperature=s.temperature,
    )


@router.post("/llm/test")
async def test_llm(session: Session = Depends(get_session)):
    s = _get_or_create_settings(session)
    result = await test_llm_connection(s)
    return result
