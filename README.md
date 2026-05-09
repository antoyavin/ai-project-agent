# Project Manager AI

A PMBOK-aligned project management assistant with AI-powered artifact generation, EVM analysis, and a configurable LLM connector supporting OpenAI-compatible APIs and Ollama.

## Architecture

```
pmbok-project-agent/
├── backend/              # FastAPI + LangChain + SQLite
│   ├── app/
│   │   ├── main.py       # FastAPI app, CORS, startup
│   │   ├── config.py     # pydantic-settings (env vars)
│   │   ├── db/           # SQLModel models + engine
│   │   ├── core/         # Deterministic: EVM formulas, CPM
│   │   ├── agents/       # LangChain agent, tools, prompts
│   │   ├── services/     # LLMFactory (OpenAI-compat + Ollama)
│   │   └── routers/      # One router per domain
│   └── tests/
└── frontend/             # Next.js 14 + Tailwind + Radix UI
    └── app/
        ├── dashboard/
        ├── projects/
        ├── artifacts/    # charter, wbs, schedule, costs, quality
        ├── evm/
        ├── registers/    # risks, stakeholders, requirements, resources
        ├── assistant/
        └── settings/
```

## Quick Start

### 1. Backend

```bash
cd backend

# Create virtualenv
python -m venv .venv
source .venv/bin/activate   # Windows: .venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Configure (copy and edit)
cp .env.example .env
# Edit .env with your LLM settings

# Run
uvicorn app.main:app --reload --port 8000
```

API docs available at `http://localhost:8000/docs`

### 2. Frontend

```bash
cd frontend

npm install
npm run dev
```

Open `http://localhost:3000`

---

## LLM Configuration

Configure via the **Settings** page in the UI or via environment variables.

### OpenAI-Compatible (default)

```env
LLM_PROVIDER=openai_compatible
LLM_BASE_URL=https://api.openai.com/v1
LLM_API_KEY=sk-...
LLM_MODEL=gpt-4o-mini
LLM_TEMPERATURE=0.3
```

Works with: OpenAI, Groq, Together AI, OpenRouter, Fireworks, any OpenAI-schema-compatible API.

### Ollama (local)

```bash
# Install Ollama: https://ollama.ai
ollama serve
ollama pull llama3
```

```env
LLM_PROVIDER=ollama
LLM_BASE_URL=http://localhost:11434
LLM_MODEL=llama3
LLM_TEMPERATURE=0.3
```

Use **Test Connection** in Settings to verify before using the assistant.

---

## Running Tests

```bash
cd backend
source .venv/bin/activate
pytest tests/ -v
```

Key test coverage:
- `test_evm.py` — all EVM formulas, divide-by-zero, edge cases
- `test_critical_path.py` — CPM forward/backward pass, cycle detection
- `test_llm_factory.py` — provider selection, env override, error messages
- `test_endpoints.py` — REST endpoints with in-memory SQLite

---

## API Quick Reference

```
GET  /health
GET  /settings/llm
PUT  /settings/llm
POST /settings/llm/test

GET/POST         /projects
GET/PUT/DELETE   /projects/{id}
GET/POST         /projects/{id}/charter
POST             /projects/{id}/charter/generate

POST /projects/{id}/evm/status   (compute + persist EVM)
GET  /projects/{id}/evm/report   (history)
GET  /projects/{id}/evm/latest

POST /projects/{id}/schedule/compute-cpm

POST /projects/{id}/assistant/chat
GET  /projects/{id}/assistant/history
DELETE /projects/{id}/assistant/history
```

Full CRUD available for: stakeholders, requirements, wbs, schedule, costs, risks, quality, resources, raci.

---

## Example Payloads

### Create project
```json
POST /projects
{ "name": "CRM Migration", "description": "Migrate legacy CRM to Salesforce", "status": "active" }
```

### Record EVM status
```json
POST /projects/1/evm/status
{
  "status_date": "2025-10-01",
  "bac": 500000,
  "pv": 250000,
  "ev": 220000,
  "ac": 240000,
  "eac_method": "cpi"
}
```

Response includes: CPI, SPI, EAC, ETC, VAC, TCPI + plain-English narrative diagnosis.

### Chat with assistant
```json
POST /projects/1/assistant/chat
{ "message": "Analyze the EVM data and recommend corrective actions" }
```

### Configure Ollama
```json
PUT /settings/llm
{
  "provider": "ollama",
  "base_url": "http://localhost:11434",
  "model": "llama3",
  "temperature": 0.3
}
```

### Test LLM connection
```bash
curl -X POST http://localhost:8000/settings/llm/test
# {"ok": true, "response": "OK"}
```
