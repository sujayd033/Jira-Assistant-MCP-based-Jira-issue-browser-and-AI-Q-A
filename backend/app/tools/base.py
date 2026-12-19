"""Base classes and errors for the tool system."""
from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any

import jsonschema


class ToolError(Exception):
    """Raised when a tool fails. The message is shown to the user."""

    def __init__(self, message: str, retryable: bool = True):
        super().__init__(message)
        self.retryable = retryable


class ToolTimeout(ToolError):
    def __init__(self, message: str):
        super().__init__(message, retryable=True)


@dataclass
class ToolResult:
    success: bool
    data: dict[str, Any] = field(default_factory=dict)
    error: str | None = None
    artifacts: list[str] = field(default_factory=list)  # workspace-relative file paths


class BaseTool:
    """Every tool subclasses this. `run` must perform real work and raise
    ToolError on failure."""

    name: str = ""
    description: str = ""
    input_schema: dict[str, Any] = {}
    sensitive: bool = False  # requires human approval before execution

    def validate(self, tool_input: dict[str, Any]) -> dict[str, Any]:
        if not isinstance(tool_input, dict):
            raise ToolError("tool input must be an object")
        try:
            jsonschema.validate(tool_input, self.input_schema)
        except jsonschema.ValidationError as exc:
            raise ToolError(f"invalid input: {exc.message}", retryable=False) from exc
        return tool_input

    def run(self, tool_input: dict[str, Any]) -> ToolResult:
        raise NotImplementedError
