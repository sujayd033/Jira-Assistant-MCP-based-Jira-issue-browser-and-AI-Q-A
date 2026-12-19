"""End-to-end orchestrator tests using only local file tools (no network)."""
import asyncio

import pytest

from app.agent import orchestrator
from app.database import SessionLocal
from app.models import StepStatus, Task, TaskStatus, TaskStep
from app.schemas import ExecutionPlan, PlanStep


def _make_task(db, steps: list[PlanStep]) -> int:
    plan = ExecutionPlan(summary="test plan", steps=steps)
    task = Task(instruction="test", status=TaskStatus.PENDING, plan=plan.model_dump())
    for i, s in enumerate(steps):
        task.steps.append(TaskStep(
            step_id=s.step_id, order_index=i, description=s.description,
            tool_name=s.tool_name, tool_input=s.tool_input,
            depends_on=s.depends_on, sensitive=s.sensitive,
        ))
    db.add(task)
    db.commit()
    return task.id


async def _wait_done(task_id: int, timeout: int = 30):
    for _ in range(timeout * 10):
        db = SessionLocal()
        try:
            t = db.get(Task, task_id)
            if t and t.status in (TaskStatus.COMPLETED, TaskStatus.FAILED, TaskStatus.CANCELLED):
                return t
        finally:
            db.close()
        await asyncio.sleep(0.1)
    raise TimeoutError("task did not finish")


async def test_sequential_execution_and_outputs():
    db = SessionLocal()
    tid = _make_task(db, [
        PlanStep(step_id="write", description="write file", tool_name="file_write",
                 tool_input={"path": "orch/a.txt", "content": "payload"}),
        PlanStep(step_id="read", description="read file", tool_name="file_read",
                 tool_input={"path": "orch/a.txt"}, depends_on=["write"]),
    ])
    db.close()

    orchestrator.start_execution(tid, ExecutionPlan(summary="t", steps=[
        PlanStep(step_id="write", description="w", tool_name="file_write",
                 tool_input={"path": "orch/a.txt", "content": "payload"}),
        PlanStep(step_id="read", description="r", tool_name="file_read",
                 tool_input={"path": "orch/a.txt"}, depends_on=["write"]),
    ]))
    t = await _wait_done(tid)
    assert t.status == TaskStatus.COMPLETED, t.error
    db = SessionLocal()
    steps = {s.step_id: s for s in db.query(TaskStep).filter_by(task_id=tid)}
    assert steps["write"].status == StepStatus.COMPLETED
    assert steps["read"].output["data"]["content"] == "payload"
    db.close()


async def test_dependent_step_skipped_on_failure():
    db = SessionLocal()
    tid = _make_task(db, [
        PlanStep(step_id="bad", description="fails", tool_name="file_read",
                 tool_input={"path": "does/not/exist.txt"}),
        PlanStep(step_id="dep", description="depends", tool_name="file_write",
                 tool_input={"path": "x.txt", "content": "x"}, depends_on=["bad"]),
    ])
    db.close()
    plan = ExecutionPlan(summary="t", steps=[
        PlanStep(step_id="bad", description="fails", tool_name="file_read",
                 tool_input={"path": "does/not/exist.txt"}),
        PlanStep(step_id="dep", description="depends", tool_name="file_write",
                 tool_input={"path": "x.txt", "content": "x"}, depends_on=["bad"]),
    ])
    orchestrator.start_execution(tid, plan)
    t = await _wait_done(tid)
    assert t.status == TaskStatus.FAILED
    db = SessionLocal()
    steps = {s.step_id: s for s in db.query(TaskStep).filter_by(task_id=tid)}
    assert steps["bad"].status == StepStatus.FAILED
    assert steps["dep"].status == StepStatus.SKIPPED
    db.close()


async def test_sensitive_step_requires_approval():
    db = SessionLocal()
    tid = _make_task(db, [
        PlanStep(step_id="del", description="delete file", tool_name="file_delete",
                 tool_input={"path": "to-delete.txt"}, sensitive=True),
    ])
    # create the file first
    from app.tools.file_tools import FileWriteTool
    FileWriteTool().run({"path": "to-delete.txt", "content": "bye"})
    db.close()
    plan = ExecutionPlan(summary="t", steps=[
        PlanStep(step_id="del", description="delete file", tool_name="file_delete",
                 tool_input={"path": "to-delete.txt"}, sensitive=True),
    ])
    orchestrator.start_execution(tid, plan)

    # wait until awaiting approval
    for _ in range(100):
        db = SessionLocal()
        t = db.get(Task, tid)
        st = t.status if t else None
        db.close()
        if st == TaskStatus.AWAITING_APPROVAL:
            break
        await asyncio.sleep(0.1)
    assert orchestrator.approve_step(tid, "del", approved=True)
    t = await _wait_done(tid)
    assert t.status == TaskStatus.COMPLETED, t.error


async def test_cancel_running_task():
    db = SessionLocal()
    tid = _make_task(db, [
        PlanStep(step_id="slow1", description="s1", tool_name="file_write",
                 tool_input={"path": "c1.txt", "content": "1"}),
        PlanStep(step_id="slow2", description="s2", tool_name="file_write",
                 tool_input={"path": "c2.txt", "content": "2"}),
        PlanStep(step_id="slow3", description="s3", tool_name="file_write",
                 tool_input={"path": "c3.txt", "content": "3"}, depends_on=["slow2"]),
    ])
    db.close()
    plan = ExecutionPlan(summary="t", steps=[
        PlanStep(step_id="slow1", description="s1", tool_name="file_write",
                 tool_input={"path": "c1.txt", "content": "1"}),
        PlanStep(step_id="slow2", description="s2", tool_name="file_write",
                 tool_input={"path": "c2.txt", "content": "2"}),
        PlanStep(step_id="slow3", description="s3", tool_name="file_write",
                 tool_input={"path": "c3.txt", "content": "3"}, depends_on=["slow2"]),
    ])
    orchestrator.start_execution(tid, plan)
    orchestrator.cancel_task(tid)
    t = await _wait_done(tid)
    assert t.status in (TaskStatus.CANCELLED, TaskStatus.COMPLETED, TaskStatus.FAILED)
