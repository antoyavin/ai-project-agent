"""Integration tests for key API endpoints using in-memory SQLite."""
import pytest
from fastapi.testclient import TestClient
from sqlmodel import SQLModel, create_engine, Session
from sqlalchemy.pool import StaticPool

# Import all models so SQLModel.metadata knows about every table
import app.db.models  # noqa: F401

from app.main import app
import app.db.database as db_module


def make_test_engine():
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,   # all connections share the same in-memory DB
    )
    SQLModel.metadata.create_all(engine)
    return engine


@pytest.fixture()
def client():
    engine = make_test_engine()

    def get_test_session():
        with Session(engine) as session:
            yield session

    app.dependency_overrides[db_module.get_session] = get_test_session
    # Also replace the module-level engine used by agent tools
    original_engine = db_module.engine
    db_module.engine = engine

    with TestClient(app) as c:
        yield c

    db_module.engine = original_engine
    app.dependency_overrides.clear()


# ── Projects ──────────────────────────────────────────────────────────────────

def test_create_and_list_projects(client):
    r = client.post("/projects", json={"name": "Test Project", "description": "desc"})
    assert r.status_code == 201
    data = r.json()
    assert data["name"] == "Test Project"
    assert data["id"] is not None

    r2 = client.get("/projects")
    assert r2.status_code == 200
    assert len(r2.json()) == 1


def test_get_project_not_found(client):
    r = client.get("/projects/9999")
    assert r.status_code == 404


def test_delete_project(client):
    r = client.post("/projects", json={"name": "Delete Me"})
    pid = r.json()["id"]
    r2 = client.delete(f"/projects/{pid}")
    assert r2.status_code == 204
    r3 = client.get(f"/projects/{pid}")
    assert r3.status_code == 404


# ── Charter ───────────────────────────────────────────────────────────────────

def test_charter_create_and_versioning(client):
    pid = client.post("/projects", json={"name": "P1"}).json()["id"]
    r1 = client.post(f"/projects/{pid}/charter", json={"objectives": "Obj v1", "scope": "Scope 1"})
    assert r1.status_code == 201
    assert r1.json()["version"] == 1

    r2 = client.post(f"/projects/{pid}/charter", json={"objectives": "Obj v2", "scope": "Scope 2"})
    assert r2.json()["version"] == 2

    # GET returns latest
    r3 = client.get(f"/projects/{pid}/charter")
    assert r3.json()["version"] == 2


# ── EVM ──────────────────────────────────────────────────────────────────────

def test_evm_status_and_report(client):
    pid = client.post("/projects", json={"name": "EVM Project"}).json()["id"]
    payload = {
        "status_date": "2025-06-01",
        "bac": 100000, "pv": 50000, "ev": 45000, "ac": 48000,
        "eac_method": "cpi",
    }
    r = client.post(f"/projects/{pid}/evm/status", json=payload)
    assert r.status_code == 200
    data = r.json()
    assert data["cpi"] == pytest.approx(45000 / 48000)
    assert data["cv"] == pytest.approx(45000 - 48000)
    assert data["narrative"] is not None

    r2 = client.get(f"/projects/{pid}/evm/report")
    assert len(r2.json()["snapshots"]) == 1


def test_evm_latest(client):
    pid = client.post("/projects", json={"name": "EVM2"}).json()["id"]
    client.post(f"/projects/{pid}/evm/status", json={
        "status_date": "2025-07-01", "bac": 200000,
        "pv": 100000, "ev": 90000, "ac": 95000, "eac_method": "remaining",
    })
    r = client.get(f"/projects/{pid}/evm/latest")
    assert r.status_code == 200
    assert r.json()["bac"] == 200000


def test_evm_404_when_no_data(client):
    pid = client.post("/projects", json={"name": "Empty EVM"}).json()["id"]
    r = client.get(f"/projects/{pid}/evm/latest")
    assert r.status_code == 404


# ── Risks ────────────────────────────────────────────────────────────────────

def test_risk_crud_and_score(client):
    pid = client.post("/projects", json={"name": "Risk P"}).json()["id"]
    r = client.post(f"/projects/{pid}/risks", json={
        "title": "Budget overrun", "probability": 4, "impact": 5, "strategy": "mitigate"
    })
    assert r.status_code == 201
    data = r.json()
    assert data["risk_score"] == pytest.approx(20.0)
    assert data["risk_id"] == "RISK-001"


# ── CPM ──────────────────────────────────────────────────────────────────────

def test_critical_path(client):
    pid = client.post("/projects", json={"name": "CPM P"}).json()["id"]
    a = client.post(f"/projects/{pid}/schedule", json={"title": "A", "duration": 3, "predecessors": [], "is_milestone": False}).json()
    b = client.post(f"/projects/{pid}/schedule", json={"title": "B", "duration": 5, "predecessors": [a["id"]], "is_milestone": False}).json()
    c = client.post(f"/projects/{pid}/schedule", json={"title": "C", "duration": 2, "predecessors": [b["id"]], "is_milestone": False}).json()

    r = client.post(f"/projects/{pid}/schedule/compute-cpm")
    assert r.status_code == 200
    assert r.json()["project_duration_days"] == pytest.approx(10.0)
    assert set(r.json()["critical_path"]) == {"A", "B", "C"}


# ── Settings ─────────────────────────────────────────────────────────────────

def test_llm_settings_get_and_update(client):
    r = client.get("/settings/llm")
    assert r.status_code == 200
    assert "provider" in r.json()

    r2 = client.put("/settings/llm", json={"model": "gpt-4o", "temperature": 0.5})
    assert r2.status_code == 200
    assert r2.json()["model"] == "gpt-4o"
