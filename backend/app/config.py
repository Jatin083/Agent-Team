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
# FreeLLMAPI: a local router that pools free-tier providers behind one OpenAI-compatible /v1 endpoint.
FREELLMAPI_URL = os.getenv("FREELLMAPI_URL", "http://localhost:3005/v1")
FREELLMAPI_KEY = os.getenv("FREELLMAPI_KEY", "")
FREELLMAPI_MODEL = os.getenv("FREELLMAPI_MODEL", "auto:smart")
FREELLMAPI_MAX_TOKENS = int(os.getenv("FREELLMAPI_MAX_TOKENS", "16000"))
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-3.6-flash")

# Free OpenAI-compatible providers. Add a key to turn one on.
GROQ_API_KEY = os.getenv("GROQ_API_KEY", "")
GROQ_MODEL = os.getenv("GROQ_MODEL", "openai/gpt-oss-120b")
CEREBRAS_API_KEY = os.getenv("CEREBRAS_API_KEY", "")
CEREBRAS_MODEL = os.getenv("CEREBRAS_MODEL", "gpt-oss-120b")
OPENROUTER_API_KEY = os.getenv("OPENROUTER_API_KEY", "")
OPENROUTER_MODEL = os.getenv("OPENROUTER_MODEL", "openai/gpt-oss-120b:free")

# Per-agent model chains: "provider[:model], provider[:model], ...". The first one that answers wins;
# a busy or rate-limited model hands the call to the next. Empty means LLM_PROVIDER.
ROLE_LLMS = {
    role: os.getenv(f"{role.upper()}_LLM", "").strip()
    for role in ("planner", "coder", "reviewer", "search", "summarizer", "writer", "critic")
}

# Web search: auto (Tavily if TAVILY_API_KEY is set, else DuckDuckGo) | tavily | ddgs | mock (offline, fixed sources).
# Default is mock while the LLM provider is mock, so the offline demo and the tests never touch the network.
TAVILY_API_KEY = os.getenv("TAVILY_API_KEY", "").strip()
SEARCH_PROVIDER = (os.getenv("SEARCH_PROVIDER", "").strip().lower()
                   or ("mock" if LLM_PROVIDER == "mock" and not any(ROLE_LLMS.values()) else "auto"))
RESULTS_PER_QUERY = int(os.getenv("RESULTS_PER_QUERY", "4"))
MAX_SOURCES = int(os.getenv("MAX_SOURCES", "14"))  # cap on sources fetched per task
FETCH_TIMEOUT = float(os.getenv("FETCH_TIMEOUT", "10"))
SOURCE_CHARS = int(os.getenv("SOURCE_CHARS", "3500"))  # text kept per source for the Summarizer

# The Reviewer (code mode) can run the generated unit tests in a temporary folder.
# This executes model-written code, so it is on by default only for the mock provider.
RUN_GENERATED_TESTS = _bool("RUN_GENERATED_TESTS", LLM_PROVIDER == "mock")
TEST_TIMEOUT = int(os.getenv("TEST_TIMEOUT", "20"))

# Orchestration
MAX_ITER = int(os.getenv("MAX_ITER", "3"))
MOCK_DELAY = float(os.getenv("MOCK_DELAY", "0.8"))  # seconds per mock step, so progress is visible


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

# browsers send the origin without a trailing slash, so drop any typed after the URL
CORS_ORIGINS = [o.strip().rstrip("/") for o in os.getenv("CORS_ORIGINS", "http://localhost:3000").split(",") if o.strip()]
