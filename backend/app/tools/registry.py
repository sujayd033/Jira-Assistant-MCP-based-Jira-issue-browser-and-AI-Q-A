"""Tool registry: instantiates all tools, seeds DB enable/approval flags, runs tools."""
from __future__ import annotations

import asyncio
import concurrent.futures
from typing import Any

from sqlalchemy.orm import Session

from ..models import ToolConfig
from .api_tools import EmailDraftTool, EmailSendTool, HttpRequestTool
from .base import BaseTool, ToolError, ToolResult, ToolTimeout
from .browser_tool import BrowserClickTool, BrowserNavigateTool
from .data_tools import CsvExportTool, DataTransformTool, ExcelExportTool
from .file_tools import FileDeleteTool, FileListTool, FileReadTool, FileWriteTool, JsonProcessTool
from .summarize_tool import SummarizeTool
from .web_tools import WebExtractTool, WebSearchTool

_TOOL_CLASSES: list[type[BaseTool]] = [
    WebSearchTool,
    WebExtractTool,
    BrowserNavigateTool,
    BrowserClickTool,
    FileReadTool,
    FileWriteTool,
    FileListTool,
    FileDeleteTool,
    CsvExportTool,
    ExcelExportTool,
    DataTransformTool,
    JsonProcessTool,
    HttpRequestTool,
    SummarizeTool,
    EmailDraftTool,
    EmailSendTool,
]

_instances: dict[str, BaseTool] = {}


def _instantiate() -> dict[str, BaseTool]:
    global _instances
    if not _instances:
        _instances = {cls().name: cls() for cls in _TOOL_CLASSES}
    return _instances


def seed_tool_configs(db: Session) -> None:
    for name, tool in _instantiate().items():
        existing = db.query(ToolConfig).filter_by(name=name).first()
        if existing is None:
            db.add(
                ToolConfig(
                    name=name,
                    enabled=True,
                    requires_approval=tool.sensitive,
                )
            )
    db.commit()


def get_tool(name: str) -> BaseTool | None:
    return _instantiate().get(name)


def get_tool_config(db: Session, name: str) -> ToolConfig | None:
    return db.query(ToolConfig).filter_by(name=name).first()


def list_tools(db: Session) -> list[dict[str, Any]]:
    tools = _instantiate()
    configs = {c.name: c for c in db.query(ToolConfig).all()}
    out = []
    for name, tool in tools.items():
        cfg = configs.get(name)
        enabled = cfg.enabled if cfg else True
        note = None
        if name.startswith("browser_"):
            try:
                import playwright  # noqa: F401
            except ImportError:
                note = "playwright not installed"
                enabled = enabled and False
        if name == "excel_export":
            try:
                import openpyxl  # noqa: F401
            except ImportError:
                note = "openpyxl not installed"
        out.append(
            {
                "name": name,
                "description": tool.description,
                "input_schema": tool.input_schema,
                "enabled": enabled,
                "requires_approval": tool.sensitive or (cfg.requires_approval if cfg else False),
                "available": note is None,
                "availability_note": note,
            }
        )
    return out


def set_tool_enabled(db: Session, name: str, enabled: bool) -> bool:
    tool = _instantiate().get(name)
    if tool is None:
        return False
    cfg = get_tool_config(db, name)
    if cfg is None:
        cfg = ToolConfig(name=name, enabled=enabled, requires_approval=tool.sensitive)
        db.add(cfg)
    else:
        cfg.enabled = enabled
    db.commit()
    return True


def run_tool_sync(name: str, tool_input: dict[str, Any], timeout: int) -> ToolResult:
    """Run a tool in a worker thread with a hard timeout."""
    tool = _instantiate().get(name)
    if tool is None:
        raise ToolError(f"unknown tool: {name}", retryable=False)
    tool.validate(tool_input)

    pool = concurrent.futures.ThreadPoolExecutor(max_workers=1)
    try:
        future = pool.submit(tool.run, tool_input)
        try:
            return future.result(timeout=timeout)
        except concurrent.futures.TimeoutError:
            raise ToolTimeout(f"tool '{name}' timed out after {timeout}s")
    finally:
        pool.shutdown(wait=False, cancel_futures=True)


async def run_tool(name: str, tool_input: dict[str, Any], timeout: int) -> ToolResult:
    return await asyncio.to_thread(run_tool_sync, name, tool_input, timeout)
