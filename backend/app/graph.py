"""LangGraph workflow: Planner -> Coder -> Reviewer -> (accepted? Done : back to Coder).

Same logic as the project's pseudo code:

    plan = planner.run(task)
    for i in range(MAX_ITER):
        code = coder.run(plan, feedback)
        review = reviewer.run(code)
        if review.passed:
            break
        feedback = review.feedback
    return code, plan, review

A follow-up request ("refine") skips the Planner and starts at the Coder with the
user's request as feedback and the latest files as the starting point.
"""

import threading
import uuid
from typing import TypedDict

from langgraph.graph import END, START, StateGraph

from app import db
from app.agents import Coder, Planner, Reviewer
from app.llm import describe, get_llm

# Each run gets an id. Stopping a task cancels its current run: the task is marked stopped at once
# (see request_cancel), and the run's thread throws away whatever its model call returns later.
_active: dict[int, str] = {}  # task id -> id of its current run
_cancelled: set[str] = set()  # run ids that were stopped
_lock = threading.Lock()


def request_cancel(task_id: int) -> None:
    with _lock:
        run = _active.get(task_id)
        if run:
            _cancelled.add(run)


class Cancelled(Exception):
    pass


def _check_cancel(run_id: str) -> None:
    with _lock:
        if run_id in _cancelled:
            raise Cancelled()


class TeamState(TypedDict, total=False):
    task_id: int
    run_id: str
    task: str
    max_iter: int
    start_iteration: int
    plan: str
    files: dict
    feedback: str
    iteration: int
    passed: bool


def build_graph(llms: dict):
    planner, coder, reviewer = Planner(llms["planner"]), Coder(llms["coder"]), Reviewer(llms["reviewer"])

    def plan_node(state: TeamState) -> TeamState:
        tid, run = state["task_id"], state["run_id"]
        _check_cancel(run)
        db.set_status(tid, "planning")
        db.add_event(tid, "planner", "Breaking the task into steps...")
        plan = planner.run(state["task"])
        _check_cancel(run)
        db.save_plan(tid, plan)
        db.add_event(tid, "planner", "Plan ready.")
        return {"plan": plan}

    def code_node(state: TeamState) -> TeamState:
        tid, run = state["task_id"], state["run_id"]
        _check_cancel(run)
        iteration = state["iteration"] + 1
        db.set_status(tid, "coding")
        db.add_event(tid, "coder", f"Iteration {iteration}: writing code...")
        files, summary = coder.run(state["task"], state["plan"], state.get("feedback", ""), state.get("files"))
        _check_cancel(run)
        db.save_code(tid, iteration, files)
        db.add_event(tid, "coder", f"Iteration {iteration}: generated {len(files)} file(s). {summary}".strip())
        return {"files": files, "iteration": iteration}

    def review_node(state: TeamState) -> TeamState:
        tid, iteration, run = state["task_id"], state["iteration"], state["run_id"]
        _check_cancel(run)
        db.set_status(tid, "reviewing")
        db.add_event(tid, "reviewer", f"Iteration {iteration}: checking syntax, running tests, reviewing code...")
        review = reviewer.run(state["task"], state["plan"], state["files"])
        _check_cancel(run)
        checks = review["checks"]
        full_feedback = review["feedback"] + "\n\n--- Automatic checks ---\n" + checks["report"]
        db.save_review(tid, iteration, full_feedback, review["passed"], checks["passed"], checks["total"])
        verdict = "ACCEPTED" if review["passed"] else "CHANGES NEEDED"
        db.save_iteration(tid, iteration, f"{verdict}: {review['feedback'][:300]}")
        db.add_event(tid, "reviewer", f"Iteration {iteration}: {verdict}. {review['feedback']}")
        return {"passed": review["passed"], "feedback": review["feedback"]}

    def finalize_node(state: TeamState) -> TeamState:
        tid = state["task_id"]
        _check_cancel(state["run_id"])
        rounds = state["iteration"] - state["start_iteration"]
        if state.get("passed"):
            db.set_status(tid, "completed")
            db.add_event(tid, "system", f"Code accepted after {rounds} round(s).")
        else:
            db.set_status(tid, "max_iterations")
            db.add_event(tid, "system", f"Stopped after {rounds} round(s) without approval.")
        return {}

    def first_step(state: TeamState) -> str:
        return "coder" if state.get("plan") else "planner"

    def is_accepted(state: TeamState) -> str:
        if state.get("passed") or state["iteration"] - state["start_iteration"] >= state["max_iter"]:
            return "finalize"
        return "coder"

    graph = StateGraph(TeamState)
    graph.add_node("planner", plan_node)
    graph.add_node("coder", code_node)
    graph.add_node("reviewer", review_node)
    graph.add_node("finalize", finalize_node)
    graph.add_conditional_edges(START, first_step, {"planner": "planner", "coder": "coder"})
    graph.add_edge("planner", "coder")
    graph.add_edge("coder", "reviewer")
    graph.add_conditional_edges("reviewer", is_accepted, {"coder": "coder", "finalize": "finalize"})
    graph.add_edge("finalize", END)
    return graph.compile()


def run_team(task_id: int, task: str, max_iter: int, refine_request: str | None = None) -> None:
    """Runs the workflow for one task in a background thread.

    With `refine_request`, continues an existing task from its latest files.
    """
    run_id = uuid.uuid4().hex
    with _lock:
        _active[task_id] = run_id
    state: TeamState = {"task_id": task_id, "run_id": run_id, "task": task, "max_iter": max_iter, "iteration": 0, "start_iteration": 0}
    try:
        llms = {role: get_llm(role) for role in ("planner", "coder", "reviewer")}
        if refine_request:
            done = db.iteration_count(task_id)
            detail = db.get_task(task_id) or {}
            # Every follow-up so far (the newest was saved just before this run started).
            requests = [e["message"] for e in detail.get("events", []) if e["agent"] == "user"]
            last_review = (detail.get("final_review") or {}).get("feedback", "").split("\n\n--- Automatic checks ---")[0]
            # The task text carries the whole conversation, so the Coder and the Reviewer see it
            # in every round, including rounds that only fix a failed review.
            history = "\n".join(f"{i}. {r}" for i, r in enumerate(requests, 1))
            full_task = f"{task}\n\nChanges the user asked for after the first version (newest last; all must stay done):\n{history}"
            feedback = f"User request: {refine_request}"
            if last_review:
                feedback += f"\n\nLast review of the current version: {last_review}"
            state.update(
                task=full_task,
                plan=db.get_plan(task_id) or task,
                files=db.get_files(task_id) or {},
                feedback=feedback,
                iteration=done,
                start_iteration=done,
            )
        else:
            db.add_event(task_id, "system", "Team started. " + "; ".join(f"{r.capitalize()}: {describe(m)}" for r, m in llms.items()) + ".")
        build_graph(llms).invoke(state, {"recursion_limit": 4 * max_iter + 10})
    except Cancelled:
        pass  # the cancel request already marked the task stopped
    except Exception as exc:  # show any failure in the UI instead of leaving the task hanging
        with _lock:
            stopped = run_id in _cancelled
        if not stopped:
            _safe(lambda: (db.set_status(task_id, "failed"), db.add_event(task_id, "system", f"Failed: {exc}")))
    finally:
        with _lock:
            _cancelled.discard(run_id)
            if _active.get(task_id) == run_id:
                del _active[task_id]


def _safe(fn) -> None:
    """The task may have been deleted while running; ignore errors when reporting."""
    try:
        fn()
    except Exception:
        pass
