"""Reads settings from environment variables (and an optional .env file)."""

import os
from pathlib import Path

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")


def _bool(name: str, default: bool) -> bool:
    value = os.getenv(name)
    if value is None or value == "":
        return default
    return value.strip().lower() in {"1", "true", "yes", "on"}


# Which LLM the agents use: mock | anthropic | openai | gemini
LLM_PROVIDER = os.getenv("LLM_PROVIDER", "mock").strip().lower()

ANTHROPIC_MODEL = os.getenv("ANTHROPIC_MODEL", "claude-sonnet-5-5")
OPENAI_MODEL = os.getenv("OPENAI_MODEL", "gpt-5")
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-2.5-pro")

# Orchestration
MAX_ITER = int(os.getenv("MAX_ITER", "3"))
MOCK_DELAY = float(os.getenv("MOCK_DELAY", "0.8"))  # seconds per mock step, so progress is visible

# The reviewer can run the generated unit tests in a temporary folder.
# This executes model-written code, so it is on by default only for the mock provider.
RUN_GENERATED_TESTS = _bool("RUN_GENERATED_TESTS", LLM_PROVIDER == "mock")
TEST_TIMEOUT = int(os.getenv("TEST_TIMEOUT", "20"))

DB_PATH = Path(os.getenv("DB_PATH", str(BASE_DIR / "data" / "agents.db")))

TOKEN_HOURS = int(os.getenv("TOKEN_HOURS", "72"))


def _jwt_secret() -> str:
    """Use JWT_SECRET if set; otherwise create one and keep it next to the database."""
    value = os.getenv("JWT_SECRET", "").strip()
    if value:
        return value
    path = DB_PATH.parent / ".jwt_secret"
    path.parent.mkdir(parents=True, exist_ok=True)
    if not path.exists():
        import secrets

        path.write_text(secrets.token_urlsafe(48), encoding="utf-8")
    return path.read_text(encoding="utf-8").strip()


JWT_SECRET = _jwt_secret()

CORS_ORIGINS =[o.strip() for o in os.getenv("CORS_ORIGINS", "http://localhost:3000").split(",") if o.strip()]
