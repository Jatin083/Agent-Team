import threading

from app import db, graph, research_agents
from app.research_graph import kept_sources, run_research


def _run(user_id, question="How do heat pumps work", max_iter=3):
    tid = db.create_task(user_id, question, "mock", "research")
    run_research(tid, question, max_iter)
    return tid, db.get_task(tid)


def test_mock_run_produces_cited_report(user_id):
    tid, data = _run(user_id)
    assert data["task"]["status"] == "completed"
    report = data["final_report"]
    assert report and report["markdown"].startswith("# ")
    cited = set(research_agents.citations_in(report["markdown"]))
    refs = {s["ref"] for s in report["sources"]}
    assert len(cited) >= 3 and cited <= refs  # only real source numbers are cited
    assert all(s["url"].startswith("https://") for s in report["sources"])


def test_critic_loops_back_to_search_once(user_id):
    _, data = _run(user_id)
    its = data["iterations"]
    assert [i["critique"]["verdict"] for i in its] == ["search", "accept"]
    assert {s["round_no"] for s in data["sources"]} == {1, 2}
    agents = [e["agent"] for e in data["events"]]
    assert agents.count("search") >= 4 and "summarizer" in agents and "critic" in agents


def test_summarizer_drops_weak_and_duplicate_sources(user_id):
    _, data = _run(user_id)
    dropped = [s for s in data["sources"] if s["kept"] is False]
    assert dropped and all(s["reason"] for s in dropped)
    urls = [s["url"] for s in data["sources"]]
    assert len(urls) == len(set(urls))  # no URL stored twice


def test_max_iter_stops_the_loop(user_id):
    _, data = _run(user_id, max_iter=1)
    assert data["task"]["status"] == "max_iterations"
    assert len(data["iterations"]) == 1 and data["final_report"]


def test_refine_rewrites_from_saved_sources(user_id):
    tid, first = _run(user_id)
    n_sources = len(first["sources"])
    db.add_event(tid, "user", "Add a short section for beginners")
    run_research(tid, first["task"]["user_input"], 2, "Add a short section for beginners")
    data = db.get_task(tid)
    assert data["task"]["status"] == "completed"
    assert len(data["sources"]) == n_sources  # no new search
    assert len(data["iterations"]) == len(first["iterations"]) + 1
    assert "Note on your request" in data["final_report"]["markdown"]


def test_stop_cancels_the_run(user_id, monkeypatch):
    tid = db.create_task(user_id, "Solar panel recycling", "mock", "research")
    entered, release = threading.Event(), threading.Event()
    real = research_agents.Summarizer.run

    def slow(self, *a, **k):
        entered.set()
        release.wait(5)
        return real(self, *a, **k)

    monkeypatch.setattr(research_agents.Summarizer, "run", slow)
    t = threading.Thread(target=run_research, args=(tid, "Solar panel recycling", 3))
    t.start()
    assert entered.wait(5)
    graph.request_cancel(tid)
    db.set_status(tid, "cancelled")
    release.set()
    t.join(10)
    data = db.get_task(tid)
    assert data["task"]["status"] == "cancelled"
    assert not data["iterations"]  # nothing written after Stop


def test_writer_removes_bad_citations_and_model_sources_list():
    class Fake:
        def complete(self, *a, **k):
            return "# T\n\nClaim [1]. Bad [9]. Mixed [1, 7].\n\n## Sources\n1. fake"

    srcs = [{"ref": 1, "n": 1, "title": "A", "url": "https://a.org", "summary": "s", "key_points": []}]
    out = research_agents.Writer(Fake()).run("q", srcs)
    assert "[9]" not in out and "[1, 7]" not in out and "## Sources" not in out
    assert "Claim [1]." in out and "Mixed [1]." in out


def test_kept_sources_numbering():
    srcs = [{"n": 1, "url": "u1", "title": "a"}, {"n": 2, "url": "u2", "title": "b"}, {"n": 3, "url": "u3", "title": "c"}]
    notes = {1: {"keep": True, "summary": "x"}, 2: {"keep": False}, 3: {"keep": True, "summary": "y"}}
    assert [(s["n"], s["ref"]) for s in kept_sources(srcs, notes)] == [(1, 1), (3, 2)]


def test_unsafe_urls_are_refused():
    from app.search import is_safe_url

    assert not is_safe_url("http://127.0.0.1/admin")
    assert not is_safe_url("http://localhost:8001/api")
    assert not is_safe_url("file:///etc/passwd")
    assert not is_safe_url("http://169.254.169.254/latest/meta-data")


def test_code_mode_still_works(user_id):
    tid = db.create_task(user_id, "Build a todo app", "mock", "code")
    graph.run_team(tid, "Build a todo app", 3)
    data = db.get_task(tid)
    assert data["task"]["status"] in ("completed", "max_iterations")
    assert data["final_files"]
