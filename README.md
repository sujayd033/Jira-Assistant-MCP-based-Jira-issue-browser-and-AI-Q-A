<p align="center">
  <img src="assets/agentflow-logo.svg" width="96" alt="AgentFlow logo" />
</p>

<h1 align="center">AgentFlow</h1>

<p align="center">
  <strong>AI-powered multi-step automation agent</strong><br/>
  Natural-language goals in. Validated execution plans, real tool calls, live progress, retries, human approvals, and audit-ready reports out.
</p>

<p align="center">
  <a href="https://github.com/sujayd033/Jira-Assistant-MCP-based-Jira-issue-browser-and-AI-Q-A/actions/workflows/ci.yml">
    <img alt="CI" src="https://github.com/sujayd033/Jira-Assistant-MCP-based-Jira-issue-browser-and-AI-Q-A/actions/workflows/ci.yml/badge.svg" />
  </a>
  <img alt="Python" src="https://img.shields.io/badge/Python-3.12-3776AB?logo=python&logoColor=white" />
  <img alt="FastAPI" src="https://img.shields.io/badge/FastAPI-0.115-009688?logo=fastapi&logoColor=white" />
  <img alt="React" src="https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white" />
  <img alt="Tailwind" src="https://img.shields.io/badge/Tailwind-4-06B6D4?logo=tailwindcss&logoColor=white" />
  <img alt="License" src="https://img.shields.io/badge/License-MIT-green" />
</p>

<p align="center">
  <a href="#features">Features</a> ·
  <a href="#architecture">Architecture</a> ·
  <a href="#quick-start">Quick start</a> ·
  <a href="#api">API</a> ·
  <a href="#tools">Tools</a> ·
  <a href="#testing">Testing</a> ·
  <a href="#security">Security</a> ·
  <a href="#roadmap">Roadmap</a>
</p>

> Describe a goal like *"Research the top 5 AI companies in Bengaluru, collect their names, websites, descriptions, and save the results in a CSV file"* — the agent decomposes it into a validated plan, executes each step with real tools, streams live progress, retries failures, asks for approval before sensitive actions, and produces a detailed report.

## Features

| Area | Highlights |
|---|---|
| **AI Planner** | LLM-driven planning (OpenAI / Anthropic / Ollama) producing schema-validated JSON plans; deterministic fallback planner works with zero API keys |
| **Execution engine** | Topological step scheduling, parallel independent steps, `${step.output.path}` data piping, per-step timeouts |
| **Resilience** | Automatic retries (≤3, exponential backoff), retryable vs permanent error classification, dependent-step skipping |
| **Human-in-the-loop** | Sensitive tools (`file_delete`, `browser_click`, `email_send`) pause for explicit approve/reject in the UI |
| **Live updates** | Server-Sent Events stream; pause / resume / cancel controls |
| **Tool system** | 16 modular, schema-validated tools — web research, Playwright browser automation, sandboxed file ops, CSV/Excel export, HTTP client, summarization, email drafting |
| **Persistence** | PostgreSQL (prod) or SQLite (dev) via SQLAlchemy; tasks, steps, tool config, audit logs |
| **Security** | Bearer auth, rate limiting, workspace path sandboxing, SSRF guard, browser domain allowlist, no shell execution |
| **UI** | Dark SaaS dashboard — KPI stats, workspace with live step cards, history, tool management, settings |

## Architecture

```mermaid
flowchart LR
    U([User instruction]) --> API[FastAPI]
    API --> PL[Planner<br/>LLM / fallback]
    PL -->|ExecutionPlan JSON| ORCH[Orchestrator<br/>state machine]
    ORCH -->|SSE events| UI[React dashboard]
    ORCH --> T[Tool registry]
    T --> W[Web research]
    T --> B[Playwright browser]
    T --> F[Files / CSV / Excel]
    T --> H[HTTP / Email / Summarize]
    ORCH --> DB[(PostgreSQL / SQLite)]
    T --> WS[(workspace/)]
```

**Request flow:** `POST /api/tasks/create` → plan validated & persisted → `POST /api/tasks/{id}/execute` → background orchestrator runs steps (parallel where deps allow) → SSE events → final status, artifacts and audit log.

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 19, TypeScript, Vite 8, Tailwind CSS 4, React Router, Framer Motion, Lucide |
| Backend | Python 3.12, FastAPI, Pydantic v2, SQLAlchemy 2 |
| Agent | OpenAI / Anthropic / Ollama clients, custom LangGraph-style orchestrator |
| Tools | Playwright, pandas, openpyxl, BeautifulSoup, httpx/requests |
| Database | PostgreSQL 16 (compose) or SQLite |
| Testing | pytest, pytest-asyncio, Vitest, Playwright |
| Deploy | Docker, docker-compose, nginx |

## Project structure

```text
.
├── backend/
│   ├── app/
│   │   ├── agent/          # llm.py · planner.py · orchestrator.py · events.py
│   │   ├── api/routes/     # tasks.py · tools.py · system.py
│   │   ├── api/deps.py     # auth + rate limiting
│   │   ├── tools/          # base.py · registry.py · web/file/data/api/browser/summarize
│   │   ├── config.py · database.py · models.py · schemas.py · main.py
│   ├── tests/              # 27 pytest cases: tools, planner, API, orchestrator e2e
│   ├── workspace/          # tool sandbox (gitignored)
│   ├── requirements.txt · .env.example · Dockerfile · pytest.ini
├── frontend/
│   ├── src/pages/          # Dashboard · Workspace · History · TaskDetail · Tools · Settings
│   ├── src/components/     # Layout · StatCard · StatusBadge · StepCard · Toast
│   ├── src/lib/            # api client · SSE · utils
│   ├── e2e/                # Playwright specs
│   └── package.json · vite.config.ts · vitest.config.ts
├── .github/workflows/ci.yml
├── docker-compose.yml      # backend + frontend (nginx) + postgres
└── docs/architecture.md
```

## Quick start

### Local development

**Backend**

```bash
cd backend
python -m venv .venv && source .venv/bin/activate   # Windows: .\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
cp .env.example .env          # edit as needed
uvicorn app.main:app --reload --port 8000
```

**Frontend** (separate terminal)

```bash
cd frontend
npm install
npm run dev                   # http://localhost:5173 — /api proxies to :8000
```

API docs: http://localhost:8000/docs

### Docker (full stack incl. PostgreSQL)

```bash
cp backend/.env.example backend/.env   # optional
docker compose up --build
# frontend → http://localhost:5173 · api → http://localhost:8000
```

## Configuration

All configuration is via `backend/.env` — **never commit secrets**. Highlights:

| Variable | Default | Purpose |
|---|---|---|
| `DATABASE_URL` | SQLite file | `postgresql+psycopg2://user:pass@host:5432/db` for Postgres |
| `LLM_PROVIDER` | `openai` | `openai` · `anthropic` · `ollama` · `none` |
| `OPENAI_API_KEY` / `OPENAI_MODEL` | — | Planner + summarization LLM |
| `AUTH_TOKEN` | `change-me` | Bearer token for task/tool APIs (dev bypass when default) |
| `MAX_RETRIES` | `3` | Retry attempts per step |
| `STEP_TIMEOUT_SECONDS` / `TASK_TIMEOUT_SECONDS` | `120` / `1800` | Execution timeouts |
| `WORKSPACE_DIR` | `./workspace` | Sandbox root for file/export tools |
| `ALLOWED_BROWSER_DOMAINS` | empty | Comma-separated Playwright allowlist |
| `SEARCH_PROVIDER` / `SEARCH_API_KEY` | `duckduckgo` | `serper` for Google results |
| `SMTP_*` | — | Required only for `email_send` |

Without an LLM key the app still works: a deterministic fallback planner generates plans and `summarize_text` uses real extractive summarization.

## API

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/health` | Health + provider status (public) |
| POST | `/api/tasks/create` | Create task & generate plan (`auto_execute`) |
| POST | `/api/tasks/{id}/execute` | Start execution |
| GET | `/api/tasks` | List tasks (`?status=` filter) |
| GET | `/api/tasks/stats` | Dashboard aggregates |
| GET | `/api/tasks/{id}` | Task detail with steps |
| POST | `/api/tasks/{id}/pause` `/resume` `/cancel` | Execution control |
| POST | `/api/tasks/{id}/approve` | Approve/reject sensitive step |
| GET | `/api/tasks/{id}/logs` | Audit trail |
| GET | `/api/tools` | List tools & state |
| POST | `/api/tools/{name}/toggle` | Enable/disable tool |
| GET | `/api/events` | SSE live event stream |

## Tools

`web_search` · `web_extract` · `browser_navigate` · `browser_click` · `file_read` · `file_write` · `file_list` · `file_delete` · `csv_export` · `excel_export` · `data_transform` · `json_process` · `http_request` · `summarize_text` · `email_draft` · `email_send`

Each tool declares a JSON input schema, is enable/disable-able at runtime, and marks itself `sensitive` when it has real-world side effects.

## Testing

```bash
# Backend — 27 tests: tool units, planner, API integration, orchestrator e2e
cd backend && pytest

# Frontend — lint, unit tests, production build
cd frontend && npm run lint && npm test && npm run build

# E2E (requires backend :8000 + frontend :5173)
cd frontend && npx playwright install chromium && npx playwright test
```

## Security

- 🔐 Bearer-token auth on task/tool endpoints + per-IP rate limiting
- 📁 File tools sandboxed to `WORKSPACE_DIR` (path escapes rejected)
- 🌐 `http_request` blocks localhost/link-local/metadata hosts (SSRF guard)
- 🖥️ Browser tools restricted by `ALLOWED_BROWSER_DOMAINS`
- 🚫 No shell/command-execution tool — arbitrary commands are impossible by design
- 🧾 Append-only audit log per task (`GET /api/tasks/{id}/logs`)

## Roadmap

- [x] Phase 1 — Architecture & folder structure
- [x] Phase 2 — Backend, DB, auth, rate limiting
- [x] Phase 3 — AI planner (LLM + fallback)
- [x] Phase 4 — Tool system & execution engine
- [x] Phase 5 — Frontend dashboard (5 pages, live SSE updates)
- [x] Phase 6 — Frontend ↔ backend integration
- [x] Phase 7 — Tests (backend ✅ · frontend ✅ · e2e specs ✅)
- [x] Phase 8 — Docker & documentation
- [ ] LangGraph-native checkpointing for pause/resume durability
- [ ] Multi-worker orchestration (Redis queue)
- [ ] Tool plugin SDK & marketplace
- [ ] OAuth2 / SSO for team deployments

## License

[MIT](LICENSE) © 2026 sujayd033
