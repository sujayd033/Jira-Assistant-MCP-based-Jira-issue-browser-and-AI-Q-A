"""Task CRUD + execution control endpoints."""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from ...agent import orchestrator
from ...agent.planner import create_plan
from ...database import get_db
from ...models import AuditLog, StepStatus, Task, TaskStatus, TaskStep, utcnow
from ...schemas import (
    ApprovalRequest,
    CreateTaskRequest,
    DashboardStats,
    ExecutionPlan,
    LogOut,
    TaskOut,
    TaskSummary,
)
from ..deps import require_auth

router = APIRouter(prefix="/api/tasks", tags=["tasks"], dependencies=[Depends(require_auth)])


def _task_out(task: Task) -> TaskOut:
    return TaskOut.model_validate(task)


def _summary(task: Task) -> TaskSummary:
    steps = task.steps or []
    return TaskSummary(
        id=task.id,
        instruction=task.instruction,
        status=task.status.value,
        created_at=task.created_at,
        duration_seconds=task.duration_seconds,
        step_count=len(steps),
        completed_steps=sum(1 for s in steps if s.status == StepStatus.COMPLETED),
        failed_steps=sum(1 for s in steps if s.status == StepStatus.FAILED),
    )


@router.post("/create", response_model=TaskOut, status_code=status.HTTP_201_CREATED)
async def create_task(req: CreateTaskRequest, db: Session = Depends(get_db)):
    try:
        plan = create_plan(req.instruction)
    except Exception as exc:
        raise HTTPException(status_code=422, detail=f"planning failed: {exc}") from exc

    task = Task(
        instruction=req.instruction,
        status=TaskStatus.PENDING,
        plan=plan.model_dump(),
    )
    for i, s in enumerate(plan.steps):
        task.steps.append(
            TaskStep(
                step_id=s.step_id,
                order_index=i,
                description=s.description,
                tool_name=s.tool_name,
                tool_input=s.tool_input,
                depends_on=s.depends_on,
                sensitive=s.sensitive,
            )
        )
    db.add(task)
    db.commit()
    db.refresh(task)
    if req.auto_execute:
        orchestrator.start_execution(task.id, plan)
    return _task_out(task)


@router.post("/{task_id}/execute", response_model=TaskOut)
async def execute_task(task_id: int, db: Session = Depends(get_db)):
    task = db.get(Task, task_id)
    if task is None:
        raise HTTPException(404, "task not found")
    if orchestrator.is_running(task_id):
        raise HTTPException(409, "task is already running")
    if not task.plan or not task.plan.get("steps"):
        raise HTTPException(422, "task has no plan")
    plan = ExecutionPlan.model_validate(task.plan)
    task.status = TaskStatus.PENDING
    db.commit()
    orchestrator.start_execution(task_id, plan)
    db.refresh(task)
    return _task_out(task)


@router.get("", response_model=list[TaskSummary])
def list_tasks(
    status_filter: str | None = Query(None, alias="status"),
    limit: int = Query(50, le=200),
    db: Session = Depends(get_db),
):
    q = db.query(Task).order_by(Task.id.desc()).limit(limit)
    if status_filter:
        try:
            q = q.filter(Task.status == TaskStatus(status_filter))
        except ValueError:
            raise HTTPException(422, f"invalid status '{status_filter}'")
    return [_summary(t) for t in q.all()]


@router.get("/stats", response_model=DashboardStats)
def dashboard_stats(db: Session = Depends(get_db)):
    tasks = db.query(Task).all()
    recent = []
    for t in sorted(tasks, key=lambda x: x.id, reverse=True)[:10]:
        recent.append({
            "id": t.id,
            "instruction": t.instruction[:120],
            "status": t.status.value,
            "created_at": t.created_at.isoformat() if t.created_at else None,
        })
    return DashboardStats(
        total_tasks=len(tasks),
        completed=sum(1 for t in tasks if t.status == TaskStatus.COMPLETED),
        failed=sum(1 for t in tasks if t.status == TaskStatus.FAILED),
        running=sum(1 for t in tasks if t.status in (TaskStatus.RUNNING, TaskStatus.PAUSED, TaskStatus.AWAITING_APPROVAL)),
        pending=sum(1 for t in tasks if t.status in (TaskStatus.PENDING, TaskStatus.PLANNING)),
        recent_activity=recent,
    )


@router.get("/{task_id}", response_model=TaskOut)
def get_task(task_id: int, db: Session = Depends(get_db)):
    task = db.get(Task, task_id)
    if task is None:
        raise HTTPException(404, "task not found")
    return _task_out(task)


@router.post("/{task_id}/pause", response_model=TaskOut)
def pause_task(task_id: int, db: Session = Depends(get_db)):
    if not orchestrator.pause_task(task_id):
        raise HTTPException(409, "task is not running")
    return _task_out(db.get(Task, task_id))


@router.post("/{task_id}/resume", response_model=TaskOut)
def resume_task(task_id: int, db: Session = Depends(get_db)):
    if not orchestrator.resume_task(task_id):
        raise HTTPException(409, "task is not paused")
    return _task_out(db.get(Task, task_id))


@router.post("/{task_id}/cancel", response_model=TaskOut)
def cancel_task(task_id: int, db: Session = Depends(get_db)):
    task = db.get(Task, task_id)
    if task is None:
        raise HTTPException(404, "task not found")
    orchestrator.cancel_task(task_id)
    if task.status in (TaskStatus.PENDING, TaskStatus.PAUSED, TaskStatus.AWAITING_APPROVAL):
        task.status = TaskStatus.CANCELLED
        task.finished_at = utcnow()
        db.commit()
    return _task_out(task)


@router.post("/{task_id}/approve", response_model=TaskOut)
def approve_step(task_id: int, req: ApprovalRequest, db: Session = Depends(get_db)):
    ok = orchestrator.approve_step(task_id, req.step_id, req.approved)
    if not ok:
        raise HTTPException(409, "no pending approval for this step")
    return _task_out(db.get(Task, task_id))


@router.get("/{task_id}/logs", response_model=list[LogOut])
def task_logs(task_id: int, db: Session = Depends(get_db)):
    if db.get(Task, task_id) is None:
        raise HTTPException(404, "task not found")
    logs = db.query(AuditLog).filter(AuditLog.task_id == task_id).order_by(AuditLog.id).all()
    return [LogOut.model_validate(l) for l in logs]
