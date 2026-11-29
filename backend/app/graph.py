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
from typing import TypedDict

from langgraph.graph import END, START, StateGraph

from app import db
from app.agents import Coder, Planner, Reviewer
from app.llm import get_llm

# Task ids whose run should stop at the next step.
_cancelled: set[int] = set()
_lock = threading.Lock()


def request_cancel(task_id: int) -> None:
    with _lock:
        _cancelled.add(task_id)


class Cancelled(Exception):
    pass


def _check_cancel(task_id: int) -> None:
    with _lock:
        if task_id in _cancelled:
            _cancelled.discard(task_id)
            raise Cancelled()


class TeamState(TypedDict, total=False):
    task_id: int
    task: str
    max_iter: int
    start_iteration: int
    plan: str
    files: dict
    feedback: str
    iteration: int
    passed: bool


def build_graph(llm):
    planner, coder, reviewer = Planner(llm), Coder(llm), Reviewer(llm)

    def plan_node(state: TeamState) -> TeamState:
        tid = state["task_id"]
        _check_cancel(tid)
        db.set_status(tid, "planning")
        db.add_event(tid, "planner", "Breaking the task into steps...")
        plan = planner.run(state["task"])
        db.save_plan(tid, plan)
        db.add_event(tid, "planner", "Plan ready.")
        return {"plan": plan}

    def code_node(state: TeamState) -> TeamState:
        tid = state["task_id"]
        _check_cancel(tid)
        iteration = state["iteration"] + 1
        db.set_status(tid, "coding")
        db.add_event(tid, "coder", f"Iteration {iteration}: writing code...")
        files, summary = coder.run(state["task"], state["plan"], state.get("feedback", ""), state.get("files"))
        db.save_code(tid, iteration, files)
        db.add_event(tid, "coder", f"Iteration {iteration}: generated {len(files)} file(s). {summary}".strip())
        return {"files": files, "iteration": iteration}

    def review_node(state: TeamState) -> TeamState:
        tid, iteration = state["task_id"], state["iteration"]
        _check_cancel(tid)
        db.set_status(tid, "reviewing")
        db.add_event(tid, "reviewer", f"Iteration {iteration}: checking syntax, running tests, reviewing code...")
        review = reviewer.run(state["task"], state["plan"], state["files"])
        checks = review["checks"]
        full_feedback = review["feedback"] + "\n\n--- Automatic checks ---\n" + checks["report"]
        db.save_review(tid, iteration, full_feedback, review["passed"], checks["passed"], checks["total"])
        verdict = "ACCEPTED" if review["passed"] else "CHANGES NEEDED"
        db.save_iteration(tid, iteration, f"{verdict}: {review['feedback'][:300]}")
        db.add_event(tid, "reviewer", f"Iteration {iteration}: {verdict}. {review['feedback']}")
        return {"passed": review["passed"], "feedback": review["feedback"]}

    def finalize_node(state: TeamState) -> TeamState:
        tid = state["task_id"]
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
    state: TeamState = {"task_id": task_id, "task": task, "max_iter": max_iter, "iteration": 0, "start_iteration": 0}
    try:
        llm = get_llm()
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
            db.add_event(task_id, "system", f"Team started with provider '{llm.name}' ({llm.model}).")
        build_graph(llm).invoke(state, {"recursion_limit": 4 * max_iter + 10})
    except Cancelled:
        _safe(lambda: (db.set_status(task_id, "cancelled"), db.add_event(task_id, "system", "Stopped by the user.")))
    except Exception as exc:  # show any failure in the UI instead of leaving the task hanging
        _safe(lambda: (db.set_status(task_id, "failed"), db.add_event(task_id, "system", f"Failed: {exc}")))
    finally:
        with _lock:
            _cancelled.discard(task_id)


def _safe(fn) -> None:
    """The task may have been deleted while running; ignore errors when reporting."""
    try:
        fn()
    except Exception:
        pass
