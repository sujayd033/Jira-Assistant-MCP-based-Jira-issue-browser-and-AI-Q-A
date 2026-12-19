import pytest

from app.agent.planner import _fallback_plan, _validate_plan, create_plan
from app.schemas import ExecutionPlan, PlanStep


def test_fallback_plan_csv_request():
    plan = _fallback_plan("Research AI companies and save results to a CSV file")
    assert plan.steps
    ids = [s.step_id for s in plan.steps]
    assert len(ids) == len(set(ids))
    known = set(ids)
    for s in plan.steps:
        for d in s.depends_on:
            assert d in known
    assert any(s.tool_name == "csv_export" for s in plan.steps)


def test_fallback_plan_short_instruction_clarifies():
    plan = _fallback_plan("do it")
    assert plan.clarification_needed


def test_create_plan_without_llm_uses_fallback():
    plan = create_plan("Summarize this article about renewable energy")
    assert isinstance(plan, ExecutionPlan)
    assert plan.steps


def test_validate_plan_rejects_duplicate_ids():
    bad = ExecutionPlan(
        summary="x",
        steps=[
            PlanStep(step_id="a", description="d", tool_name="file_write"),
            PlanStep(step_id="a", description="d2", tool_name="file_write"),
        ],
    )
    with pytest.raises(ValueError):
        _validate_plan(bad)


def test_validate_plan_rejects_unknown_dependency():
    bad = ExecutionPlan(
        summary="x",
        steps=[PlanStep(step_id="a", description="d", tool_name="file_write", depends_on=["ghost"])],
    )
    with pytest.raises(ValueError):
        _validate_plan(bad)
