"""Data export tools: CSV / Excel generation via pandas."""
from __future__ import annotations

import pandas as pd

from ..config import get_settings
from .base import BaseTool, ToolError, ToolResult

ALLOWED_EXT = {".csv", ".xlsx"}


def _safe_name(name: str) -> str:
    name = name.strip()
    if not name or "/" in name or "\\" in name or ".." in name:
        raise ToolError("invalid filename", retryable=False)
    return name


class CsvExportTool(BaseTool):
    name = "csv_export"
    description = "Write rows of data to a CSV file in the workspace."
    input_schema = {
        "type": "object",
        "properties": {
            "filename": {"type": "string", "description": "e.g. results.csv"},
            "rows": {"type": "array", "items": {"type": "object"}, "minItems": 1},
        },
        "required": ["filename", "rows"],
    }

    def run(self, tool_input):
        self.validate(tool_input)
        filename = _safe_name(tool_input["filename"])
        if not filename.lower().endswith(".csv"):
            filename += ".csv"
        df = pd.DataFrame(tool_input["rows"])
        out = get_settings().workspace_path / filename
        df.to_csv(out, index=False)
        return ToolResult(
            success=True,
            data={"file": filename, "rows": len(df), "columns": list(df.columns)},
            artifacts=[filename],
        )


class ExcelExportTool(BaseTool):
    name = "excel_export"
    description = "Write rows of data to an Excel (.xlsx) file in the workspace."
    input_schema = {
        "type": "object",
        "properties": {
            "filename": {"type": "string", "description": "e.g. results.xlsx"},
            "rows": {"type": "array", "items": {"type": "object"}, "minItems": 1},
            "sheet_name": {"type": "string", "default": "Sheet1"},
        },
        "required": ["filename", "rows"],
    }

    def run(self, tool_input):
        self.validate(tool_input)
        filename = _safe_name(tool_input["filename"])
        if not filename.lower().endswith(".xlsx"):
            filename += ".xlsx"
        df = pd.DataFrame(tool_input["rows"])
        out = get_settings().workspace_path / filename
        df.to_excel(out, index=False, sheet_name=tool_input.get("sheet_name", "Sheet1"))
        return ToolResult(
            success=True,
            data={"file": filename, "rows": len(df), "columns": list(df.columns)},
            artifacts=[filename],
        )


class DataTransformTool(BaseTool):
    name = "data_transform"
    description = "Filter, sort, group or aggregate rows of tabular data."
    input_schema = {
        "type": "object",
        "properties": {
            "rows": {"type": "array", "items": {"type": "object"}, "minItems": 1},
            "operation": {
                "type": "string",
                "enum": ["filter_equals", "filter_contains", "sort", "group_count", "limit"],
            },
            "column": {"type": "string"},
            "value": {},
            "order": {"type": "string", "enum": ["asc", "desc"], "default": "asc"},
            "limit": {"type": "integer", "minimum": 1, "maximum": 10000},
        },
        "required": ["rows", "operation"],
    }

    def run(self, tool_input):
        self.validate(tool_input)
        df = pd.DataFrame(tool_input["rows"])
        op = tool_input["operation"]
        col = tool_input.get("column")
        if op in ("filter_equals", "filter_contains", "sort", "group_count") and not col:
            raise ToolError(f"operation '{op}' requires 'column'", retryable=False)

        if op == "filter_equals":
            df = df[df[col].astype(str).str.lower() == str(tool_input.get("value", "")).lower()]
        elif op == "filter_contains":
            df = df[df[col].astype(str).str.contains(str(tool_input.get("value", "")), case=False, na=False)]
        elif op == "sort":
            df = df.sort_values(col, ascending=tool_input.get("order", "asc") == "asc")
        elif op == "group_count":
            counts = df[col].value_counts().reset_index()
            counts.columns = [col, "count"]
            df = counts
        elif op == "limit":
            df = df.head(int(tool_input["limit"]))
        out = df.to_dict(orient="records")
        return ToolResult(success=True, data={"rows": out, "count": len(out)})
