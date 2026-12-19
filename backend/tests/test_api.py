import pytest


def test_health(client):
    r = client.get("/api/health")
    assert r.status_code == 200
    body = r.json()
    assert body["status"] == "ok"
    assert body["llm_available"] is False  # no key in tests


def test_create_and_get_task(client):
    r = client.post("/api/tasks/create", json={
        "instruction": "Write a short note to a file",
        "auto_execute": False,
    })
    assert r.status_code == 201, r.text
    task = r.json()
    assert task["id"] > 0
    assert task["steps"], "plan should contain steps"

    r2 = client.get(f"/api/tasks/{task['id']}")
    assert r2.status_code == 200
    assert r2.json()["instruction"] == "Write a short note to a file"


def test_create_task_validation_error(client):
    r = client.post("/api/tasks/create", json={"instruction": "hi"})
    # 'hi' is 2 chars < min_length 3
    assert r.status_code == 422


def test_task_not_found(client):
    assert client.get("/api/tasks/99999").status_code == 404
    assert client.get("/api/tasks/99999/logs").status_code == 404


def test_list_tasks_and_stats(client):
    client.post("/api/tasks/create", json={"instruction": "test task one", "auto_execute": False})
    tasks = client.get("/api/tasks").json()
    assert len(tasks) >= 1
    stats = client.get("/api/tasks/stats").json()
    assert stats["total_tasks"] >= 1


def test_logs_endpoint(client):
    t = client.post("/api/tasks/create", json={"instruction": "log check task", "auto_execute": False}).json()
    logs = client.get(f"/api/tasks/{t['id']}/logs").json()
    assert isinstance(logs, list)


def test_tools_listing(client):
    tools = client.get("/api/tools").json()
    names = {t["name"] for t in tools}
    assert {"web_search", "file_write", "csv_export", "summarize_text", "email_send"} <= names
    for t in tools:
        assert "input_schema" in t and "enabled" in t


def test_tool_toggle(client):
    r = client.post("/api/tools/file_write/toggle", json={"enabled": False})
    assert r.status_code == 200
    tools = {t["name"]: t for t in client.get("/api/tools").json()}
    assert tools["file_write"]["enabled"] is False
    client.post("/api/tools/file_write/toggle", json={"enabled": True})
    assert client.post("/api/tools/nonexistent/toggle", json={"enabled": True}).status_code == 404


def test_auth_required(client):
    from fastapi.testclient import TestClient
    from app.main import app
    with TestClient(app) as anon:
        assert anon.get("/api/tasks").status_code == 401
        assert anon.get("/api/health").status_code == 200  # health is public
        assert anon.get("/api/tasks", headers={"Authorization": "Bearer wrong"}).status_code == 401


def test_pause_cancel_non_running_task(client):
    t = client.post("/api/tasks/create", json={"instruction": "pause me task", "auto_execute": False}).json()
    # task is pending, not running in orchestrator -> 409
    assert client.post(f"/api/tasks/{t['id']}/pause").status_code == 409
    r = client.post(f"/api/tasks/{t['id']}/cancel")
    assert r.status_code == 200
    assert r.json()["status"] == "cancelled"
