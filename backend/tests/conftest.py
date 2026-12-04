"""Tests run offline: mock models, mock search, a temporary database, no delay."""

import os
import sys
import tempfile
from pathlib import Path

_tmp = tempfile.mkdtemp(prefix="research-tests-")
os.environ.update(
    LLM_PROVIDER="mock", SEARCH_PROVIDER="mock", MOCK_DELAY="0", MAX_ITER="3",
    DB_PATH=str(Path(_tmp) / "test.db"), JWT_SECRET="test-secret-not-for-production-0123456789",
)
for role in ("PLANNER", "CODER", "REVIEWER", "SEARCH", "SUMMARIZER", "WRITER", "CRITIC"):
    os.environ[f"{role}_LLM"] = ""
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import pytest  # noqa: E402

from app import db  # noqa: E402


@pytest.fixture(autouse=True)
def fresh_db():
    db.init_db()
    yield


@pytest.fixture
def user_id():
    import secrets

    return db.create_user("Test", f"t-{secrets.token_hex(4)}@example.com", "x")
