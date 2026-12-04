"""The research crew: Search, Summarize, Report Writer and Critic."""

import json
import re
from urllib.parse import urlparse, urlunparse

from app import config, search
from app.agents import extract_json

SEARCH_SYSTEM = """You are the Search agent in a research team (Search, Summarize, Report Writer, Critic).
Turn the user's research question into 3 to 5 focused web search queries that together cover it:
definitions/background, how it works, evidence and numbers, different viewpoints, recent developments.
If critic feedback names gaps, write 2 to 4 NEW queries that target only those gaps.
Reply with JSON only: {"sub_questions": ["query 1", "query 2", ...]}"""

SUMMARIZER_SYSTEM = """You are the Summarize agent in a research team (Search, Summarize, Report Writer, Critic).
You get numbered web sources for a research question. For EACH source decide if it is useful:
drop it (keep=false) if it is off-topic, thin (navigation, ads, cookie text), a near-duplicate of another
source, or not credible. For kept sources write a faithful 2-4 sentence summary of what it says about the
question, plus up to 4 short key facts (numbers, dates, names) taken from the text. Never invent facts.
Reply with JSON only:
{"notes": [{"id": <source number>, "keep": true|false, "reason": "<why dropped, if dropped>",
            "summary": "<summary>", "key_points": ["...", "..."]}]}"""

WRITER_SYSTEM = """You are the Report Writer in a research team (Search, Summarize, Report Writer, Critic).
Write a clear, well-structured research report in Markdown that answers the question using ONLY the source notes.
Structure:
# <Title>
A 2-3 sentence summary paragraph (no heading).
## sections (3 to 6) with short paragraphs or bullet lists, ordered logically
## Key takeaways (3-5 bullets)
Rules:
- Cite sources inline with their number in square brackets right after the claim, e.g. "... grew 40% [2]."
  Use several sources; every paragraph and bullet with a factual claim needs at least one citation.
- Only use the given source numbers. Do not invent sources, numbers or quotes.
- Where sources disagree or evidence is thin, say so.
- Do NOT write a sources/references list; it is added automatically.
- If critic feedback is given, fix every point it raises.
Reply with the Markdown report only."""

CRITIC_SYSTEM = """You are the Critic in a research team (Search, Summarize, Report Writer, Critic).
Judge the report against the question: does it cover every important part of the question, are claims backed by
inline citations [n] to the listed sources, is it accurate to the source notes, and is it well structured?
You also get automatic citation checks.
Decide what should happen next:
- "accept": the report is good enough (do not reject over small style points).
- "search": important parts of the question are not covered by the sources at all; name the missing topics.
- "summarize": the sources cover it but the notes miss detail or claims lack citations; say what to extract.
Reply with JSON only:
{"verdict": "accept"|"search"|"summarize", "coverage": 1-5, "citations": 1-5, "feedback": "<what is missing or wrong and how to fix it>"}"""


def _norm_url(url: str) -> str:
    u = urlparse(url.strip())
    host = (u.hostname or "").removeprefix("www.")
    path = u.path.rstrip("/")
    return urlunparse(("https", host, path, "", u.query, ""))


def _short(text: str, n: int) -> str:
    return text if len(text) <= n else text[: n - 1].rsplit(" ", 1)[0] + "…"


class Searcher:
    def __init__(self, llm):
        self.llm = llm

    def plan(self, question: str, feedback: str = "", done: list[str] | None = None) -> list[str]:
        prompt = f"Research question: {question}\n"
        if done:
            prompt += "\nQueries already searched:\n" + "\n".join(f"- {q}" for q in done) + "\n"
        if feedback:
            prompt += f"\nCritic feedback (gaps to fill):\n{feedback}\n"
        reply = self.llm.complete(SEARCH_SYSTEM, prompt, role="search",
                                  context={"task": question, "feedback": feedback, "done": done or []})
        try:
            subs = [str(q).strip() for q in extract_json(reply).get("sub_questions", []) if str(q).strip()]
        except (json.JSONDecodeError, AttributeError):
            subs = [ln.strip("-*• 0123456789.").strip() for ln in reply.splitlines() if len(ln.strip()) > 8]
        subs = [q for q in dict.fromkeys(subs) if q not in (done or [])][:5]
        return subs or [question]

    def gather(self, queries: list[str], known: list[dict], on_progress=None, check_cancel=None) -> list[dict]:
        """Runs each query, drops URLs already known, and fetches page text. Returns new sources."""
        seen = {_norm_url(s["url"]) for s in known}
        room = max(0, config.MAX_SOURCES - len(known))
        found: list[dict] = []
        for q in queries:
            if check_cancel:
                check_cancel()
            if len(found) >= room:
                break
            try:
                results = search.search(q, config.RESULTS_PER_QUERY)
            except search.SearchError as exc:
                if on_progress:
                    on_progress(f"Search failed for \"{_short(q, 60)}\": {_short(str(exc), 120)}")
                continue
            added = 0
            for r in results:
                key = _norm_url(r["url"])
                if not r["url"] or key in seen or len(found) >= room:
                    continue
                seen.add(key)
                found.append({**r, "query": q})
                added += 1
            if on_progress:
                on_progress(f"\"{_short(q, 70)}\": {added} new result(s).")
        for s in found:
            if check_cancel:
                check_cancel()
            if not s.get("content"):
                s["content"] = search.fetch_text(s["url"]) if search.provider_name() != "mock" else s["snippet"]
            if not s["content"]:
                s["content"] = s.get("snippet", "")
        return found


class Summarizer:
    BATCH = 4

    def __init__(self, llm):
        self.llm = llm

    def run(self, question: str, sources: list[dict], feedback: str = "", check_cancel=None) -> dict[int, dict]:
        """Notes per source number: {"keep", "reason", "summary", "key_points"}."""
        notes: dict[int, dict] = {}
        # Cheap checks first: no text, or text identical to an earlier source.
        seen_text: set[str] = set()
        todo = []
        for s in sources:
            sig = re.sub(r"\W+", "", s["content"].lower())[:400]
            if len(s["content"].strip()) < 60:
                notes[s["n"]] = {"keep": False, "reason": "No readable text.", "summary": "", "key_points": []}
            elif sig in seen_text:
                notes[s["n"]] = {"keep": False, "reason": "Duplicate of an earlier source.", "summary": "", "key_points": []}
            else:
                seen_text.add(sig)
                todo.append(s)
        for i in range(0, len(todo), self.BATCH):
            if check_cancel:
                check_cancel()
            batch = todo[i : i + self.BATCH]
            body = "\n\n".join(
                f"[{s['n']}] {s['title']}\nURL: {s['url']}\n{_short(s['content'], config.SOURCE_CHARS)}" for s in batch
            )
            prompt = f"Research question: {question}\n\nSources:\n{body}\n"
            if feedback:
                prompt += f"\nCritic feedback to address:\n{feedback}\n"
            reply = self.llm.complete(SUMMARIZER_SYSTEM, prompt, role="summarizer",
                                      context={"task": question, "sources": batch, "feedback": feedback})
            try:
                items = extract_json(reply).get("notes", [])
            except (json.JSONDecodeError, AttributeError):
                items = []
            by_id = {}
            for it in items:
                try:
                    by_id[int(it.get("id"))] = it
                except (TypeError, ValueError):
                    continue
            for s in batch:
                it = by_id.get(s["n"])
                if it is None:  # model skipped it: keep the snippet so the source is not lost
                    notes[s["n"]] = {"keep": True, "reason": "", "summary": _short(s.get("snippet") or s["content"], 400), "key_points": []}
                    continue
                keep = bool(it.get("keep", True)) and bool(str(it.get("summary", "")).strip())
                notes[s["n"]] = {
                    "keep": keep,
                    "reason": str(it.get("reason", "")).strip() if not keep else "",
                    "summary": str(it.get("summary", "")).strip(),
                    "key_points": [str(p) for p in it.get("key_points", [])][:4],
                }
        return notes


_CITE = re.compile(r"\[(\d+(?:\s*[,–-]\s*\d+)*)\]")


def citations_in(markdown: str) -> list[int]:
    nums = []
    for m in _CITE.finditer(markdown):
        for part in re.split(r"\s*,\s*", m.group(1)):
            if re.search(r"[–-]", part):
                a, b = (int(x) for x in re.split(r"\s*[–-]\s*", part))
                nums.extend(range(a, b + 1) if 0 < b - a < 20 else [a, b])
            else:
                nums.append(int(part))
    return nums


class Writer:
    def __init__(self, llm):
        self.llm = llm

    def run(self, question: str, sources: list[dict], feedback: str = "") -> str:
        """`sources` are the kept ones, already numbered 1..k in report order."""
        notes = "\n\n".join(
            f"[{s['ref']}] {s['title']} ({urlparse(s['url']).hostname})\n{s['summary']}"
            + ("".join(f"\n- {p}" for p in s.get("key_points", [])))
            for s in sources
        )
        prompt = f"Research question: {question}\n\nSource notes:\n{notes}\n"
        if feedback:
            prompt += f"\nFeedback to fix:\n{feedback}\n"
        reply = self.llm.complete(WRITER_SYSTEM, prompt, role="writer",
                                  context={"task": question, "sources": sources, "feedback": feedback})
        report = re.sub(r"^```(?:markdown|md)?\s*|\s*```$", "", reply.strip())
        # Drop citations to numbers that do not exist, and any sources list the model wrote anyway.
        valid = {s["ref"] for s in sources}
        report = re.split(r"\n#{1,3}\s*(?:Sources|References|Bibliography)\s*\n", report, flags=re.IGNORECASE)[0].rstrip()

        def fix(m: re.Match) -> str:
            keep = [str(n) for n in dict.fromkeys(citations_in(m.group(0))) if n in valid]
            return f"[{', '.join(keep)}]" if keep else ""

        report = _CITE.sub(fix, report)
        return report


def sources_markdown(sources: list[dict]) -> str:
    lines = [f"{s['ref']}. [{s['title'] or s['url']}]({s['url']})" for s in sources]
    return "## Sources\n\n" + "\n".join(lines)


def citation_checks(report: str, sources: list[dict]) -> dict:
    cited = citations_in(report)
    distinct = sorted(set(cited))
    paragraphs = [p for p in re.split(r"\n\s*\n", report) if p.strip() and not p.lstrip().startswith("#")]
    uncited = [p for p in paragraphs if not _CITE.search(p) and len(p) > 120]
    sections = len(re.findall(r"^##\s", report, re.MULTILINE))
    lines = [
        f"Inline citations: {len(cited)}",
        f"Sources cited: {len(distinct)} of {len(sources)}",
        f"Sections (##): {sections}",
        f"Long paragraphs without a citation: {len(uncited)}",
    ]
    ok = len(distinct) >= min(3, len(sources)) and sections >= 2 and len(uncited) <= 1
    return {"ok": ok, "cited": len(distinct), "total": len(sources), "citations": len(cited),
            "sections": sections, "report": "\n".join(lines)}


class Critic:
    def __init__(self, llm):
        self.llm = llm

    def run(self, question: str, report: str, sources: list[dict], round_no: int) -> dict:
        checks = citation_checks(report, sources)
        listing = "\n".join(f"[{s['ref']}] {s['title']}: {_short(s['summary'], 220)}" for s in sources)
        prompt = (f"Research question: {question}\n\nSources:\n{listing}\n\nReport:\n{report}\n\n"
                  f"Automatic checks:\n{checks['report']}")
        reply = self.llm.complete(CRITIC_SYSTEM, prompt, role="critic",
                                  context={"task": question, "checks": checks, "round": round_no, "sources": sources})
        try:
            data = extract_json(reply)
            verdict = str(data.get("verdict", "")).strip().lower()
            feedback = str(data.get("feedback", "")).strip()
            coverage = int(data.get("coverage", 0) or 0)
            cite_score = int(data.get("citations", 0) or 0)
        except (json.JSONDecodeError, AttributeError, ValueError, TypeError):
            verdict, feedback, coverage, cite_score = "summarize", reply.strip()[:800], 0, 0
        if verdict not in ("accept", "search", "summarize"):
            verdict = "accept" if verdict in ("pass", "passed", "approve") else "summarize"
        if verdict == "accept" and not checks["ok"]:
            verdict = "summarize"  # weak citations always block acceptance
            feedback = (feedback + " Citation checks failed: cite more sources inline and add a citation to every factual paragraph.").strip()
        return {"passed": verdict == "accept", "verdict": verdict, "feedback": feedback or "No feedback given.",
                "coverage": coverage, "citation_score": cite_score, "checks": checks}
