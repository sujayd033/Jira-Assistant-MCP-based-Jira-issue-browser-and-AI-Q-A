# AgentFlow Architecture

## Request flow

```
User instruction
  → POST /api/tasks/create          (planner.generate_plan)
  → ExecutionPlan (validated JSON: steps, tools, deps, sensitivity)
  → Task + TaskStep rows persisted (status=pending)
  → POST /api/tasks/{id}/execute (or auto_execute)
  → orchestrator._run_task (asyncio background task)
       ├─ topological scheduling: steps whose depends_on ⊆ completed run next
       ├─ up to 4 steps concurrently (asyncio.gather)
       ├─ ${step_id.output.path} template resolution between steps
       ├─ per-step: validate input → approval gate? → run_tool(timeout) → retry ≤3
       ├─ pause/resume/cancel via asyncio.Events (in-memory runtime registry)
       └─ final status + duration → DB, SSE events emitted throughout
```

## Component map

| Module | Responsibility |
|---|---|
| `app/agent/llm.py` | Provider abstraction: OpenAI / Anthropic / Ollama / none |
| `app/agent/planner.py` | Instruction → `ExecutionPlan`; LLM first, rule-based fallback |
| `app/agent/orchestrator.py` | Execution state machine, retries, approvals, controls |
| `app/agent/events.py` | In-process pub/sub hub feeding the SSE endpoint |
| `app/tools/registry.py` | Tool catalog, DB-backed enable/approval flags, threaded timeout runner |
| `app/tools/*.py` | Individual tools — all subclass `BaseTool` (schema validation + `ToolResult`) |
| `app/api/routes/tasks.py` | Task CRUD, execute/pause/resume/cancel/approve, logs, stats |
| `app/api/routes/tools.py` | Tool listing & toggles |
| `app/api/routes/system.py` | `/api/health`, `/api/events` (SSE) |
| `app/api/deps.py` | Bearer auth dependency + sliding-window rate limit middleware |

## Data model

- `tasks` — instruction, status enum, serialized plan, result, timing
- `task_steps` — step_id, tool, input, deps, sensitivity, status, output, retries, error
- `tool_configs` — per-tool enabled / requires_approval overrides
- `audit_logs` — append-only event trail per task/step

## Failure semantics

- Retryable `ToolError`s retry up to `MAX_RETRIES` with exponential backoff.
- Non-retryable errors (validation, disabled tool, bad path) fail immediately.
- A failed/skipped step causes all transitive dependents to be marked `skipped`.
- Task is `completed` only when every step completed; partial success → `failed`.
- Sensitive steps (`file_delete`, `browser_click`, `email_send`) set the task to
  `awaiting_approval` and block until `POST /approve`.

## Scaling notes

The orchestrator keeps runtime controls (pause/cancel/approval events) in process
memory — fine for a single API worker. For multi-worker deployments, move control
state to Redis/Postgres and run one orchestrator per task via a queue.
