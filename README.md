# AgentFlow — AI-Powered Multi-Step Automation Agent

A full-stack application that turns natural-language instructions into executed, observable automation plans. Describe a goal ("Research the top 5 AI companies in Bengaluru and save the results to CSV") and the agent plans the steps, picks tools, executes them — with retries, pause/resume/cancel, human approval for sensitive actions, and a full audit trail.

## Architecture

```
React 19 + TS + Tailwind 4 + Framer Motion        FastAPI + SQLAlchemy
┌──────────────────────────────┐                ┌────────────────────────────────┐
│ Dashboard / Workspace /      │  REST + SSE    │ Planner (OpenAI|Anthropic|     │
│ History / Tools / Settings   │ ─────────────► │ Ollama|fallback) → Execution   │
│                              │                │ Plan → Orchestrator (LangGraph- │
│ Vite dev proxy → /api        │                │ style state machine, parallel   │
└──────────────────────────────┘                │ steps, retries, approvals)      │
                                                │      │                           │
                                                │      ▼                           │
                                                │ 16 real tools (web, browser,    │
                                                │ files, CSV/Excel, HTTP, email…) │
                                                └────────────────────────────────┘
```

- **Planner** (`backend/app/agent/planner.py`): LLM produces a validated JSON plan; a deterministic rule-based planner is used when no API key is configured.
- **Orchestrator** (`backend/app/agent/orchestrator.py`): stateful engine — topological step scheduling, up to 4 parallel steps, `${step.output.path}` data piping between steps, retry with backoff (max 3), pause/resume/cancel, human approval gates, per-task and per-step timeouts.
- **Tools** (`backend/app/tools/`): every tool validates input (JSON Schema) and output, raises typed errors, and is sandboxed (file tools confined to `WORKSPACE_DIR`, browser restricted by `ALLOWED_BROWSER_DOMAINS`, HTTP blocks internal hosts).
- **Persistence**: SQLAlchemy — works with PostgreSQL (`DATABASE_URL`) or local SQLite by default. Tasks, steps, tool config and audit logs are all stored.
- **Live updates**: Server-Sent Events at `GET /api/events`.

## Project structure

```
.
├── backend/
│   ├── app/
│   │   ├── agent/        # llm.py, planner.py, orchestrator.py, events.py
│   │   ├── api/routes/   # tasks.py, tools.py, system.py
│   │   ├── tools/        # base.py, registry.py + 8 tool modules
│   │   ├── config.py  database.py  models.py  schemas.py  main.py
│   ├── tests/            # pytest suite (tools, planner, API, orchestrator)
│   ├── workspace/        # sandbox for file/CSV/Excel outputs (gitignored)
│   ├── requirements.txt  .env.example  Dockerfile  pytest.ini
├── frontend/
│   ├── src/pages/        # Dashboard, Workspace, History, TaskDetail, Tools, Settings
│   ├── src/components/   # Layout, StatCard, StatusBadge, StepCard, Toast
│   ├── src/lib/          # api client, SSE subscription, utils
│   ├── e2e/              # Playwright specs
│   └── package.json  vite.config.ts  playwright.config.ts
├── docker-compose.yml    # backend + frontend(nginx) + postgres
└── README.md
```

## Quick start (local dev)

### 1. Backend

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1      # Windows (bash: source .venv/bin/activate)
pip install -r requirements.txt
copy .env.example .env            # then edit values
uvicorn app.main:app --reload --port 8000
```

API docs: http://localhost:8000/docs

### 2. Frontend

```powershell
cd frontend
npm install
npm run dev
```

Open http://localhost:5173 — Vite proxies `/api` to the backend on :8000.

### 3. Docker (everything incl. PostgreSQL)

```powershell
copy backend\.env.example backend\.env   # optional; compose supplies DATABASE_URL
docker compose up --build
```

Then open http://localhost:5173 (frontend) — API on :8000.

## Environment variables

See `backend/.env.example` for the full list. Key ones:

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | `postgresql+psycopg2://user:pass@host:5432/db` or unset → SQLite |
| `OPENAI_API_KEY` / `OPENAI_MODEL` | LLM planner (also Anthropic/Ollama options) |
| `AUTH_TOKEN` | Bearer token for `/api/tasks` & `/api/tools` (dev default bypasses) |
| `MAX_RETRIES`, `STEP_TIMEOUT_SECONDS`, `TASK_TIMEOUT_SECONDS` | Execution tuning |
| `WORKSPACE_DIR` | Sandbox root for file & export tools |
| `ALLOWED_BROWSER_DOMAINS` | Comma-separated allowlist for Playwright tools |
| `SMTP_*` | Required only for the `email_send` tool |

**Never commit `.env`.** API keys stay server-side; the frontend never sees them.

## API endpoints

| Method | Path | Description |
|---|---|---|
| GET | `/api/health` | Health + provider status (public) |
| POST | `/api/tasks/create` | Create task & generate plan (`auto_execute` flag) |
| POST | `/api/tasks/{id}/execute` | Start execution |
| GET | `/api/tasks` | List tasks (`?status=` filter) |
| GET | `/api/tasks/stats` | Dashboard aggregates |
| GET | `/api/tasks/{id}` | Task detail incl. steps |
| POST | `/api/tasks/{id}/pause` `/resume` `/cancel` | Execution control |
| POST | `/api/tasks/{id}/approve` | Approve/reject a sensitive step |
| GET | `/api/tasks/{id}/logs` | Audit log |
| GET | `/api/tools` | List tools + enable state |
| POST | `/api/tools/{name}/toggle` | Enable/disable a tool |
| GET | `/api/events` | SSE stream of live agent events |

## Tools included

`web_search` (Bing/DDG/Serper) · `web_extract` · `browser_navigate` / `browser_click` (Playwright) · `file_read` / `file_write` / `file_list` / `file_delete` · `csv_export` / `excel_export` · `data_transform` · `json_process` · `http_request` · `summarize_text` · `email_draft` / `email_send`

Sensitive tools (`file_delete`, `browser_click`, `email_send`) pause execution and wait for explicit approval in the UI.

## Testing

```powershell
# Backend (27 tests: tools, planner, API, orchestrator e2e)
cd backend
pytest

# Frontend unit tests
cd frontend
npm test

# E2E (needs backend :8000 + frontend :5173 running)
cd frontend
npx playwright install chromium
npx playwright test
```

## Security notes

- Bearer-token auth on mutating/task endpoints (`AUTH_TOKEN`); rate limiting middleware (60 req/min default).
- File tools are confined to `WORKSPACE_DIR` (path-escape rejected).
- `http_request` blocks localhost/link-local/metadata hosts; browser tools honor `ALLOWED_BROWSER_DOMAINS`.
- No shell/command-execution tool exists — arbitrary command execution is not possible.
- Full audit log per task (`/api/tasks/{id}/logs`).

## Roadmap / honest status

- ✅ Working end-to-end today without an LLM key (fallback planner + real tools).
- ✅ Verified: research → extract → summarize → CSV pipeline completes with real artifacts.
- ⚠️ LLM planning needs `OPENAI_API_KEY` (or Anthropic/Ollama); fallback planner uses heuristics.
- ⚠️ `browser_*` tools need `playwright install chromium`; `excel_export` needs `openpyxl`.
- ⚠️ `email_send` requires SMTP env vars; only drafting is used by default plans.
