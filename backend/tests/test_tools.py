import pytest

from app.tools.base import ToolError
from app.tools.file_tools import FileReadTool, FileWriteTool, FileListTool, FileDeleteTool, JsonProcessTool
from app.tools.data_tools import CsvExportTool, DataTransformTool
from app.tools.summarize_tool import SummarizeTool, _extractive_summary


def test_file_write_read_roundtrip():
    w = FileWriteTool()
    r = w.run({"path": "notes/hello.txt", "content": "hello world"})
    assert r.success
    out = FileReadTool().run({"path": "notes/hello.txt"})
    assert out.data["content"] == "hello world"


def test_file_path_escape_rejected():
    with pytest.raises(ToolError):
        FileReadTool().run({"path": "../outside.txt"})
    with pytest.raises(ToolError):
        FileWriteTool().run({"path": "..\\evil.txt", "content": "x"})


def test_file_list_and_delete():
    FileWriteTool().run({"path": "dir/a.txt", "content": "a"})
    listing = FileListTool().run({"path": "dir"})
    assert any(e["path"].endswith("a.txt") for e in listing.data["entries"])
    d = FileDeleteTool()
    assert d.sensitive is True
    res = d.run({"path": "dir/a.txt"})
    assert res.success
    with pytest.raises(ToolError):
        FileReadTool().run({"path": "dir/a.txt"})


def test_csv_export_creates_file(tmp_path=None):
    tool = CsvExportTool()
    res = tool.run({"filename": "companies.csv", "rows": [
        {"name": "Acme", "website": "https://acme.ai"},
        {"name": "Beta", "website": "https://beta.ai"},
    ]})
    assert res.success
    assert res.artifacts == ["companies.csv"]
    from app.config import get_settings
    content = (get_settings().workspace_path / "companies.csv").read_text()
    assert "Acme" in content and "website" in content


def test_excel_export():
    from app.tools.data_tools import ExcelExportTool
    res = ExcelExportTool().run({"filename": "data.xlsx", "rows": [{"a": 1, "b": 2}]})
    assert res.success and res.artifacts == ["data.xlsx"]


def test_data_transform_filter_and_sort():
    rows = [{"name": "a", "score": 1}, {"name": "b", "score": 5}, {"name": "c", "score": 3}]
    r = DataTransformTool().run({"rows": rows, "operation": "sort", "column": "score", "order": "desc"})
    assert r.data["rows"][0]["name"] == "b"
    r2 = DataTransformTool().run({"rows": rows, "operation": "filter_equals", "column": "name", "value": "c"})
    assert r2.data["count"] == 1
    with pytest.raises(ToolError):
        DataTransformTool().run({"rows": rows, "operation": "sort"})


def test_json_process_select_keys():
    r = JsonProcessTool().run({"data": {"a": 1, "b": 2, "c": 3}, "select_keys": ["a", "c"]})
    assert r.data["result"] == {"a": 1, "c": 3}


def test_summarize_extractive():
    text = (
        "Machine learning enables computers to learn patterns from data without explicit programming. "
        "Deep learning uses layered neural networks to model complex relationships in large datasets. "
        "These techniques power modern applications in vision, language and recommendation systems. "
        "Enterprises adopt them to automate decisions and improve customer experiences at scale."
    ) * 2
    summary = _extractive_summary(text, 2)
    assert 0 < len(summary) < len(text)
    r = SummarizeTool().run({"text": text, "max_sentences": 2})
    assert r.success and r.data["method"] in ("llm", "extractive")
