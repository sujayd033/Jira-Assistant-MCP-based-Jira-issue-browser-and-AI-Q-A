"""Task planner: turns a natural-language instruction into a validated ExecutionPlan.

Uses the configured LLM when available; falls back to a deterministic
rule-based planner so the system works without API keys.
"""
from __future__ import annotations

import re
from typing import Any

from ..config import get_settings
from ..schemas import ExecutionPlan, PlanStep
from ..tools import registry

SYSTEM_PROMPT = """You are an expert task-planning engine for an automation agent.
Given a user instruction and a list of available tools, produce a JSON execution plan.

Output ONLY valid JSON with this shape:
{
  "summary": "one-sentence summary of what will be done",
  "steps": [
    {
      "step_id": "unique_snake_case_id",
      "description": "what this step does",
      "tool_name": "one of the available tool names",
      "tool_input": { ... arguments matching the tool's input schema ... },
      "depends_on": ["step_ids this step needs first"],
      "sensitive": true|false
    }
  ],
  "clarification_needed": null or "question for the user if the instruction is ambiguous"
}

Rules:
- Use ONLY the provided tool names.
- Steps that produce data others consume must list them in depends_on.
- Mark steps sensitive=true for actions with real-world side effects (sending email, deleting files, submitting forms, purchases).
- Keep plans minimal: 1-8 steps.
- If the instruction is too vague to plan, set clarification_needed and still provide a best-effort plan.
"""


def _tool_catalog() -> str:
    tools = registry.list_tools_cached() if hasattr(registry, "list_tools_cached") else None
    if tools is None:
        # Build catalog without DB session: names + schemas only.
        from ..tools.registry import _instantiate
        tools = [
            {"name": t.name, "description": t.description, "input_schema": t.input_schema, "sensitive": t.sensitive}
            for t in _instantiate().values()
        ]
    lines = []
    for t in tools:
        lines.append(f"- {t['name']}: {t['description']}\nschema: {t['input_schema']}")
    return "\n".join(lines)


def _fallback_plan(instruction: str) -> ExecutionPlan:
    """Deterministic rule-based planner used when no LLM is available."""
    text = instruction.lower()
    steps: list[PlanStep] = []

    def add(step_id, description, tool, tool_input, depends_on=None, sensitive=False):
        steps.append(PlanStep(step_id=step_id, description=description, tool_name=tool,
                              tool_input=tool_input, depends_on=depends_on or [], sensitive=sensitive))

    wants_file = any(k in text for k in ["csv", "excel", "xlsx", "file", "save", "export", "write"])
    wants_email = "email" in text or "e-mail" in text
    wants_browser = "browser" in text or "website" in text and "search" not in text
    wants_http = "api" in text and "request" in text

    if wants_email and ("send" in text):
        add("draft_email", "Draft the email", "email_draft",
            {"to": "", "subject": "", "body": ""}, sensitive=False)
        add("send_email", "Send the drafted email (requires approval)", "email_send",
            {"to": "", "subject": "", "body": ""}, depends_on=["draft_email"], sensitive=True)
        return ExecutionPlan(summary="Draft and send an email", steps=steps)

    if wants_http:
        add("call_api", "Call the requested API endpoint", "http_request",
            {"url": "", "method": "GET"})
        return ExecutionPlan(summary="Make an API request", steps=steps)

    if "summar" in text:
        add("fetch_content", "Fetch the content to summarize", "web_extract",
            {"url": "", "max_chars": 20000})
        add("summarize", "Summarize the content", "summarize_text",
            {"text": "", "max_sentences": 5}, depends_on=["fetch_content"])
        if wants_file:
            add("save_result", "Save summary to file", "file_write",
                {"path": "summary.txt", "content": ""}, depends_on=["summarize"])
        return ExecutionPlan(summary="Fetch and summarize content", steps=steps)

    # Default research-style plan. `${step.output.path}` placeholders are
    # resolved by the orchestrator from prior step outputs.
    add("search", "Search the web for relevant information", "web_search",
        {"query": instruction, "max_results": 5})
    add("extract", "Extract details from the top search result", "web_extract",
        {"url": "${search.output.results.0.url}", "max_chars": 10000}, depends_on=["search"])
    add("summarize", "Summarize findings", "summarize_text",
        {"text": "${extract.output.text}", "max_sentences": 5}, depends_on=["extract"])
    if wants_file or "csv" in text or "excel" in text or "xlsx" in text:
        ext = "xlsx" if "excel" in text or "xlsx" in text else "csv"
        tool = "excel_export" if ext == "xlsx" else "csv_export"
        add("export", f"Export results to {ext.upper()}", tool,
            {"filename": f"results.{ext}", "rows": "${search.output.results}"}, depends_on=["search"])
    else:
        add("report", "Write a markdown report", "file_write",
            {"path": "report.md", "content": "${summarize.output.summary}"}, depends_on=["summarize"])

    clarification = None
    if len(instruction.strip()) < 15:
        clarification = "The instruction is very short — please add more detail about what you want done."
    return ExecutionPlan(summary="Research, summarize and save results", steps=steps,
                         clarification_needed=clarification)


def _validate_plan(plan: ExecutionPlan) -> ExecutionPlan:
    ids = [s.step_id for s in plan.steps]
    if len(ids) != len(set(ids)):
        raise ValueError("plan contains duplicate step_ids")
    known = set(ids)
    for s in plan.steps:
        for dep in s.depends_on:
            if dep not in known:
                raise ValueError(f"step '{s.step_id}' depends on unknown step '{dep}'")
    return plan


def create_plan(instruction: str) -> ExecutionPlan:
    """Create and validate an execution plan. Raises on unrecoverable errors."""
    settings = get_settings()
    client = None
    if settings.allow_planner_fallback is False and not settings.llm_available:
        raise RuntimeError("No LLM configured and planner fallback is disabled")

    try:
        from ..agent.llm import get_llm_client
        client = get_llm_client()
    except Exception:
        client = None

    if client is not None:
        try:
            user = f"Available tools:\n{_tool_catalog()}\n\nUser instruction:\n{instruction}"
            raw = client.plan_json(SYSTEM_PROMPT, user)
            plan = ExecutionPlan.model_validate(raw)
            return _validate_plan(plan)
        except Exception:
            if not settings.allow_planner_fallback:
                raise

    plan = _fallback_plan(instruction)
    return _validate_plan(plan)
