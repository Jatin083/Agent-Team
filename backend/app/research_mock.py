"""Offline answers for the research crew (mock provider).

Round 1 is deliberately thin: the Critic sends the team back to Search for the missing angles,
so the loop is visible; round 2 is accepted.
"""

import json
import re


def _topic(task: str) -> str:
    first = task.strip().split("\n")[0]
    return re.sub(r"\s+", " ", first).rstrip("?.! ")[:90] or "the topic"


def search(context: dict) -> str:
    t = _topic(context.get("task", ""))
    if context.get("feedback"):
        subs = [f"{t} recent developments and evidence", f"{t} criticism and limitations"]
    else:
        subs = [f"what is {t}", f"how does {t} work", f"{t} benefits and trade-offs"]
    return json.dumps({"sub_questions": subs})


def summarize(context: dict) -> str:
    notes = []
    for s in context.get("sources", []):
        if s["title"].startswith("Beginner guide"):
            notes.append({"id": s["n"], "keep": False, "reason": "Too basic; repeats the overview.", "summary": "", "key_points": []})
            continue
        sentences = [x.strip() for x in re.split(r"(?<=[.;])\s+", s["content"]) if x.strip()]
        notes.append({
            "id": s["n"], "keep": True, "reason": "",
            "summary": " ".join(sentences[:3]),
            "key_points": [x.rstrip(".") for x in sentences[1:3]] or [sentences[0].rstrip(".")],
        })
    return json.dumps({"notes": notes})


def write(context: dict) -> str:
    t = _topic(context.get("task", ""))
    sources = context.get("sources", [])
    refs = [s["ref"] for s in sources] or [1]
    by_title = {s["title"].split(" |")[0]: s["ref"] for s in sources}

    def cite(*names: str) -> str:
        nums = [by_title[n] for n in names if n in by_title]
        return f" [{', '.join(map(str, nums or refs[:2]))}]"

    parts = [
        f"# {t[:1].upper() + t[1:]}: a research brief",
        f"This brief explains what {t} is, how it works, where it helps and where it falls short, "
        f"based on {len(sources)} sources gathered by the Search agent{cite('Overview', 'How it works')}.",
        "## Background",
        f"{t[:1].upper() + t[1:]} is a broad field with a clear core idea and several open questions{cite('Overview')}. "
        f"Introductory material stresses definitions and history{cite('Overview', 'Beginner guide')}.",
        "## How it works",
        f"The main parts work together step by step, and common beginner mistakes are well documented{cite('How it works')}.",
        "## Benefits and trade-offs",
        f"- Faster work and lower cost at scale{cite('Benefits and trade-offs')}.",
        f"- Setup effort and the need for good data{cite('Benefits and trade-offs')}.",
        f"- Real deployments show mixed but measurable results after a year{cite('Case studies')}.",
    ]
    if any(n in by_title for n in ("Recent developments", "Criticism", "Future outlook")):
        parts += [
            "## Recent developments and debate",
            f"New tools and two large studies appeared in the last year, alongside a policy debate on standards{cite('Recent developments')}. "
            f"Critics argue early claims were overstated and call for better evaluation{cite('Criticism')}.",
            "## Outlook",
            f"Adoption is expected to grow over five years, with new skills and risks to watch{cite('Future outlook', 'Recent developments')}.",
        ]
    parts += [
        "## Key takeaways",
        f"- The core idea is well established{cite('Overview')}.",
        f"- Benefits are real but depend on setup and data quality{cite('Benefits and trade-offs')}.",
        "- Evidence quality varies; treat bold claims with care" + cite("Criticism", "Case studies") + ".",
    ]
    fb = context.get("feedback") or ""
    if fb.startswith("User request:"):
        parts += ["## Note on your request",
                  f"You asked: {fb.removeprefix('User request:').split(chr(10))[0].strip()}. "
                  f"Mock mode cannot rewrite the report for free-text requests; use a real model for that{cite('Overview')}."]
    return "\n\n".join(parts)


def critique(context: dict) -> str:
    checks = context.get("checks", {})
    titles = " ".join(s["title"] for s in context.get("sources", []))
    if "Recent developments" not in titles and "Criticism" not in titles and context.get("round", 1) == 1:
        return json.dumps({
            "verdict": "search", "coverage": 3, "citations": 4,
            "feedback": "The report covers the basics but misses recent developments and criticism of the evidence. "
                        "Search for recent studies and critical viewpoints, then add a section on them.",
        })
    if not checks.get("ok", True):
        return json.dumps({"verdict": "summarize", "coverage": 4, "citations": 2,
                           "feedback": "Several paragraphs have no citation. Extract more specific facts per source."})
    return json.dumps({"verdict": "accept", "coverage": 5, "citations": 5,
                       "feedback": "The report covers the question from several angles, cites its sources inline and is well structured. Accepted."})
