# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

### Backend

```bash
cd backend

# Setup (requires Python 3.11–3.13, not 3.14)
python3.12 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt

# Run dev server
uvicorn app.main:app --reload --port 8000

# Run all tests
pytest tests/ -v

# Run a single test file
pytest tests/test_evm.py -v
```

### Frontend

```bash
cd frontend
npm install
npm run dev      # dev at http://localhost:3000
npm run build    # production build
npm run lint
```

## Architecture

**Monorepo**: `backend/` (FastAPI) + `frontend/` (Next.js).

### Backend key design

- **`app/db/models.py`** — all SQLModel table definitions. Single file, every domain in one place.
- **`app/services/llm_factory.py`** — `create_llm(db_settings)` returns a LangChain `BaseChatModel`. Env vars always override DB settings. Supports `openai_compatible` (any OpenAI-schema API) and `ollama`.
- **`app/core/evm.py`** — purely deterministic EVM math: `compute_evm()` returns an `EVMResult` dataclass. No LLM.
- **`app/core/critical_path.py`** — CPM with topological sort (Kahn's algorithm), forward/backward pass. Raises `CycleError` on circular deps.
- **`app/agents/assistant.py`** — `run_assistant()` picks between `create_tool_calling_agent` (OpenAI-compatible) and `create_react_agent` (Ollama), with a plain-LLM fallback. Chat history is fetched from DB before each call.
- **`app/agents/tools.py`** — LangChain `@tool` functions that read live project data from SQLite and pass it to the LLM as context.
- **Routers** — one file per domain in `app/routers/`. All project sub-resources use path prefix `/projects/{pid}/...`.

### LLM settings flow

1. UI → `PUT /settings/llm` → persisted to `llm_settings` table (id=1, singleton).
2. `create_llm(db_settings)` merges DB settings with env var overrides (env wins).
3. `POST /settings/llm/test` calls `test_llm_connection()` which sends a minimal probe message and returns `{"ok": bool, "error": "user-friendly message"}`.

### Frontend key design

- **`lib/api.ts`** — all typed fetch wrappers + TypeScript interfaces. Single source of truth for API contract.
- **`lib/utils.ts`** — `cn()`, `fmt()`, `fmtCurrency()`, `statusColor()`, `cpiColor()`.
- **`lib/use-toast.ts`** — toast state management (no external zustand needed).
- **`app/providers.tsx`** — wraps app with `QueryClientProvider` (React Query).
- All pages are `"use client"` and use `useQuery`/`useMutation` from `@tanstack/react-query`.
- Sidebar navigation is in `components/layout/Sidebar.tsx`. To add a page, add to the `nav` array there.
- UI primitives are hand-written Radix UI wrappers in `components/ui/`. Do not add shadcn CLI—components are already written.

### Database

- SQLite via SQLModel. Tables are auto-created on startup in `create_db_and_tables()`.
- No Alembic — for schema changes, drop the DB file and restart (dev only).
- Chat history is stored in `chat_messages` table, fetched per project, last 20 messages sent to agent.

### EVM methods

Three `eac_method` values:
- `"cpi"` → `EAC = BAC / CPI`
- `"remaining"` → `EAC = AC + (BAC - EV)`
- `"tcpi"` → same as `"remaining"` (targets CPI=1 for remainder)

TCPI formula: `(BAC - EV) / (BAC - AC)`, targeting BAC completion.
