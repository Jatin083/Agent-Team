"""The three agents: Planner, Coder and Reviewer."""

import json
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path, PurePosixPath

from app import config

PLANNER_SYSTEM = """You are the Planner agent in a team of three AI agents (Planner, Coder, Reviewer).
Read the user's software task and break it into a short, clear, numbered step-by-step plan
(4 to 8 steps) that a Coder can follow. Keep the solution small and runnable.
The result is a static web app (HTML, CSS, JavaScript) that opens in a browser, with the rules in
logic.js and unit tests in logic.test.js (node:test).
Reply with the plan only, as plain text."""

CODER_SYSTEM = """You are the Coder agent in a team of three AI agents (Planner, Coder, Reviewer).
Implement the plan as a small, complete, runnable project.
Rules:
- Build a self-contained static web app that runs by opening index.html (no build step, no CDN):
  index.html, style.css, app.js (page logic), and logic.js (pure functions, no DOM).
- logic.js must work in the browser and in Node: end it with
  `if (typeof module !== "undefined") module.exports = api; else window.<Name>Logic = api;`
- Put unit tests for logic.js in logic.test.js using node:test and node:assert (CommonJS require).
- Validate user input and show errors on the page. Keep the design clean and responsive.
- Include a short README.md.
- If reviewer feedback is given, fix every point it raises and keep what already works.
- If the task lists changes the user asked for, start from your previous version and make the newest change,
  keep the earlier ones, and keep everything else working. Return every file, changed or not.
Reply with JSON only, no markdown fences, in exactly this shape:
{"summary": "<one sentence on what you did>", "files": [{"path": "app.py", "content": "..."}]}"""

REVIEWER_SYSTEM = """You are the Reviewer agent in a team of three AI agents (Planner, Coder, Reviewer).
Review the code for correctness, style, input validation and test coverage against the task and plan.
If the task lists changes the user asked for, check that the newest one was really made (and earlier ones were kept);
if it was not, the code is not accepted.
You also get the results of automatic checks (syntax check and unit test run). Failing checks mean the
code is not accepted. Do not reject code over minor style preferences.
Reply with JSON only, no markdown fences, in exactly this shape:
{"passed": true or false, "feedback": "<what is wrong and exactly how to fix it, or why it is accepted>"}"""


def extract_json(text: str) -> dict:
    """Parse the first JSON object in a model reply (tolerates code fences and extra prose)."""
    text = text.strip()
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        pass
    # Reply wrapped in a ```json fence (the code inside may contain its own fences, so match greedily).
    fence = re.match(r"^```(?:json)?\s*(.*)```$", text, re.DOTALL)
    if fence:
        try:
            return json.loads(fence.group(1).strip())
        except json.JSONDecodeError:
            pass
    start, end = text.find("{"), text.rfind("}")
    if start != -1 and end > start:
        return json.loads(text[start : end + 1])
    raise json.JSONDecodeError("No JSON object found", text, 0)


def safe_path(path: str) -> str | None:
    """Keep generated file paths relative and inside the project folder."""
    p = PurePosixPath(path.replace("\\", "/").lstrip("/"))
    if not p.parts or any(part in ("..", "") for part in p.parts) or ":" in p.parts[0]:
        return None
    return str(p)


class Planner:
    def __init__(self, llm):
        self.llm = llm

    def run(self, task: str) -> str:
        return self.llm.complete(PLANNER_SYSTEM, f"Task: {task}", role="planner", context={"task": task}).strip()


class Coder:
    def __init__(self, llm):
        self.llm = llm

    def run(self, task: str, plan: str, feedback: str = "", previous: dict | None = None) -> tuple[dict, str]:
        prompt = f"Task: {task}\n\nPlan:\n{plan}\n"
        if feedback:
            prompt += f"\nReviewer feedback to fix:\n{feedback}\n"
        if previous:
            prompt += "\nYour previous version:\n" + "\n".join(
                f"--- {path} ---\n{content}" for path, content in previous.items()
            )
        reply = self.llm.complete(
            CODER_SYSTEM, prompt, role="coder", context={"task": task, "plan": plan, "feedback": feedback}
        )
        try:
            data = extract_json(reply)
            files = {}
            for f in data.get("files", []):
                path = safe_path(str(f.get("path", "")))
                if path:
                    files[path] = str(f.get("content", ""))
            summary = str(data.get("summary", ""))
        except (json.JSONDecodeError, AttributeError, TypeError):
            files, summary = {}, ""
        if not files:  # model ignored the JSON format: keep its answer as a single file
            files = {"solution.md": reply}
            summary = "Coder reply was not valid JSON; saved it as solution.md."
        return files, summary


def _run(cmd: list[str], cwd: str) -> tuple[bool, str]:
    try:
        r = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True, timeout=config.TEST_TIMEOUT)
        return r.returncode == 0, (r.stdout + r.stderr).strip()
    except subprocess.TimeoutExpired:
        return False, f"Timed out after {config.TEST_TIMEOUT}s"


def run_checks(files: dict[str, str]) -> dict:
    """Automatic checks: syntax of every .py/.js file, then the unit tests if enabled."""
    lines, ok = [], True
    node = shutil.which("node")
    py_tests = [p for p in files if PurePosixPath(p).name.startswith("test") and p.endswith(".py")]
    js_tests = [p for p in files if p.endswith((".test.js", ".spec.js"))]
    passed = total = 0

    with tempfile.TemporaryDirectory() as tmp:
        for path, content in files.items():
            target = Path(tmp, path)
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_text(content, encoding="utf-8")

        for path, content in files.items():
            if path.endswith(".py"):
                try:
                    compile(content, path, "exec")
                    lines.append(f"Syntax OK: {path}")
                except SyntaxError as exc:
                    ok = False
                    lines.append(f"Syntax error in {path}, line {exc.lineno}: {exc.msg}")
            elif path.endswith(".js") and node:
                good, out = _run([node, "--check", path], tmp)
                ok = ok and good
                lines.append(f"Syntax OK: {path}" if good else f"Syntax error in {path}: {out[-1500:]}")

        if not (py_tests or js_tests):
            lines.append("No test files found.")
        elif not config.RUN_GENERATED_TESTS:
            lines.append("Running generated tests is turned off (RUN_GENERATED_TESTS=false).")
        elif ok:
            if py_tests:
                good, out = _run([sys.executable, "-m", "unittest", "discover", "-v"], tmp)
                ok = ok and good
                m = re.search(r"Ran (\d+) test", out)
                n = int(m.group(1)) if m else 0
                f = re.search(r"failures=(\d+)", out), re.search(r"errors=(\d+)", out)
                bad = sum(int(x.group(1)) for x in f if x)
                total += n
                passed += n - bad
                lines.append("Python tests: " + ("PASSED" if good else "FAILED"))
                lines.append(out[-4000:])
            if js_tests and node:
                good, out = _run([node, "--test", *js_tests], tmp)
                ok = ok and good
                p = re.search(r"^. pass (\d+)", out, re.MULTILINE)
                t = re.search(r"^. tests (\d+)", out, re.MULTILINE)
                total += int(t.group(1)) if t else 0
                passed += int(p.group(1)) if p else 0
                lines.append("JavaScript tests: " + ("PASSED" if good else "FAILED"))
                lines.append(out[-4000:])
            elif js_tests:
                lines.append("Node.js is not installed, so the JavaScript tests were skipped.")

    return {"ok": ok, "passed": passed, "total": total, "report": "\n".join(lines)}


class Reviewer:
    def __init__(self, llm):
        self.llm = llm

    def run(self, task: str, plan: str, files: dict[str, str]) -> dict:
        checks = run_checks(files)
        code = "\n".join(f"--- {path} ---\n{content}" for path, content in files.items())
        prompt = f"Task: {task}\n\nPlan:\n{plan}\n\nCode:\n{code}\n\nAutomatic checks:\n{checks['report']}"
        reply = self.llm.complete(
            REVIEWER_SYSTEM, prompt, role="reviewer", context={"task": task, "checks": checks}
        )
        try:
            data = extract_json(reply)
            passed = bool(data.get("passed"))
            feedback = str(data.get("feedback", "")).strip()
        except (json.JSONDecodeError, AttributeError):
            passed, feedback = False, reply.strip()
        passed = passed and checks["ok"]  # failing checks always block acceptance
        return {"passed": passed, "feedback": feedback or "No feedback given.", "checks": checks}
