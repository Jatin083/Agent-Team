"""SQLite storage for users, tasks, the code crew (plans, code, reviews), the research crew
(sources, reports, critiques), iterations and the activity log."""

import json
import secrets
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone

from app import config

SCHEMA = """
CREATE TABLE IF NOT EXISTS users (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    name           TEXT NOT NULL,
    email          TEXT NOT NULL UNIQUE,
    password_hash  TEXT NOT NULL,
    created_at     TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS tasks (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id     INTEGER REFERENCES users(id) ON DELETE CASCADE,
    share_id    TEXT,
    user_input  TEXT NOT NULL,
    mode        TEXT NOT NULL DEFAULT 'code',
    status      TEXT NOT NULL DEFAULT 'queued',
    provider    TEXT,
    created_at  TEXT NOT NULL,
    updated_at  TEXT
);
CREATE TABLE IF NOT EXISTS plans (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    task_id    INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    plan_text  TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS code_outputs (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    task_id       INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    iteration_no  INTEGER NOT NULL DEFAULT 1,
    code          TEXT NOT NULL,
    files         TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS reviews (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    task_id       INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    iteration_no  INTEGER NOT NULL DEFAULT 1,
    feedback      TEXT NOT NULL,
    passed        INTEGER NOT NULL DEFAULT 0,
    tests_passed  INTEGER NOT NULL DEFAULT 0,
    tests_total   INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS iterations (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    task_id       INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    iteration_no  INTEGER NOT NULL,
    notes         TEXT
);
CREATE TABLE IF NOT EXISTS sources (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    task_id     INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    n           INTEGER NOT NULL,
    round_no    INTEGER NOT NULL DEFAULT 1,
    query       TEXT,
    title       TEXT,
    url         TEXT NOT NULL,
    snippet     TEXT,
    content     TEXT,
    kept        INTEGER,
    reason      TEXT,
    summary     TEXT,
    key_points  TEXT
);
CREATE TABLE IF NOT EXISTS reports (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    task_id       INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    iteration_no  INTEGER NOT NULL,
    markdown      TEXT NOT NULL,
    sources       TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS critiques (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    task_id         INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    iteration_no    INTEGER NOT NULL,
    verdict         TEXT NOT NULL,
    feedback        TEXT NOT NULL,
    passed          INTEGER NOT NULL DEFAULT 0,
    coverage        INTEGER NOT NULL DEFAULT 0,
    citation_score  INTEGER NOT NULL DEFAULT 0,
    cited           INTEGER NOT NULL DEFAULT 0,
    total           INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS events (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    task_id     INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    agent       TEXT NOT NULL,
    message     TEXT NOT NULL,
    created_at  TEXT NOT NULL
);
"""

FINISHED = ("completed", "failed", "max_iterations", "cancelled")

# Columns added after the first version; added to older databases on startup.
MIGRATIONS = {
    "tasks": {"user_id": "INTEGER REFERENCES users(id) ON DELETE CASCADE", "share_id": "TEXT",
              "mode": "TEXT NOT NULL DEFAULT 'code'"},
    "reviews": {"tests_passed": "INTEGER NOT NULL DEFAULT 0", "tests_total": "INTEGER NOT NULL DEFAULT 0"},
}


def now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


@contextmanager
def connect():
    conn = sqlite3.connect(config.DB_PATH, timeout=10)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    try:
        yield conn
        conn.commit()
    finally:
        conn.close()


def init_db() -> None:
    config.DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    with connect() as conn:
        conn.execute("PRAGMA journal_mode = WAL")
        conn.executescript(SCHEMA)
        for table, cols in MIGRATIONS.items():
            have = {r["name"] for r in conn.execute(f"PRAGMA table_info({table})")}
            for col, ddl in cols.items():
                if col not in have:
                    conn.execute(f"ALTER TABLE {table} ADD COLUMN {col} {ddl}")
        conn.execute("CREATE UNIQUE INDEX IF NOT EXISTS idx_tasks_share ON tasks(share_id)")
        conn.execute("CREATE INDEX IF NOT EXISTS idx_tasks_user ON tasks(user_id)")
        for row in conn.execute("SELECT id FROM tasks WHERE share_id IS NULL").fetchall():
            conn.execute("UPDATE tasks SET share_id = ? WHERE id = ?", (secrets.token_urlsafe(16), row["id"]))
        # Tasks left running when the server stopped can never finish.
        placeholders = ",".join("?" * len(FINISHED))
        conn.execute(
            f"UPDATE tasks SET status = 'failed', updated_at = ? WHERE status NOT IN ({placeholders})",
            (now(), *FINISHED),
        )


# ---------- users ----------

def create_user(name: str, email: str, password_hash: str) -> int:
    with connect() as conn:
        cur = conn.execute(
            "INSERT INTO users (name, email, password_hash, created_at) VALUES (?, ?, ?, ?)",
            (name, email, password_hash, now()),
        )
        return cur.lastrowid


def get_user_by_email(email: str) -> dict | None:
    with connect() as conn:
        row = conn.execute("SELECT * FROM users WHERE email = ?", (email,)).fetchone()
    return dict(row) if row else None


def get_user(user_id: int) -> dict | None:
    with connect() as conn:
        row = conn.execute("SELECT id, name, email, created_at FROM users WHERE id = ?", (user_id,)).fetchone()
    return dict(row) if row else None


# ---------- writes ----------

def create_task(user_id: int, user_input: str, provider: str, mode: str = "code") -> int:
    with connect() as conn:
        cur = conn.execute(
            "INSERT INTO tasks (user_id, share_id, user_input, mode, status, provider, created_at, updated_at) "
            "VALUES (?, ?, ?, ?, 'queued', ?, ?, ?)",
            (user_id, secrets.token_urlsafe(16), user_input, mode, provider, now(), now()),
        )
        return cur.lastrowid


def delete_task(task_id: int) -> None:
    with connect() as conn:
        conn.execute("DELETE FROM tasks WHERE id = ?", (task_id,))


def set_status(task_id: int, status: str) -> None:
    with connect() as conn:
        conn.execute("UPDATE tasks SET status = ?, updated_at = ? WHERE id = ?", (status, now(), task_id))


def add_event(task_id: int, agent: str, message: str) -> None:
    with connect() as conn:
        conn.execute(
            "INSERT INTO events (task_id, agent, message, created_at) VALUES (?, ?, ?, ?)",
            (task_id, agent, message, now()),
        )


def save_plan(task_id: int, plan_text: str) -> None:
    with connect() as conn:
        conn.execute("INSERT INTO plans (task_id, plan_text) VALUES (?, ?)", (task_id, plan_text))


def save_code(task_id: int, iteration_no: int, files: dict[str, str]) -> None:
    code = "\n\n".join(f"// ===== {path} =====\n{content}" for path, content in files.items())
    with connect() as conn:
        conn.execute(
            "INSERT INTO code_outputs (task_id, iteration_no, code, files) VALUES (?, ?, ?, ?)",
            (task_id, iteration_no, code, json.dumps(files)),
        )


def save_review(
    task_id: int, iteration_no: int, feedback: str, passed: bool, tests_passed: int = 0, tests_total: int = 0
) -> None:
    with connect() as conn:
        conn.execute(
            "INSERT INTO reviews (task_id, iteration_no, feedback, passed, tests_passed, tests_total) "
            "VALUES (?, ?, ?, ?, ?, ?)",
            (task_id, iteration_no, feedback, int(passed), tests_passed, tests_total),
        )


def save_iteration(task_id: int, iteration_no: int, notes: str) -> None:
    with connect() as conn:
        conn.execute(
            "INSERT INTO iterations (task_id, iteration_no, notes) VALUES (?, ?, ?)",
            (task_id, iteration_no, notes),
        )


# ---------- research writes ----------

def add_sources(task_id: int, round_no: int, sources: list[dict]) -> None:
    with connect() as conn:
        conn.executemany(
            "INSERT INTO sources (task_id, n, round_no, query, title, url, snippet, content) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
            [(task_id, s["n"], round_no, s.get("query"), s.get("title"), s["url"], s.get("snippet"), s.get("content"))
             for s in sources],
        )


def save_notes(task_id: int, notes: dict[int, dict]) -> None:
    with connect() as conn:
        conn.executemany(
            "UPDATE sources SET kept = ?, reason = ?, summary = ?, key_points = ? WHERE task_id = ? AND n = ?",
            [(int(v["keep"]), v.get("reason", ""), v.get("summary", ""), json.dumps(v.get("key_points", [])), task_id, n)
             for n, v in notes.items()],
        )


def save_report(task_id: int, iteration_no: int, markdown: str, sources: list[dict]) -> None:
    refs = [{"ref": s["ref"], "n": s["n"], "title": s["title"], "url": s["url"]} for s in sources]
    with connect() as conn:
        conn.execute("INSERT INTO reports (task_id, iteration_no, markdown, sources) VALUES (?, ?, ?, ?)",
                     (task_id, iteration_no, markdown, json.dumps(refs)))


def save_critique(task_id: int, iteration_no: int, c: dict) -> None:
    with connect() as conn:
        conn.execute(
            "INSERT INTO critiques (task_id, iteration_no, verdict, feedback, passed, coverage, citation_score, cited, total) "
            "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
            (task_id, iteration_no, c["verdict"], c["feedback"], int(c["passed"]), c.get("coverage", 0),
             c.get("citation_score", 0), c["checks"]["cited"], c["checks"]["total"]),
        )


def get_sources(task_id: int) -> list[dict]:
    with connect() as conn:
        rows = conn.execute("SELECT * FROM sources WHERE task_id = ? ORDER BY n", (task_id,)).fetchall()
    out = []
    for r in rows:
        d = dict(r)
        d["key_points"] = json.loads(d["key_points"]) if d["key_points"] else []
        d["kept"] = None if d["kept"] is None else bool(d["kept"])
        d.pop("task_id", None)
        out.append(d)
    return out


def report_count(task_id: int) -> int:
    with connect() as conn:
        row = conn.execute("SELECT MAX(iteration_no) AS n FROM reports WHERE task_id = ?", (task_id,)).fetchone()
    return row["n"] or 0


# ---------- reads ----------

def list_tasks(user_id: int) -> list[dict]:
    with connect() as conn:
        rows = conn.execute(
            """
            SELECT t.id, t.user_input, t.mode, t.status, t.provider, t.created_at, t.updated_at,
                   (SELECT COUNT(*) FROM iterations i WHERE i.task_id = t.id) AS iteration_count,
                   COALESCE((SELECT passed FROM reviews r WHERE r.task_id = t.id ORDER BY r.id DESC LIMIT 1),
                            (SELECT passed FROM critiques c WHERE c.task_id = t.id ORDER BY c.id DESC LIMIT 1)) AS last_passed
            FROM tasks t WHERE t.user_id = ? ORDER BY t.id DESC
            """,
            (user_id,),
        ).fetchall()
    return [dict(r) for r in rows]


def task_owner(task_id: int) -> int | None:
    with connect() as conn:
        row = conn.execute("SELECT user_id FROM tasks WHERE id = ?", (task_id,)).fetchone()
    return row["user_id"] if row else None


def task_id_by_share(share_id: str) -> int | None:
    with connect() as conn:
        row = conn.execute("SELECT id FROM tasks WHERE share_id = ?", (share_id,)).fetchone()
    return row["id"] if row else None


def get_files(task_id: int, iteration_no: int | None = None) -> dict[str, str] | None:
    with connect() as conn:
        if iteration_no is None:
            row = conn.execute(
                "SELECT files FROM code_outputs WHERE task_id = ? ORDER BY iteration_no DESC LIMIT 1", (task_id,)
            ).fetchone()
        else:
            row = conn.execute(
                "SELECT files FROM code_outputs WHERE task_id = ? AND iteration_no = ?", (task_id, iteration_no)
            ).fetchone()
    return json.loads(row["files"]) if row else None


def iteration_count(task_id: int) -> int:
    with connect() as conn:
        row = conn.execute("SELECT MAX(iteration_no) AS n FROM code_outputs WHERE task_id = ?", (task_id,)).fetchone()
    return row["n"] or 0


def get_plan(task_id: int) -> str | None:
    with connect() as conn:
        row = conn.execute("SELECT plan_text FROM plans WHERE task_id = ? ORDER BY id DESC LIMIT 1", (task_id,)).fetchone()
    return row["plan_text"] if row else None


def get_task(task_id: int) -> dict | None:
    with connect() as conn:
        task = conn.execute(
            "SELECT id, user_id, share_id, user_input, mode, status, provider, created_at, updated_at FROM tasks WHERE id = ?",
            (task_id,),
        ).fetchone()
        if task is None:
            return None
        codes = conn.execute("SELECT * FROM code_outputs WHERE task_id = ? ORDER BY iteration_no", (task_id,)).fetchall()
        reviews = conn.execute("SELECT * FROM reviews WHERE task_id = ? ORDER BY iteration_no", (task_id,)).fetchall()
        iters = conn.execute("SELECT * FROM iterations WHERE task_id = ? ORDER BY iteration_no", (task_id,)).fetchall()
        events = conn.execute("SELECT * FROM events WHERE task_id = ? ORDER BY id", (task_id,)).fetchall()
        reports = conn.execute("SELECT * FROM reports WHERE task_id = ? ORDER BY iteration_no", (task_id,)).fetchall()
        crits = conn.execute("SELECT * FROM critiques WHERE task_id = ? ORDER BY iteration_no", (task_id,)).fetchall()

    if task["mode"] == "research":
        report_by_iter = {r["iteration_no"]: {"markdown": r["markdown"], "sources": json.loads(r["sources"])} for r in reports}
        crit_by_iter = {
            c["iteration_no"]: {k: c[k] for k in ("verdict", "feedback", "coverage", "citation_score", "cited", "total")}
            | {"passed": bool(c["passed"])}
            for c in crits
        }
        notes_by_iter = {i["iteration_no"]: i["notes"] for i in iters}
        numbers = sorted(set(report_by_iter) | set(crit_by_iter))
        return {
            "task": dict(task),
            "plan": get_plan(task_id),
            "sources": get_sources(task_id),
            "iterations": [
                {"iteration_no": n, "report": report_by_iter.get(n), "critique": crit_by_iter.get(n), "notes": notes_by_iter.get(n),
                 "files": {}, "review": None}
                for n in numbers
            ],
            "final_report": report_by_iter[max(report_by_iter)] if report_by_iter else None,
            "final_critique": crit_by_iter.get(numbers[-1]) if numbers else None,
            "final_files": {},
            "final_review": None,
            "events": [dict(e) for e in events],
        }

    code_by_iter = {c["iteration_no"]: json.loads(c["files"]) for c in codes}
    review_by_iter = {
        r["iteration_no"]: {
            "feedback": r["feedback"],
            "passed": bool(r["passed"]),
            "tests_passed": r["tests_passed"],
            "tests_total": r["tests_total"],
        }
        for r in reviews
    }
    notes_by_iter = {i["iteration_no"]: i["notes"] for i in iters}
    numbers = sorted(set(code_by_iter) | set(review_by_iter))
    iterations = [
        {
            "iteration_no": n,
            "files": code_by_iter.get(n, {}),
            "review": review_by_iter.get(n),
            "notes": notes_by_iter.get(n),
        }
        for n in numbers
    ]
    return {
        "task": dict(task),
        "plan": get_plan(task_id),
        "iterations": iterations,
        "final_files": code_by_iter[numbers[-1]] if numbers else {},
        "final_review": review_by_iter.get(numbers[-1]) if numbers else None,
        "events": [dict(e) for e in events],
    }
