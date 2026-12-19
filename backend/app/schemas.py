"""Pydantic request/response schemas."""
from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, Field


# ---------- Tools ----------
class ToolInfo(BaseModel):
    name: str
    description: str
    input_schema: dict[str, Any]
    enabled: bool
    requires_approval: bool
    available: bool
    availability_note: str | None = None


# ---------- Tasks ----------
class CreateTaskRequest(BaseModel):
    instruction: str = Field(min_length=3, max_length=8000)
    auto_execute: bool = False


class StepOut(BaseModel):
    step_id: str
    order_index: int
    description: str
    tool_name: str
    tool_input: dict[str, Any]
    depends_on: list[str]
    sensitive: bool
    status: str
    output: dict[str, Any] | None = None
    error: str | None = None
    retry_count: int = 0
    started_at: datetime | None = None
    finished_at: datetime | None = None

    model_config = {"from_attributes": True}


class TaskOut(BaseModel):
    id: int
    instruction: str
    status: str
    plan: dict[str, Any] | None = None
    result: dict[str, Any] | None = None
    error: str | None = None
    created_at: datetime
    started_at: datetime | None = None
    finished_at: datetime | None = None
    duration_seconds: float | None = None
    steps: list[StepOut] = []

    model_config = {"from_attributes": True}


class TaskSummary(BaseModel):
    id: int
    instruction: str
    status: str
    created_at: datetime
    duration_seconds: float | None = None
    step_count: int = 0
    completed_steps: int = 0
    failed_steps: int = 0


class PlanStep(BaseModel):
    step_id: str = Field(pattern=r"^[a-zA-Z0-9_-]+$")
    description: str
    tool_name: str
    tool_input: dict[str, Any] = Field(default_factory=dict)
    depends_on: list[str] = Field(default_factory=list)
    sensitive: bool = False


class ExecutionPlan(BaseModel):
    summary: str
    steps: list[PlanStep] = Field(min_length=1)
    clarification_needed: str | None = None


class ApprovalRequest(BaseModel):
    step_id: str
    approved: bool


class LogOut(BaseModel):
    id: int
    event: str
    detail: dict[str, Any] | None = None
    created_at: datetime

    model_config = {"from_attributes": True}


class DashboardStats(BaseModel):
    total_tasks: int
    completed: int
    failed: int
    running: int
    pending: int
    recent_activity: list[dict[str, Any]]
