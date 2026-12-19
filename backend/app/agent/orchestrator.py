"""Stateful multi-step execution engine.

Workflow per task:
  pending -> running -> (awaiting_approval) -> completed | failed | cancelled
Steps run concurrently (max 4) when their dependencies are satisfied; steps
whose dependencies fail are skipped. Sensitive tools pause for human approval.
Retryable failures are retried up to MAX_RETRIES times.

`${step_id.output.path.to.key}` placeholders in tool_input are resolved from
prior step outputs before execution.
"""
from __future__ import annotations

import asyncio
import logging
import re
import time

log = logging.getLogger("agentflow.orchestrator")
from typing import Any

from sqlalchemy.orm import Session

from ..config import get_settings
from ..database import SessionLocal
from ..models import AuditLog, StepStatus, Task, TaskStatus, TaskStep, utcnow
from ..schemas import ExecutionPlan
from ..tools import registry
from ..tools.base import ToolError
from .events import hub

_PLACEHOLDER = re.compile(r"\$\{([a-zA-Z0-9_-]+)\.output\.([a-zA-Z0-9_.\[\]]+)\}")
MAX_PARALLEL_STEPS = 4

# In-memory runtime control per task id
_runtime: dict[int, dict[str, asyncio.Event]] = {}
_approval_events: dict[tuple[int, str], asyncio.Event] = {}
_approval_decisions: dict[tuple[int, str], bool] = {}
_running_tasks: dict[int, asyncio.Task] = {}


def _emit(event: str, task_id: int, **data: Any) -> None:
    hub.publish(event, {"task_id": task_id, **data})


def _audit(db: Session, task_id: int, event: str, detail: dict | None = None,
           step_id: str | None = None) -> None:
    db.add(AuditLog(task_id=task_id, step_id=step_id, event=event, detail=detail))
    db.commit()


def _audit_standalone(task_id: int, event: str, detail: dict | None = None) -> None:
    db = SessionLocal()
    try:
        _audit(db, task_id, event, detail)
    finally:
        db.close()


def _get_controls(task_id: int) -> dict[str, asyncio.Event]:
    if task_id not in _runtime:
        pause = asyncio.Event()
        pause.set()  # not paused initially
        _runtime[task_id] = {"pause": pause, "cancel": asyncio.Event()}
    return _runtime[task_id]


def _resolve_templates(value: Any, outputs: dict[str, dict]) -> Any:
    """Resolve ${step_id.output.path} placeholders from prior step outputs."""
    if isinstance(value, str):
        whole = _PLACEHOLDER.fullmatch(value.strip())
        if whole:
            return _lookup(outputs, whole.group(1), whole.group(2))
        def repl(m: re.Match) -> str:
            v = _lookup(outputs, m.group(1), m.group(2))
            return v if isinstance(v, str) else str(v)
        return _PLACEHOLDER.sub(repl, value)
    if isinstance(value, dict):
        return {k: _resolve_templates(v, outputs) for k, v in value.items()}
    if isinstance(value, list):
        return [_resolve_templates(v, outputs) for v in value]
    return value


def _lookup(outputs: dict[str, dict], step_id: str, path: str) -> Any:
    if step_id not in outputs:
        raise ToolError(
            f"cannot resolve ${{{step_id}.output...}}: step has no output", retryable=False
        )
    node: Any = outputs[step_id]
    for part in path.split("."):
        if isinstance(node, list):
            try:
                node = node[int(part)]
            except (ValueError, IndexError):
                raise ToolError(
                    f"cannot resolve path '{path}': index '{part}' out of range",
                    retryable=False,
                )
        elif isinstance(node, dict):
            if part not in node:
                raise ToolError(
                    f"cannot resolve path '{path}': key '{part}' missing", retryable=False
                )
            node = node[part]
        else:
            raise ToolError(f"cannot resolve path '{path}'", retryable=False)
    return node


async def _wait_if_not_cancelled(task_id: int) -> bool:
    ctl = _get_controls(task_id)
    if ctl["cancel"].is_set():
        return False
    if not ctl["pause"].is_set():
        await ctl["pause"].wait()
    return not ctl["cancel"].is_set()


async def _wait_for_approval(task_id: int, step_id: str) -> bool | None:
    """Wait for a decision. Returns True=approved, False=rejected, None=cancelled."""
    key = (task_id, step_id)
    event = _approval_events.setdefault(key, asyncio.Event())
    ctl = _get_controls(task_id)
    while True:
        if ctl["cancel"].is_set():
            return None
        try:
            await asyncio.wait_for(event.wait(), timeout=1.0)
        except asyncio.TimeoutError:
            continue
        return _approval_decisions.get(key, False)


def approve_step(task_id: int, step_id: str, approved: bool) -> bool:
    key = (task_id, step_id)
    event = _approval_events.get(key)
    if event is None:
        return False
    _approval_decisions[key] = approved
    event.set()
    return True


def reject_step(task_id: int, step_id: str) -> bool:
    return approve_step(task_id, step_id, approved=False)


async def _execute_step(task_id: int, step_id: str, outputs: dict[str, dict]) -> None:
    """Execute one step using its own DB session (safe for concurrent steps)."""
    settings = get_settings()
    db = SessionLocal()
    try:
        step = db.query(TaskStep).filter_by(task_id=task_id, step_id=step_id).first()
        task = db.get(Task, task_id)
        if step is None or task is None:
            return

        step.status = StepStatus.RUNNING
        step.started_at = utcnow()
        task.status = TaskStatus.RUNNING
        db.commit()
        _emit("step_started", task_id, step_id=step_id, tool=step.tool_name)
        _audit(db, task_id, "step_started", {"tool": step.tool_name}, step_id)

        try:
            tool_input = _resolve_templates(step.tool_input, outputs)
        except ToolError as exc:
            step.status = StepStatus.FAILED
            step.error = str(exc)
            step.finished_at = utcnow()
            db.commit()
            _emit("step_failed", task_id, step_id=step_id, error=step.error)
            return

        tool = registry.get_tool(step.tool_name)
        cfg = registry.get_tool_config(db, step.tool_name)
        enabled = cfg.enabled if cfg else True
        requires_approval = (tool.sensitive if tool else False) or (
            cfg.requires_approval if cfg else False
        )

        if not enabled:
            step.status = StepStatus.FAILED
            step.error = f"tool '{step.tool_name}' is disabled"
            step.finished_at = utcnow()
            db.commit()
            _emit("step_failed", task_id, step_id=step_id, error=step.error)
            return

        if requires_approval:
            step.status = StepStatus.AWAITING_APPROVAL
            task.status = TaskStatus.AWAITING_APPROVAL
            db.commit()
            _emit("approval_required", task_id, step_id=step_id,
                  description=step.description, tool_input=tool_input)
            _audit(db, task_id, "approval_requested",
                   {"tool_input": tool_input}, step_id)
            decision = await _wait_for_approval(task_id, step_id)
            if decision is None:
                step.status = StepStatus.SKIPPED
                step.error = "task cancelled while awaiting approval"
            elif decision is False:
                step.status = StepStatus.FAILED
                step.error = "action rejected by user"
            else:
                step.status = StepStatus.RUNNING
            if step.status != StepStatus.RUNNING:
                step.finished_at = utcnow()
                db.commit()
                _emit("step_failed" if step.status == StepStatus.FAILED else "step_skipped",
                      task_id, step_id=step_id, error=step.error)
                return
            db.commit()

        max_attempts = settings.max_retries + 1
        last_error: Exception | None = None
        for attempt in range(1, max_attempts + 1):
            try:
                result = await registry.run_tool(
                    step.tool_name, tool_input,
                    timeout=settings.step_timeout_seconds,
                )
                if not result.success:
                    raise ToolError(result.error or "tool reported failure")
                step.output = {"data": result.data, "artifacts": result.artifacts}
                step.status = StepStatus.COMPLETED
                step.retry_count = attempt - 1
                step.finished_at = utcnow()
                outputs[step_id] = result.data
                db.commit()
                _emit("step_completed", task_id, step_id=step_id,
                      output=result.data, artifacts=result.artifacts)
                _audit(db, task_id, "step_completed", {"attempts": attempt}, step_id)
                return
            except ToolError as exc:
                last_error = exc
                step.retry_count = attempt
                db.commit()
                if not exc.retryable or attempt >= max_attempts:
                    break
                _emit("step_retry", task_id, step_id=step_id, attempt=attempt,
                      error=str(exc))
                await asyncio.sleep(min(2 ** attempt, 10))
            except Exception as exc:
                last_error = ToolError(str(exc), retryable=False)
                break

        step.status = StepStatus.FAILED
        step.error = str(last_error)
        step.finished_at = utcnow()
        db.commit()
        _emit("step_failed", task_id, step_id=step_id, error=step.error,
              retries=step.retry_count)
        _audit(db, task_id, "step_failed",
               {"error": step.error, "retries": step.retry_count}, step_id)
    finally:
        db.close()


def _step_status_map(task_id: int) -> dict[str, StepStatus]:
    """Fresh read of step statuses (short-lived session, no lock held)."""
    db = SessionLocal()
    try:
        return {
            r.step_id: r.status
            for r in db.query(TaskStep).filter(TaskStep.task_id == task_id)
        }
    finally:
        db.close()


def _step_artifacts(task_id: int) -> list[str]:
    db = SessionLocal()
    try:
        artifacts: list[str] = []
        for row in db.query(TaskStep).filter(TaskStep.task_id == task_id):
            artifacts.extend((row.output or {}).get("artifacts") or [])
        return artifacts
    finally:
        db.close()


async def _run_task(task_id: int, plan: ExecutionPlan) -> None:
    db = SessionLocal()
    try:
        task = db.get(Task, task_id)
        if task is None:
            return
        task.status = TaskStatus.RUNNING
        task.started_at = utcnow()
        db.commit()
        step_ids = [s.step_id for s in task.steps]
        deps = {s.step_id: list(s.depends_on or []) for s in task.steps}
        _emit("task_started", task_id)
        _audit(db, task_id, "task_started")
    finally:
        db.close()  # never hold a session/transaction during execution

    pending = set(step_ids)
    completed: set[str] = set()
    failed: set[str] = set()
    outputs: dict[str, dict] = {}
    deadline = time.monotonic() + get_settings().task_timeout_seconds

    try:
        while pending:
            status_map = _step_status_map(task_id)
            if time.monotonic() > deadline:
                for sid in pending:
                    _set_step_status(task_id, sid, StepStatus.SKIPPED, "task timeout")
                _finish_task(task_id, TaskStatus.FAILED, "task exceeded TASK_TIMEOUT_SECONDS")
                _emit("task_failed", task_id, error="task timeout")
                return

            if not await _wait_if_not_cancelled(task_id):
                for sid in pending:
                    _set_step_status(task_id, sid, StepStatus.SKIPPED, "task cancelled")
                _finish_task(task_id, TaskStatus.CANCELLED)
                _emit("task_cancelled", task_id)
                _audit_standalone(task_id, "task_cancelled")
                return

            ready = [sid for sid in pending
                     if all(d in completed for d in deps.get(sid, []))]
            if not ready:
                progress = False
                for sid in list(pending):
                    dep_states = [status_map.get(d, StepStatus.FAILED)
                                  for d in deps.get(sid, [])]
                    if any(s in (StepStatus.FAILED, StepStatus.SKIPPED) for s in dep_states):
                        _set_step_status(task_id, sid, StepStatus.SKIPPED,
                                         "dependency failed or was skipped")
                        failed.add(sid)
                        pending.discard(sid)
                        _emit("step_skipped", task_id, step_id=sid,
                              reason="dependency failed")
                        progress = True
                if not progress:
                    # deadlock safety: mark all remaining as failed
                    for sid in list(pending):
                        _set_step_status(task_id, sid, StepStatus.FAILED,
                                         "unsatisfiable dependencies")
                        failed.add(sid)
                        pending.discard(sid)
                continue

            batch = ready[:MAX_PARALLEL_STEPS]
            for sid in batch:
                pending.discard(sid)
            await asyncio.gather(*[_execute_step(task_id, sid, outputs) for sid in batch])

            # refresh statuses (written by per-step sessions)
            status_map = _step_status_map(task_id)
            for sid, st in status_map.items():
                if sid in completed or sid in failed:
                    continue
                if st == StepStatus.COMPLETED:
                    completed.add(sid)
                elif st in (StepStatus.FAILED, StepStatus.SKIPPED):
                    failed.add(sid)

        status_map = _step_status_map(task_id)
        statuses = list(status_map.values())
        ctl = _get_controls(task_id)
        if ctl["cancel"].is_set():
            _finish_task(task_id, TaskStatus.CANCELLED)
            _emit("task_cancelled", task_id)
        elif statuses and all(s == StepStatus.COMPLETED for s in statuses):
            _finish_task(task_id, TaskStatus.COMPLETED, result={
                "summary": plan.summary,
                "artifacts": _step_artifacts(task_id),
                "steps_completed": len(completed),
            })
            _emit("task_completed", task_id, status="completed")
            _audit_standalone(task_id, "task_completed")
        else:
            _finish_task(task_id, TaskStatus.FAILED, error="one or more steps failed")
            _emit("task_failed", task_id, status="failed", error="one or more steps failed")
            _audit_standalone(task_id, "task_failed", {"reason": "step failures"})
    except Exception as exc:
        log.exception("task %s orchestrator failed", task_id)
        try:
            _finish_task(task_id, TaskStatus.FAILED, error=f"orchestrator error: {exc}")
            _emit("task_failed", task_id, error=str(exc))
        except Exception:
            log.exception("failed to mark task %s as failed", task_id)
    finally:
        _runtime.pop(task_id, None)
        _running_tasks.pop(task_id, None)
        for key in [k for k in _approval_events if k[0] == task_id]:
            _approval_events.pop(key, None)
            _approval_decisions.pop(key, None)


def _set_step_status(task_id: int, step_id: str, status: StepStatus, error: str | None) -> None:
    db = SessionLocal()
    try:
        step = db.query(TaskStep).filter_by(task_id=task_id, step_id=step_id).first()
        if step and step.status in (StepStatus.PENDING, StepStatus.AWAITING_APPROVAL):
            step.status = status
            step.error = error
            step.finished_at = utcnow()
            db.commit()
            _emit("step_skipped" if status == StepStatus.SKIPPED else "step_failed",
                  task_id, step_id=step_id, error=error)
    finally:
        db.close()


def _finish_task(task_id: int, status: TaskStatus, error: str | None = None,
                 result: dict | None = None) -> None:
    db = SessionLocal()
    try:
        task = db.get(Task, task_id)
        if task is None:
            return
        task.status = status
        task.error = error
        if result is not None:
            task.result = result
        task.finished_at = utcnow()
        if task.started_at:
            task.duration_seconds = (task.finished_at - task.started_at).total_seconds()
        db.commit()
    finally:
        db.close()


def start_execution(task_id: int, plan: ExecutionPlan) -> None:
    """Launch background execution. Must be called from async context."""
    _get_controls(task_id)
    _running_tasks[task_id] = asyncio.create_task(_run_task(task_id, plan))


def pause_task(task_id: int) -> bool:
    ctl = _runtime.get(task_id)
    if ctl is None or not is_running(task_id):
        return False
    ctl["pause"].clear()
    # reflect status in DB
    db = SessionLocal()
    try:
        task = db.get(Task, task_id)
        if task and task.status == TaskStatus.RUNNING:
            task.status = TaskStatus.PAUSED
            db.commit()
            _emit("task_paused", task_id)
    finally:
        db.close()
    return True


def resume_task(task_id: int) -> bool:
    ctl = _runtime.get(task_id)
    if ctl is None or not is_running(task_id):
        return False
    ctl["pause"].set()
    db = SessionLocal()
    try:
        task = db.get(Task, task_id)
        if task and task.status == TaskStatus.PAUSED:
            task.status = TaskStatus.RUNNING
            db.commit()
            _emit("task_resumed", task_id)
    finally:
        db.close()
    return True


def cancel_task(task_id: int) -> bool:
    ctl = _runtime.get(task_id)
    if ctl is None:
        return False
    ctl["cancel"].set()
    ctl["pause"].set()
    return True


def is_running(task_id: int) -> bool:
    t = _running_tasks.get(task_id)
    return t is not None and not t.done()
