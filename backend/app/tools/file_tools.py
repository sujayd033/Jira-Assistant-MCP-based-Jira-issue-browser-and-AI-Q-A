"""File system tools sandboxed to the configured workspace directory."""
from __future__ import annotations

import json
from pathlib import Path

from ..config import get_settings
from .base import BaseTool, ToolError, ToolResult


def _resolve(rel_path: str) -> Path:
    """Resolve a user-supplied path inside the workspace; reject escapes."""
    if not isinstance(rel_path, str) or not rel_path.strip():
        raise ToolError("path must be a non-empty string", retryable=False)
    workspace = get_settings().workspace_path
    candidate = (workspace / rel_path).resolve()
    try:
        candidate.relative_to(workspace)
    except ValueError:
        raise ToolError("path escapes the workspace directory", retryable=False)
    return candidate


class FileReadTool(BaseTool):
    name = "file_read"
    description = "Read a UTF-8 text file from the workspace."
    input_schema = {
        "type": "object",
        "properties": {"path": {"type": "string"}},
        "required": ["path"],
    }

    def run(self, tool_input):
        self.validate(tool_input)
        path = _resolve(tool_input["path"])
        if not path.is_file():
            raise ToolError(f"file not found: {tool_input['path']}", retryable=False)
        if path.stat().st_size > 5_000_000:
            raise ToolError("file exceeds 5MB read limit", retryable=False)
        return ToolResult(success=True, data={"path": str(path.relative_to(get_settings().workspace_path)), "content": path.read_text(encoding="utf-8")})


class FileWriteTool(BaseTool):
    name = "file_write"
    description = "Write UTF-8 text content to a file in the workspace (creates parent dirs)."
    input_schema = {
        "type": "object",
        "properties": {
            "path": {"type": "string"},
            "content": {"type": "string"},
        },
        "required": ["path", "content"],
    }

    def run(self, tool_input):
        self.validate(tool_input)
        path = _resolve(tool_input["path"])
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(tool_input["content"], encoding="utf-8")
        return ToolResult(
            success=True,
            data={"path": str(path.relative_to(get_settings().workspace_path)), "bytes": path.stat().st_size},
        )


class FileListTool(BaseTool):
    name = "file_list"
    description = "List files and directories inside the workspace."
    input_schema = {
        "type": "object",
        "properties": {
            "path": {"type": "string", "default": "."},
            "recursive": {"type": "boolean", "default": False},
        },
    }

    def run(self, tool_input):
        self.validate(tool_input)
        path = _resolve(tool_input.get("path", "."))
        if not path.exists():
            raise ToolError(f"directory not found: {tool_input.get('path', '.')}", retryable=False)
        base = get_settings().workspace_path
        entries = []
        if tool_input.get("recursive"):
            for p in sorted(path.rglob("*")):
                entries.append({"path": str(p.relative_to(base)), "type": "dir" if p.is_dir() else "file", "size": p.stat().st_size if p.is_file() else None})
        else:
            for p in sorted(path.iterdir()):
                entries.append({"path": str(p.relative_to(base)), "type": "dir" if p.is_dir() else "file", "size": p.stat().st_size if p.is_file() else None})
        return ToolResult(success=True, data={"entries": entries, "count": len(entries)})


class FileDeleteTool(BaseTool):
    name = "file_delete"
    description = "Delete a file or empty directory inside the workspace. Requires approval."
    input_schema = {
        "type": "object",
        "properties": {"path": {"type": "string"}},
        "required": ["path"],
    }
    sensitive = True

    def run(self, tool_input):
        self.validate(tool_input)
        path = _resolve(tool_input["path"])
        if not path.exists():
            raise ToolError(f"path not found: {tool_input['path']}", retryable=False)
        if path.is_dir():
            import shutil
            shutil.rmtree(path)
        else:
            path.unlink()
        return ToolResult(success=True, data={"deleted": tool_input["path"]})


class JsonProcessTool(BaseTool):
    name = "json_process"
    description = "Parse, filter or transform JSON data with a JSONPath-like 'select' list of keys."
    input_schema = {
        "type": "object",
        "properties": {
            "data": {},
            "select_keys": {"type": "array", "items": {"type": "string"}},
        },
        "required": ["data"],
    }

    def run(self, tool_input):
        self.validate(tool_input)
        data = tool_input["data"]
        keys = tool_input.get("select_keys")
        if keys and isinstance(data, dict):
            data = {k: data[k] for k in keys if k in data}
        return ToolResult(success=True, data={"result": data, "json": json.dumps(data, default=str)[:100000]})
