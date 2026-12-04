"""LangGraph workflow for the research crew.

    Query -> Search -> Summarize -> Write -> Critic -> accepted? Done
                ^          ^                   |
                |          +---- "summarize" ---+   (claims lack detail or citations)
                +--------------- "search" -----+    (parts of the question not covered)

At most MAX_ITER Write -> Critic rounds. A follow-up request ("refine") skips Search and Summarize
and rewrites the report from the saved sources with the user's request as feedback.
"""

import uuid
from typing import TypedDict

from langgraph.graph import END, START, StateGraph

from app import config, db, search
from app.graph import Cancelled, _active, _cancelled, _check_cancel, _lock, _safe
from app.llm import describe, get_llm
from app.research_agents import Critic, Searcher, Summarizer, Writer

ROLES = ("search", "summarizer", "writer", "critic")


class ResearchState(TypedDict, total=False):
    task_id: int
    run_id: str
    task: str
    max_iter: int
    start_iteration: int
    iteration: int
    search_round: int
    queries: list
    sources: list  # every source found: {"n", "title", "url", "snippet", "content", "query"}
    notes: dict  # source number -> {"keep", "reason", "summary", "key_points"}
    report: str
    feedback: str
    verdict: str
    passed: bool


def kept_sources(sources: list[dict], notes: dict) -> list[dict]:
    """Kept sources in the order they were found, numbered 1..k as the report cites them."""
    out = []
    for s in sources:
        note = notes.get(s["n"]) or notes.get(str(s["n"]))
        if note and note.get("keep"):
            out.append({**s, "ref": len(out) + 1, "summary": note.get("summary", ""), "key_points": note.get("key_points", [])})
    return out


def build_research_graph(llms: dict):
    searcher, summarizer = Searcher(llms["search"]), Summarizer(llms["summarizer"])
    writer, critic = Writer(llms["writer"]), Critic(llms["critic"])

    def search_node(state: ResearchState) -> ResearchState:
        tid, run = state["task_id"], state["run_id"]
        check = lambda: _check_cancel(run)  # noqa: E731
        check()
        rnd = state.get("search_round", 0) + 1
        db.set_status(tid, "searching")
        gap = state.get("feedback", "") if state.get("verdict") == "search" else ""
        db.add_event(tid, "search", "Filling the gaps the Critic found..." if gap else "Turning the question into search queries...")
        queries = searcher.plan(state["task"], gap, state.get("queries", []))
        check()
        db.save_plan(tid, "\n".join(f"- {q}" for q in queries))
        db.add_event(tid, "search", "Searching: " + " | ".join(queries))
        known = state.get("sources", [])
        found = searcher.gather(queries, known, on_progress=lambda m: db.add_event(tid, "search", m), check_cancel=check)
        check()
        start = max((s["n"] for s in known), default=0)
        for i, s in enumerate(found, 1):
            s["n"] = start + i
        db.add_sources(tid, rnd, found)
        if not known and not found:
            raise RuntimeError("The search returned no sources. Try a broader question or check the search provider.")
        db.add_event(tid, "search", f"Round {rnd}: {len(found)} new source(s), {len(known) + len(found)} in total.")
        return {"queries": state.get("queries", []) + queries, "sources": known + found, "search_round": rnd}

    def summarize_node(state: ResearchState) -> ResearchState:
        tid, run = state["task_id"], state["run_id"]
        _check_cancel(run)
        db.set_status(tid, "summarizing")
        notes = dict(state.get("notes", {}))
        redo = state.get("verdict") == "summarize"
        todo = state["sources"] if redo else [s for s in state["sources"] if s["n"] not in notes]
        feedback = state.get("feedback", "") if redo else ""
        db.add_event(tid, "summarizer", f"Reading and summarizing {len(todo)} source(s)...")
        new = summarizer.run(state["task"], todo, feedback, check_cancel=lambda: _check_cancel(run))
        _check_cancel(run)
        notes.update(new)
        kept = [n for n, v in new.items() if v["keep"]]
        if not any(v["keep"] for v in notes.values()):  # never leave the writer with nothing: fall back to snippets
            for s in state["sources"]:
                if s.get("snippet"):
                    notes[s["n"]] = {"keep": True, "reason": "", "summary": s["snippet"], "key_points": []}
            new = {n: notes[n] for n in new}
        db.save_notes(tid, new)
        dropped = [f"[{n}] {v['reason'] or 'weak'}" for n, v in new.items() if not v["keep"]]
        msg = f"Kept {len(kept)} of {len(new)} source(s)."
        if dropped:
            msg += " Dropped: " + "; ".join(dropped[:6])
        db.add_event(tid, "summarizer", msg)
        return {"notes": notes}

    def write_node(state: ResearchState) -> ResearchState:
        tid, run = state["task_id"], state["run_id"]
        _check_cancel(run)
        iteration = state["iteration"] + 1
        db.set_status(tid, "writing")
        kept = kept_sources(state["sources"], state["notes"])
        db.add_event(tid, "writer", f"Draft {iteration}: writing the report from {len(kept)} source(s)...")
        report = writer.run(state["task"], kept, state.get("feedback", ""))
        _check_cancel(run)
        db.save_report(tid, iteration, report, kept)
        db.add_event(tid, "writer", f"Draft {iteration} ready ({len(report.split())} words).")
        return {"iteration": iteration, "report": report}

    def critic_node(state: ResearchState) -> ResearchState:
        tid, run, iteration = state["task_id"], state["run_id"], state["iteration"]
        _check_cancel(run)
        db.set_status(tid, "critiquing")
        db.add_event(tid, "critic", f"Draft {iteration}: checking coverage and citations...")
        kept = kept_sources(state["sources"], state["notes"])
        c = critic.run(state["task"], state["report"], kept, iteration - state["start_iteration"])
        _check_cancel(run)
        if c["verdict"] == "search" and len(state["sources"]) >= config.MAX_SOURCES:
            c["verdict"] = "summarize"  # no room for more sources: get more out of the ones we have
        db.save_critique(tid, iteration, c)
        label = {"accept": "ACCEPTED", "search": "MORE SOURCES NEEDED", "summarize": "MORE DETAIL NEEDED"}[c["verdict"]]
        db.save_iteration(tid, iteration, f"{label}: {c['feedback'][:300]}")
        db.add_event(tid, "critic", f"Draft {iteration}: {label}. {c['feedback']} ({c['checks']['cited']} of {c['checks']['total']} sources cited)")
        return {"passed": c["passed"], "verdict": c["verdict"], "feedback": c["feedback"]}

    def finalize_node(state: ResearchState) -> ResearchState:
        tid = state["task_id"]
        _check_cancel(state["run_id"])
        rounds = state["iteration"] - state["start_iteration"]
        if state.get("passed"):
            db.set_status(tid, "completed")
            db.add_event(tid, "system", f"Report accepted after {rounds} draft(s).")
        else:
            db.set_status(tid, "max_iterations")
            db.add_event(tid, "system", f"Stopped after {rounds} draft(s) without the Critic's approval. The last draft is kept.")
        return {}

    def first_step(state: ResearchState) -> str:
        return "writer" if state.get("notes") else "search"

    def after_critic(state: ResearchState) -> str:
        if state.get("passed") or state["iteration"] - state["start_iteration"] >= state["max_iter"]:
            return "finalize"
        return "search" if state.get("verdict") == "search" else "summarizer"

    g = StateGraph(ResearchState)
    g.add_node("search", search_node)
    g.add_node("summarizer", summarize_node)
    g.add_node("writer", write_node)
    g.add_node("critic", critic_node)
    g.add_node("finalize", finalize_node)
    g.add_conditional_edges(START, first_step, {"search": "search", "writer": "writer"})
    g.add_edge("search", "summarizer")
    g.add_edge("summarizer", "writer")
    g.add_edge("writer", "critic")
    g.add_conditional_edges("critic", after_critic, {"search": "search", "summarizer": "summarizer", "finalize": "finalize"})
    g.add_edge("finalize", END)
    return g.compile()


def run_research(task_id: int, task: str, max_iter: int, refine_request: str | None = None) -> None:
    """Runs the research workflow for one task (in a background thread)."""
    run_id = uuid.uuid4().hex
    with _lock:
        _active[task_id] = run_id
    state: ResearchState = {"task_id": task_id, "run_id": run_id, "task": task, "max_iter": max_iter,
                            "iteration": 0, "start_iteration": 0}
    try:
        llms = {role: get_llm(role) for role in ROLES}
        if refine_request:
            done = db.report_count(task_id)
            rows = db.get_sources(task_id)
            sources = [{k: r[k] for k in ("n", "title", "url", "snippet", "content", "query")} for r in rows]
            notes = {r["n"]: {"keep": bool(r["kept"]), "reason": r["reason"] or "", "summary": r["summary"] or "",
                              "key_points": r["key_points"]} for r in rows if r["kept"] is not None}
            detail = db.get_task(task_id) or {}
            requests = [e["message"] for e in detail.get("events", []) if e["agent"] == "user"]
            history = "\n".join(f"{i}. {r}" for i, r in enumerate(requests, 1))
            last = (detail.get("final_report") or {}).get("markdown", "")
            state.update(
                task=f"{task}\n\nChanges the user asked for after the first report (newest last; keep them all):\n{history}",
                sources=sources, notes=notes, iteration=done, start_iteration=done, verdict="",
                feedback=f"User request: {refine_request}\n\nCurrent report to revise:\n{last[:6000]}",
            )
        else:
            db.add_event(task_id, "system", "Research crew started. Search: " + search.provider_name() + ". "
                         + "; ".join(f"{r.capitalize()}: {describe(m)}" for r, m in llms.items()) + ".")
        build_research_graph(llms).invoke(state, {"recursion_limit": 6 * max_iter + 12})
    except Cancelled:
        pass
    except Exception as exc:
        with _lock:
            stopped = run_id in _cancelled
        if not stopped:
            _safe(lambda: (db.set_status(task_id, "failed"), db.add_event(task_id, "system", f"Failed: {exc}")))
    finally:
        with _lock:
            _cancelled.discard(run_id)
            if _active.get(task_id) == run_id:
                del _active[task_id]
