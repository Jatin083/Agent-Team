# Baton: how it works (viva guide)

Research crew only. Files: `backend/app/research_graph.py` (the graph), `backend/app/research_agents.py` (the agents), `backend/app/search.py` (web), `backend/app/llm.py` (models), `backend/app/main.py` (API).

---

## 1. The big picture in one paragraph

The user types a question in the Next.js app. The FastAPI backend saves a task in SQLite and starts `run_research()` in a background thread. That function builds a **LangGraph StateGraph** with four agent nodes: **Search, Summarize, Writer, Critic**, plus a **finalize** node. All nodes read and write one shared dictionary, the **state**. The Critic decides what happens next: accept the report, search again, or summarise again. The loop runs at most `max_iter` drafts. Every step writes an event to the database, and the frontend polls the task every 1.5 seconds to show live progress.

```
Question -> Search -> Summarize -> Writer -> Critic --accept--> finalize -> END
               ^          ^                    |
               |          +---- "summarize" ---+   (detail or citations missing)
               +---------------- "search" -----+   (topic not covered at all)
```

---

## 2. Request flow, step by step

1. **`POST /api/tasks`** (`main.py`): checks the JWT, validates the body with Pydantic (`mode` is `research` or `code`, rounds 1 to 5), inserts the task row.
2. **`threading.Thread(target=run_research, ...)`** (`main.py:119-120`): the run happens in the background, so the API answers at once with `202 Accepted`.
3. **`run_research()`** (`research_graph.py`):
   - makes a unique `run_id` and stores it in `_active[task_id]`. Stop uses this id.
   - builds the start state: `task_id`, `run_id`, `task`, `max_iter`, `iteration = 0`.
   - `llms = {role: get_llm(role) for role in ROLES}`: each role gets its **own model chain**.
   - `build_research_graph(llms).invoke(state, {"recursion_limit": 6 * max_iter + 12})`. The recursion limit is a safety cap on the number of node steps.
   - `except Cancelled` means the user pressed Stop. Any other exception sets the status to `failed`. `finally` cleans up `_active`.
4. The frontend polls **`GET /api/tasks/{id}`** and draws events, sources, drafts and critiques.

---

## 3. The shared state (`ResearchState`)

| Key | Meaning |
|---|---|
| `task` | the user's question |
| `queries` | every search query used so far |
| `sources` | every source found: `n`, title, url, snippet, page text |
| `notes` | per source: `keep`, `reason`, `summary`, `key_points` |
| `report` | latest Markdown draft |
| `iteration` | number of drafts written |
| `verdict` / `feedback` / `passed` | the Critic's last decision |

**Key idea:** agents never call each other. They only read the state and return the keys they changed. LangGraph merges the returned keys into the state and moves to the next node. That is how they "pass the baton".

---

## 4. Each agent, line by line

### 4.1 Search agent (`search_node` + `Searcher`)

```python
rnd = state.get("search_round", 0) + 1          # which search round this is
gap = state.get("feedback","") if state.get("verdict") == "search" else ""
queries = searcher.plan(state["task"], gap, state.get("queries", []))
```
- **`plan()`** asks the LLM for 3 to 5 queries as JSON: `{"sub_questions": [...]}`. This is **planning / task decomposition**.
- In round 2 it also sends the Critic's feedback, which names the gaps, plus the queries already used, so it writes **new** queries only.
- If the JSON is broken, it falls back to reading the reply line by line. If everything fails, it uses the question itself as the query.
- `dict.fromkeys(subs)` removes duplicate queries while keeping their order. `[:5]` caps them at 5.

```python
found = searcher.gather(queries, known, ...)
```
- **`gather()`** runs each query through `search.search()` (DuckDuckGo by default, Tavily if a key is set). That is **tool use**.
- `_norm_url()` normalises URLs (https, no `www`, no trailing `/`), so the same page is never added twice.
- `room = MAX_SOURCES - len(known)` caps the total at **14 sources** per task.
- Then it calls `fetch_text(url)` to download each page's readable text.
- New sources get numbers after the old ones (`s["n"] = start + i`), are saved to the DB, and are added to `state["sources"]`.
- If there are no sources at all, it raises an error, so the run fails cleanly.

### 4.2 Summarize agent (`summarize_node` + `Summarizer`)

```python
redo = state.get("verdict") == "summarize"
todo = state["sources"] if redo else [s for s in state["sources"] if s["n"] not in notes]
```
- Normally it summarises only the **new** sources. If the Critic said `summarize`, it redoes **all** sources with the feedback.
- **Cheap checks first, without the LLM:** text under 60 characters is dropped ("No readable text."). If the first 400 characters match an earlier source, it is dropped as a duplicate.
- The rest go to the LLM in **batches of 4** (`BATCH = 4`). Each source is cut to 3,500 characters (`SOURCE_CHARS`).
- The LLM returns JSON per source: keep or drop, the reason, a 2 to 4 sentence summary, and up to 4 key facts.
- **Safety nets:**
  - If the model skips a source, the snippet is kept so the source is not lost.
  - If **every** source is dropped, the node falls back to the snippets, so the Writer never gets nothing.

### 4.3 Report Writer (`write_node` + `Writer`)

```python
kept = kept_sources(state["sources"], state["notes"])   # only kept, renumbered 1..k
report = writer.run(state["task"], kept, state.get("feedback", ""))
```
- `kept_sources()` renumbers the kept sources **1..k**, so the citations in the report match the source list.
- The prompt holds only the **notes**, not the raw pages. This is grounding: the Writer may use only these facts.
- After the LLM replies, the code cleans the output in three steps:
  1. It removes the Markdown code fences the model may add.
  2. It cuts off any "Sources/References" list the model wrote, because the real list is added automatically.
  3. `_CITE.sub(fix, report)` **removes every citation number that does not exist**. A hallucinated `[9]` when only 7 sources exist simply disappears.
- The draft is saved as `iteration + 1`.

### 4.4 Critic (`critic_node` + `Critic`)

Two kinds of checking: **rules first, LLM second.**

```python
checks = citation_checks(report, sources)
```
- `citation_checks()` is deterministic and uses no LLM. It counts:
  - inline citations
  - distinct sources cited
  - `##` sections
  - long paragraphs (over 120 characters) with no citation
- `ok` means: at least 3 sources cited (or all of them if fewer), at least 2 sections, and at most 1 uncited long paragraph.

Then the LLM judges the report and returns JSON: `verdict` (accept, search or summarize), `coverage` 1 to 5, `citations` 1 to 5, and `feedback`.

**Guards on the LLM's answer:**
- Broken JSON gives `summarize`. The safe choice is to try again.
- An unknown verdict word gives `summarize`; `pass`, `passed` or `approve` give `accept`.
- **If the LLM says accept but the rule checks failed, the verdict becomes `summarize`.** The model can never approve a badly cited report.
- In `critic_node`: if the verdict is `search` but 14 sources already exist, it becomes `summarize`, because there is no room for more sources.

### 4.5 Routing (`after_critic`) and finalize

```python
if passed or iteration - start_iteration >= max_iter: return "finalize"
return "search" if verdict == "search" else "summarizer"
```
- Accepted, or out of rounds: finish.
- Otherwise go back to Search (missing topics) or Summarize (missing detail).
- `finalize_node` sets the status to `completed` (accepted) or `max_iterations` (the last draft is kept).

### 4.6 Start routing (`first_step`)
- A new task starts at **search**.
- A **refine** (follow-up) request already has notes, so it starts at **writer**. It skips search and rewrites the report from the saved notes, with the user's request as feedback.

---

## 5. Supporting pieces

- **FallbackLLM** (`llm.py`): each role has a chain such as Gemini, then Groq, then Cerebras, then OpenRouter. If one model fails (rate limit or downtime), the next one is tried. It raises an error only if all of them fail.
- **MockLLM**: an offline provider with fixed answers, used by the 11 pytest tests, so the tests need no internet and no API key.
- **SSRF guard** (`search.py` `is_safe_url`):
  - only http(s) is allowed;
  - the hostname is resolved and every IP must be **public** (`ip.is_global`), which blocks `localhost`, `192.168.x.x` and cloud metadata IPs;
  - redirects are **not** followed automatically: each hop is checked again, with at most 4 hops;
  - downloads are capped at 2 MB, and only HTML is read.
- **Cancel (Stop button):** `/cancel` adds the `run_id` to `_cancelled`. Every node calls `_check_cancel(run)`, which raises `Cancelled`, and the graph stops at the next check.
- **Auth:** passwords are hashed with scrypt; JWT tokens; every task query checks the owner. Another user's task returns 404, and a missing token returns 401.

---

## 6. How the agents work together (one live example)

Question: *"Are solid-state batteries ready for electric cars?"* (the run shown in the report)

1. **Search** plans sub-questions (what they are, energy density, cost, makers' timelines), runs them and fetches pages. It finds **14 sources**.
2. **Summarize** keeps **12**: 1 duplicate and 1 page with no readable text are dropped, each with a reason.
3. **Writer** writes Draft 1 with `[n]` citations.
4. **Critic** finds only 2 of 5 citation points and sends the work to `summarize` with feedback.
5. **Summarize** redoes the notes with the feedback. **Writer** writes Draft 2. **Critic** scores it: coverage 5, citations 4.
6. Rounds run out (`max_iterations`), so the last, better draft is kept.

---

## 7. Agentic AI concepts you should name

| Concept | In Baton |
|---|---|
| **Agent** | An LLM with a role, a prompt, tools, and a place in the graph |
| **Multi-agent system** | 4 specialised agents instead of one big prompt |
| **Planning** | Search splits the question into sub-queries |
| **Tool use / ReAct** | Web search and page fetch |
| **Reflection / self-critique** | The Critic loop (Self-Refine, Reflexion) |
| **Shared memory / state** | `ResearchState` in LangGraph and the SQLite tables |
| **Orchestration** | The LangGraph `StateGraph` with conditional edges |
| **Grounding / RAG** | The Writer sees only the fetched notes |
| **Guardrails** | JSON parsing fallbacks, citation filtering, rule checks that override the LLM, the SSRF guard, the round cap |
| **Human in the loop** | Stop, and follow-up "refine" requests |

---

## 8. Important viva questions (with short answers)

1. **What is agentic AI?** An AI system that does not just answer once. It plans, uses tools, acts in steps, checks its own output and decides what to do next to reach a goal.
2. **Why multiple agents instead of one prompt?** Each agent has a narrow job and a short prompt, so it does that job better. Errors are easier to find. The Critic gives an independent check, and each role can use a different model.
3. **What is LangGraph? Why not plain LangChain?** LangGraph is a library for stateful, cyclic agent workflows. A plain LangChain chain runs in a straight line. Baton needs a **loop** (Critic back to Search) and **conditional routing**, and LangGraph supports both directly.
4. **What is a StateGraph, a node and an edge?** A StateGraph is a graph whose nodes share one state object. A node is a Python function that reads the state and returns updates. An edge says which node runs next. A conditional edge picks the next node with a function (`after_critic`).
5. **How do agents communicate?** Only through the shared state. No agent calls another directly.
6. **How does the system avoid infinite loops?** `max_iter` (1 to 5 rounds), `recursion_limit`, and the 14-source cap that turns `search` into `summarize`.
7. **How do you reduce hallucination?**
   - The Writer sees only the notes.
   - Fake citation numbers are deleted.
   - The rule-based checks can veto the Critic.
   - The Summarizer's prompt says "never invent facts".
   - Every claim links to a real URL.
8. **Why both rule checks and an LLM critic?** The LLM judges meaning (coverage, accuracy). The rules count citations objectively. An LLM can be too easy on itself, and the rules are deterministic.
9. **What happens if a model API fails?** FallbackLLM moves to the next provider in that role's chain. If all of them fail, the task is marked `failed` with the error.
10. **What if search finds nothing?** The run raises "The search returned no sources...", and the status becomes `failed`.
11. **What is SSRF and how do you prevent it?** Server-Side Request Forgery: tricking the server into fetching internal addresses. Baton resolves the IP, allows only public IPs, and checks every redirect again.
12. **What is the difference between the search and summarize verdicts?** `search` means a topic is missing from the sources, so new queries are needed. `summarize` means the sources are fine but the notes or citations are weak, so the notes are extracted again with feedback.
13. **Why batches of 4 in the Summarizer?** Fewer LLM calls than one call per source, while staying within the model's context and the free rate limits.
14. **How many LLM calls does one run take?** Up to 7 per round: 1 search plan, up to 4 summarize batches, 1 writer, 1 critic.
15. **How is the system tested?** 11 pytest tests run on the MockLLM, offline. They cover the Critic loop, source filtering, citation fixing, the round cap, cancel, follow-up refine and the SSRF guard. There was also a live run with Groq.
16. **Why the OpenAI-compatible interface?** Gemini, Groq, Cerebras and OpenRouter all accept the same chat format, so one client class works for all of them and the OpenAI API can be swapped in.
17. **How does Stop work?** The run's id goes into the `_cancelled` set. Every node checks it and raises `Cancelled`.
18. **Limitations?**
   - Free tiers are slow and rate-limited.
   - Some sites block automated reading.
   - English only.
   - The LLM critic can still miss subtle factual errors.
   - There are no PDF or academic-database sources.
19. **Future scope?**
   - Vector-store memory (RAG) across tasks.
   - PDF and scholarly search.
   - Parallel search agents.
   - Human approval before the final report.
   - Multiple users collaborating on one report.
20. **What does the name "Baton" mean?** Like a relay race: each agent finishes its leg and passes the baton (the shared state) to the next.
