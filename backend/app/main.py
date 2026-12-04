"""FastAPI app: accounts, tasks, live progress, previews and downloads."""

import io
import mimetypes
import re
import threading
import zipfile
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, HTTPException, Response, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field, field_validator

from app import config, db
from app.auth import create_token, current_user, hash_password, login_limiter, verify_password, _DUMMY_HASH
from app.graph import request_cancel, run_team
from app.research_graph import run_research


@asynccontextmanager
async def lifespan(_: FastAPI):
    db.init_db()
    yield


app = FastAPI(
    title="Baton API",
    description="Two crews on LangGraph: Search, Summarize, Report Writer and Critic for research; Planner, Coder and Reviewer for code.",
    version="2.0.0",
    lifespan=lifespan,
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=config.CORS_ORIGINS,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["Content-Disposition"],
)

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


# ---------------------------------------------------------------- auth

class RegisterIn(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    email: str = Field(max_length=254)
    password: str = Field(min_length=8, max_length=200)

    @field_validator("email")
    @classmethod
    def check_email(cls, v: str) -> str:
        v = v.strip().lower()
        if not EMAIL_RE.match(v):
            raise ValueError("Enter a valid email address")
        return v


class LoginIn(BaseModel):
    email: str = Field(max_length=254)
    password: str = Field(max_length=200)


def _session(user: dict) -> dict:
    return {
        "token": create_token(user["id"]),
        "user": {"id": user["id"], "name": user["name"], "email": user["email"]},
    }


@app.post("/api/auth/register", status_code=201)
def register(body: RegisterIn):
    if db.get_user_by_email(body.email):
        raise HTTPException(status.HTTP_409_CONFLICT, "An account with this email already exists")
    user_id = db.create_user(body.name.strip(), body.email, hash_password(body.password))
    return _session(db.get_user(user_id))


@app.post("/api/auth/login")
def login(body: LoginIn):
    email = body.email.strip().lower()
    login_limiter.check(email)
    user = db.get_user_by_email(email)
    ok = verify_password(body.password, user["password_hash"] if user else _DUMMY_HASH)
    if not (user and ok):
        login_limiter.fail(email)
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Wrong email or password")
    login_limiter.reset(email)
    return _session(user)


@app.get("/api/auth/me")
def me(user: dict = Depends(current_user)):
    return user


# ---------------------------------------------------------------- tasks

class TaskIn(BaseModel):
    user_input: str = Field(min_length=3, max_length=4000)
    mode: str = Field(default="research", pattern="^(research|code)$")
    max_iter: int = Field(default=config.MAX_ITER, ge=1, le=10)


class RefineIn(BaseModel):
    request: str = Field(min_length=3, max_length=4000)
    max_iter: int = Field(default=config.MAX_ITER, ge=1, le=10)


def _own_task(task_id: int, user: dict) -> dict:
    data = db.get_task(task_id)
    if data is None or data["task"]["user_id"] != user["id"]:
        raise HTTPException(404, "Task not found")
    return data


def _start(mode: str, *args) -> None:
    target = run_research if mode == "research" else run_team
    threading.Thread(target=target, args=args, daemon=True).start()


@app.get("/api/health")
def health():
    # Short label of who runs each agent, e.g. "gemini + groq".
    from app.search import provider_name

    firsts = [(config.ROLE_LLMS[r] or config.LLM_PROVIDER).split(",")[0].split(":")[0].strip() for r in config.ROLE_LLMS if config.ROLE_LLMS[r] or r in ("planner", "coder", "reviewer")]
    return {"status": "ok", "provider": " + ".join(dict.fromkeys(firsts)), "search": provider_name(), "max_iter": config.MAX_ITER}


@app.post("/api/tasks", status_code=201)
def create_task(body: TaskIn, user: dict = Depends(current_user)):
    text = body.user_input.strip()
    task_id = db.create_task(user["id"], text, config.LLM_PROVIDER, body.mode)
    _start(body.mode, task_id, text, body.max_iter)
    return {"id": task_id, "status": "queued"}


@app.get("/api/tasks")
def list_tasks(user: dict = Depends(current_user)):
    return db.list_tasks(user["id"])


@app.get("/api/tasks/{task_id}")
def get_task(task_id: int, user: dict = Depends(current_user)):
    data = _own_task(task_id, user)
    data["task"].pop("user_id", None)
    return data


@app.post("/api/tasks/{task_id}/refine", status_code=202)
def refine_task(task_id: int, body: RefineIn, user: dict = Depends(current_user)):
    data = _own_task(task_id, user)
    if data["task"]["status"] not in db.FINISHED:
        raise HTTPException(409, "The team is still working on this task")
    mode = data["task"]["mode"]
    if mode == "code" and not data["final_files"]:
        raise HTTPException(409, "There is no code to change yet")
    if mode == "research" and not data["final_report"]:
        raise HTTPException(409, "There is no report to change yet")
    request = body.request.strip()
    db.add_event(task_id, "user", request)
    db.set_status(task_id, "queued")
    _start(mode, task_id, data["task"]["user_input"], body.max_iter, request)
    return {"id": task_id, "status": "queued"}


@app.post("/api/tasks/{task_id}/cancel", status_code=202)
def cancel_task(task_id: int, user: dict = Depends(current_user)):
    data = _own_task(task_id, user)
    if data["task"]["status"] in db.FINISHED:
        raise HTTPException(409, "This task is not running")
    # Stop at once: mark the task stopped now; the running model call's answer is thrown away when it arrives.
    request_cancel(task_id)
    db.set_status(task_id, "cancelled")
    db.add_event(task_id, "system", "Stopped by the user.")
    return {"id": task_id}


@app.delete("/api/tasks/{task_id}", status_code=204)
def delete_task(task_id: int, user: dict = Depends(current_user)):
    data = _own_task(task_id, user)
    if data["task"]["status"] not in db.FINISHED:
        request_cancel(task_id)
    db.delete_task(task_id)
    return Response(status_code=204)


@app.get("/api/tasks/{task_id}/zip")
def download_zip(task_id: int, user: dict = Depends(current_user)):
    data = _own_task(task_id, user)
    if not data["final_files"]:
        raise HTTPException(409, "No code has been generated yet")
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w", zipfile.ZIP_DEFLATED) as zf:
        for path, content in data["final_files"].items():
            zf.writestr(f"project/{path}", content)
        if data["plan"]:
            zf.writestr("project/PLAN.md", f"# Plan\n\n{data['plan']}\n")
        if data["final_review"]:
            zf.writestr("project/REVIEW.md", f"# Review\n\n{data['final_review']['feedback']}\n")
    buffer.seek(0)
    return StreamingResponse(
        buffer,
        media_type="application/zip",
        headers={"Content-Disposition": f'attachment; filename="task-{task_id}.zip"'},
    )


# ---------------------------------------------------------------- live preview

# The generated app is model-written code, so it runs in a sandbox with its own
# opaque origin: it cannot read this site's data or call the API as the user.
PREVIEW_HEADERS = {
    "Content-Security-Policy": "sandbox allow-scripts allow-forms allow-modals allow-popups",
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "no-store",
    "Referrer-Policy": "no-referrer",
}


_LINK_RE = re.compile(r"<link\b[^>]*\bhref=[\"']([^\"':]+\.css)[\"'][^>]*>", re.IGNORECASE)
_SCRIPT_RE = re.compile(r"<script\b([^>]*)\bsrc=[\"']([^\"':]+\.js)[\"']([^>]*)>\s*</script>", re.IGNORECASE)


def inline_assets(html: str, files: dict[str, str], base: str) -> str:
    """Puts the project's own CSS and JS files inside the HTML page.

    The sandboxed page has an opaque origin, and some browsers block it from loading
    separate files, so one self-contained document is the most reliable preview.
    """

    def resolve(ref: str) -> str:
        parts = [p for p in (base + ref.lstrip("./")).split("/") if p]
        return "/".join(parts)

    def css(m: re.Match) -> str:
        path = resolve(m.group(1))
        if "stylesheet" not in m.group(0).lower() or path not in files:
            return m.group(0)
        body = files[path].replace("</style", "<\\/style")
        return f"<style>/* {path} */\n{body}</style>"

    def js(m: re.Match) -> str:
        path = resolve(m.group(2))
        if path not in files:
            return m.group(0)
        attrs = (m.group(1) + m.group(3)).strip()
        attrs = f" {attrs}" if attrs else ""
        body = files[path].replace("</script", "<\\/script")
        return f"<script{attrs}>/* {path} */\n{body}</script>"

    return _SCRIPT_RE.sub(js, _LINK_RE.sub(css, html))


@app.get("/preview/{share_id}/{round}/{path:path}")
def preview(share_id: str, round: str, path: str = ""):
    """Serves a generated file. The unguessable share id is the access key."""
    task_id = db.task_id_by_share(share_id)
    if task_id is None:
        raise HTTPException(404, "Preview not found")
    iteration = None if round == "latest" else int(round) if round.isdigit() else -1
    files = db.get_files(task_id, iteration)
    if not files:
        raise HTTPException(404, "No files for this round")
    path = path or "index.html"
    if path not in files:
        if path == "index.html":
            names = "".join(f"<li>{n}</li>" for n in files)
            return Response(
                f"<p>This project has no index.html. Files:</p><ul>{names}</ul>",
                media_type="text/html",
                headers=PREVIEW_HEADERS,
            )
        raise HTTPException(404, "File not found")
    media = mimetypes.guess_type(path)[0] or "text/plain"
    if media == "text/html":
        base = path.rsplit("/", 1)[0] + "/" if "/" in path else ""
        return Response(inline_assets(files[path], files, base), media_type="text/html; charset=utf-8", headers=PREVIEW_HEADERS)
    if media.startswith("text/") or media in ("application/javascript", "application/json"):
        media += "; charset=utf-8"
    return Response(files[path], media_type=media, headers=PREVIEW_HEADERS)
