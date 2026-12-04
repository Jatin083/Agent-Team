# Baton: A Multi-Agent LLM System for Cited Research and Tested Code Generation

Ask a research question. A crew of AI agents searches the web, reads and summarizes the sources, writes a structured Markdown report with inline citations, and checks it before you see it. A second **Code** mode keeps the Planner, Coder and Reviewer crew.

```
Query ──► Search ──► Summarize ──► Write ──► Critic ──accept──► Report
            ▲            ▲                     │
            │            └── weak citations ───┤
            └────────── missing topics ────────┘      (at most MAX_ITER rounds)
```

| Agent | Job |
|---|---|
| **Search** | Splits the question into sub-questions, searches (DuckDuckGo via `ddgs`, or Tavily when `TAVILY_API_KEY` is set) and fetches each page. Keeps every URL. |
| **Summarize** | Summarizes each source with key facts; drops weak, off-topic and duplicate sources with a reason. |
| **Report Writer** | Markdown report with sections, inline citations `[n]` and a sources list. Citations to unknown sources are removed. |
| **Critic** | Scores coverage and citations (LLM plus automatic checks). Sends work back to Search or Summarize, or accepts. |

## Features

- Rendered report, clickable citations, sources list (kept and dropped), copy and `.md` export.
- Live progress, Stop, follow-up requests, history, accounts (scrypt + JWT), 5 themes.
- Per-agent model chains with fallback over free providers (Gemini, Groq, Cerebras, OpenRouter), plus an offline mock.
- SQLite stores tasks, sub-questions, sources, notes, report drafts and critiques.
- Page fetching refuses private, loopback and link-local addresses.

## Run locally

Backend on 8000:

```powershell
cd backend
python -m venv .venv
.venv\Scripts\pip install -r requirements.txt -r requirements-dev.txt
copy .env.example .env
.venv\Scripts\python -m uvicorn app.main:app --port 8000
```

Frontend on 3000:

```powershell
cd frontend
npm ci
copy .env.example .env.local
npm run dev
```

Offline demo: set `LLM_PROVIDER=mock` and empty every `*_LLM` line in `backend/.env`.
Tests: `cd backend; .venv\Scripts\python -m pytest -q`.

## Tech stack

Next.js 16, React 19, motion, GSAP, Lenis · FastAPI · LangGraph · SQLite · ddgs / Tavily · Gemini, Groq, Cerebras, OpenRouter.

An MCA (AIML) project by Jatin.
