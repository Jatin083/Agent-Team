# Multi-Agent LLM Team (Planner, Coder, Reviewer)

An AI agent team that plans, writes code and reviews it to solve software tasks automatically.

You type a task such as **"Build a todo app"**. Then:

1. The **Planner** agent breaks the task into a step-by-step plan.
2. The **Coder** agent follows the plan and writes the project files.
3. The **Reviewer** agent checks the syntax, runs the unit tests and reviews the code.
4. If the code is not accepted, the feedback goes back to the Coder, and the loop repeats (up to `MAX_ITER` times).
5. You get the final code, the plan, the review summary and a zip download.

Everything is saved in SQLite, and the web UI shows each step live.

## Features

- **Accounts.** Sign up and sign in. Passwords are hashed with scrypt, sessions use signed JWTs, and 5 failed logins in 5 minutes lock that email for a while. Each user only sees their own tasks.
- **Live preview.** The agents build a static web app (HTML, CSS, JavaScript). The Preview tab runs it in a sandboxed frame, and **Open app** opens it in its own browser tab.
- **Code, Changes and Run tabs.** Browse the files with syntax highlighting, see a line-by-line diff of what the Coder changed after each review, and copy the commands to run it on your computer.
- **Follow-up requests.** After a run, ask for a change ("add a dark mode") and the team does more rounds on the same project.
- **Real tests.** The Reviewer checks the syntax of every file and runs the generated unit tests (`node --test`, or `unittest` for Python). The UI shows how many tests passed.
- **Stop, delete with Undo, search, light and dark themes.**

## Design

The UI uses white, black and one orange accent (`#ff4f00`). It follows Apple's fluid-interface guidelines (WWDC *Designing Fluid Interfaces*):

- Buttons react on press.
- Animations are springs with no overshoot (the `motion` library).
- The tab pill slides to the selected tab.
- Headers are translucent, so content scrolls under them.
- On phones, you can drag the task drawer closed; a quick flick also closes it.
- Delete shows an Undo toast instead of a confirm dialog.
- The app respects the reduced-motion, reduced-transparency and high-contrast settings.

The relay strip at the top of a task shows which agent is working. It lights a return arc when the Reviewer sends work back to the Coder.

```
User ──► Planner ──► Coder ──► Reviewer ──► Is code accepted? ──Yes──► Final Output
                       ▲                          │
                       └──────── No (feedback) ───┘
```

## Tech stack

| Part | Technology | Why |
|---|---|---|
| Frontend | Next.js 16 (React 19, TypeScript) | Task UI, live progress, history |
| Backend | FastAPI | REST API and agent orchestration |
| Agent flow | LangGraph | Planner → Coder → Reviewer graph with the retry loop |
| LLM | Claude / OpenAI / Gemini, or the offline **mock** | Chosen with `LLM_PROVIDER` |
| Database | SQLite | Tasks, plans, code, reviews, iterations, logs |
| Deployment | Docker + docker-compose | One command setup |

## Project structure

```
multi-agent-llm-team/
├── backend/
│   ├── app/
│   │   ├── main.py      # FastAPI routes
│   │   ├── graph.py     # LangGraph workflow (the core loop)
│   │   ├── agents.py    # Planner, Coder, Reviewer + automatic checks
│   │   ├── llm.py       # Claude / OpenAI / Gemini / mock providers
│   │   ├── db.py        # SQLite tables and queries
│   │   └── config.py    # settings from environment variables
│   ├── requirements.txt
│   ├── .env.example
│   └── Dockerfile
├── frontend/
│   ├── app/             # pages: / (new task), /history, /tasks/[id]
│   ├── components/      # TaskView, FlowDiagram, icons
│   ├── lib/api.ts       # backend API client
│   └── Dockerfile
├── docker-compose.yml
└── README.md
```

## Core logic

`backend/app/graph.py` builds this LangGraph flow, which matches the project's pseudo code:

```python
plan = planner.run(task)
for i in range(MAX_ITER):
    code = coder.run(plan, feedback)
    review = reviewer.run(code)
    if review.passed:
        break
    feedback = review.feedback
return code, plan, review
```

The Reviewer combines an LLM review with real automatic checks: every `.py` file is compiled to catch syntax errors, and the generated `test_*.py` files are run with `unittest`. If any check fails, the code is never accepted.

## Database

| Table | Key fields | Purpose |
|---|---|---|
| `tasks` | id, user_input, status, created_at | User requests and task status |
| `plans` | id, task_id, plan_text | The plan written by the Planner |
| `code_outputs` | id, task_id, iteration_no, code, files | Code written by the Coder (each iteration) |
| `reviews` | id, task_id, iteration_no, feedback, passed | Reviewer results |
| `iterations` | id, task_id, iteration_no, notes | One row per fix → review round |
| `events` | id, task_id, agent, message, created_at | Activity log shown live in the UI |
| `users` | id, name, email, password_hash, created_at | Accounts (tasks also have `user_id` and a private `share_id` for previews) |

All child tables reference `tasks(id)` with a foreign key. The file is `backend/data/agents.db`.

## Run locally

You need **Python 3.11+** and **Node.js 20+**. The backend also uses Node.js to run the generated JavaScript tests.

Open http://localhost:3000, create an account on the sign-up page, then enter a task.

### 1. Backend (FastAPI)

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\activate          # macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
copy .env.example .env            # macOS/Linux: cp .env.example .env
uvicorn app.main:app --reload --port 8000
```

API docs: http://localhost:8000/docs

### 2. Frontend (Next.js)

In a second terminal:

```powershell
cd frontend
npm install
npm run dev
```

Open http://localhost:3000 and enter a task.

### Choosing the LLM

By default `LLM_PROVIDER=mock`, so the app works with **no API key**. The mock agents give fixed answers for todo apps, calculators and a generic "item manager". The first draft has a deliberate bug, so you can watch the Reviewer catch it and the Coder fix it on iteration 2.

To use a real model, edit `backend/.env`:

| Provider | Settings |
|---|---|
| Claude (default real provider) | `LLM_PROVIDER=anthropic`, `ANTHROPIC_API_KEY=...`, `ANTHROPIC_MODEL=claude-sonnet-5-5` |
| OpenAI | `LLM_PROVIDER=openai`, `OPENAI_API_KEY=...`, `OPENAI_MODEL=gpt-5` |
| Gemini | `LLM_PROVIDER=gemini`, `GEMINI_API_KEY=...`, `GEMINI_MODEL=gemini-2.5-pro` |

The Claude provider turns on Anthropic's server-side fallback (`fallbacks: "default"`). If the model declines a request, the API retries it on a fallback model. Remove those two arguments in `backend/app/llm.py` if you don't want this.

**Safety note:** to run the generated tests, the Reviewer executes model-written code on your machine. This is on by default only for the mock provider. With a real provider, set `RUN_GENERATED_TESTS=true` to turn it on, preferably inside Docker.

## Run with Docker

```powershell
docker compose up --build
```

- Frontend: http://localhost:3000
- Backend: http://localhost:8000/docs

To use Claude, put `LLM_PROVIDER=anthropic` and `ANTHROPIC_API_KEY=...` in a `.env` file next to `docker-compose.yml` (see `.env.example`). The database is kept in the `agents-data` volume.

## Deploy online

- **Frontend on Vercel:** import the repo, set the root directory to `frontend`, and add the environment variable `NEXT_PUBLIC_API_URL=https://<your-backend-url>`.
- **Backend on Render or Railway:** create a web service from the `backend` folder using its Dockerfile. Both platforms set `PORT`, and the container listens on it. Add your LLM keys and `CORS_ORIGINS=https://<your-vercel-app>.vercel.app`.
- SQLite is a file, so attach a persistent disk (Render) or volume (Railway) mounted at `/app/data`. Otherwise history is lost on each redeploy.

## API

| Method | Path | Description |
|---|---|---|
| GET | `/api/health` | Status and the active provider |
| POST | `/api/auth/register`, `/api/auth/login` | Create an account or sign in; returns a token |
| GET | `/api/auth/me` | The signed-in user |
| POST | `/api/tasks` | Start a task: `{"user_input": "Build a todo app", "max_iter": 3}` |
| GET | `/api/tasks` | Your task history |
| GET | `/api/tasks/{id}` | Plan, rounds, code, reviews and log for one task |
| POST | `/api/tasks/{id}/refine` | Ask for a change: `{"request": "add a dark mode"}` |
| POST | `/api/tasks/{id}/cancel` | Stop a running task |
| DELETE | `/api/tasks/{id}` | Delete a task |
| GET | `/api/tasks/{id}/zip` | Download the final project as a zip |
| GET | `/preview/{share_id}/{round}/index.html` | The generated app, sandboxed (no sign-in; the share id is private) |

## Team

Built by **Jatin** · MCA (AIML), Section A · Faculty: Miss Palak Kalksi · SGT University
