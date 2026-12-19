import os
import sys
import tempfile
from pathlib import Path

import pytest

BACKEND = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND))

_tmp = tempfile.mkdtemp(prefix="agentflow_test_")
os.environ["DATABASE_URL"] = f"sqlite:///{Path(_tmp) / 'test.db'}"
os.environ["WORKSPACE_DIR"] = str(Path(_tmp) / "workspace")
os.environ["LLM_PROVIDER"] = "none"
os.environ["AUTH_TOKEN"] = "test-token"
os.environ["ENVIRONMENT"] = "production"
os.environ["MAX_RETRIES"] = "2"

from app.database import Base, engine  # noqa: E402
from app.models import Task, TaskStatus  # noqa: E402


@pytest.fixture(scope="session", autouse=True)
def _create_tables():
    Base.metadata.create_all(bind=engine)
    yield


@pytest.fixture()
def db_session():
    from app.database import SessionLocal
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


@pytest.fixture()
def client():
    from fastapi.testclient import TestClient
    from app.main import app
    with TestClient(app, headers={"Authorization": "Bearer test-token"}) as c:
        yield c
