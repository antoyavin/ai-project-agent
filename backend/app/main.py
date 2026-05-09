from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.db.database import create_db_and_tables
from app.routers import (
    settings, projects, stakeholders, requirements,
    wbs, schedule, costs, evm, risks, quality, resources, assistant,
)


@asynccontextmanager
async def lifespan(app: FastAPI):
    create_db_and_tables()
    yield


app = FastAPI(
    title="PMBOK Project Manager AI",
    description="PMBOK-aligned project management with AI assistance",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Settings & LLM
app.include_router(settings.router)

# Projects + Charter
app.include_router(projects.router)

# Project sub-resources
app.include_router(stakeholders.router)
app.include_router(requirements.router)
app.include_router(wbs.router)
app.include_router(schedule.router)
app.include_router(costs.router)
app.include_router(evm.router)
app.include_router(risks.router)
app.include_router(quality.router)
app.include_router(resources.router)
app.include_router(assistant.router)


@app.get("/health")
def health():
    return {"status": "ok", "app": "PMBOK Project Manager AI"}
