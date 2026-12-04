"""LLM providers: Anthropic (Claude), OpenAI, Gemini, FreeLLMAPI (free-tier router), and an offline mock.

Every provider exposes `complete(system, prompt, role=..., context=...) -> str`.
Real providers only use `system` and `prompt`; the mock also reads `role` and
`context` so it can return realistic, deterministic answers with no API key.
"""

import json
import re
import time

from app import config


class LLMError(RuntimeError):
    pass


class AnthropicLLM:
    name = "anthropic"

    def __init__(self) -> None:
        import anthropic

        self._anthropic = anthropic
        self.client = anthropic.Anthropic()  # reads ANTHROPIC_API_KEY
        self.model = config.ANTHROPIC_MODEL

    def complete(self, system: str, prompt: str, **_: object) -> str:
        try:
            # Streaming avoids HTTP timeouts on long code answers.
            # Server-side fallbacks retry the request on another model if this one declines it.
            with self.client.beta.messages.stream(
                model=self.model,
                max_tokens=32000,
                system=system,
                messages=[{"role": "user", "content": prompt}],
                betas=["server-side-fallback-2026-07-01"],
                fallbacks="default",
            ) as stream:
                message = stream.get_final_message()
        except self._anthropic.APIError as exc:
            raise LLMError(f"Anthropic API error: {exc}") from exc
        if message.stop_reason == "refusal":
            raise LLMError("The model declined this request.")
        return "".join(block.text for block in message.content if block.type == "text")


class OpenAILLM:
    name = "openai"

    def __init__(self) -> None:
        import openai

        self._openai = openai
        self.client = openai.OpenAI()  # reads OPENAI_API_KEY
        self.model = config.OPENAI_MODEL

    def complete(self, system: str, prompt: str, **_: object) -> str:
        try:
            response = self.client.responses.create(model=self.model, instructions=system, input=prompt)
        except self._openai.OpenAIError as exc:
            raise LLMError(f"OpenAI API error: {exc}") from exc
        return response.output_text


class OpenAICompatLLM:
    """Any OpenAI-compatible Chat Completions endpoint: Groq, Cerebras, OpenRouter, or the FreeLLMAPI router
    (github.com/tashfeenahmed/freellmapi)."""

    def __init__(self, name: str, base_url: str, key: str, model: str, key_name: str) -> None:
        import openai

        if not key:
            raise LLMError(f"{key_name} is empty in backend/.env.")
        self.name = name
        self._openai = openai
        self.client = openai.OpenAI(base_url=base_url, api_key=key, timeout=300)
        self.model = model

    def complete(self, system: str, prompt: str, role: str = "", **_: object) -> str:
        args: dict = {
            "model": self.model,
            "messages": [{"role": "system", "content": system}, {"role": "user", "content": prompt}],
            "max_completion_tokens": config.FREELLMAPI_MAX_TOKENS,
        }
        if role in ("reviewer", "search", "summarizer", "critic"):
            # These agents answer with one JSON object; JSON mode keeps it valid.
            args["response_format"] = {"type": "json_object"}
        if "gpt-oss" in self.model:
            args["reasoning_effort"] = "low"  # leave the token budget for the code, not the thinking
        if role in ("planner", "reviewer", "search", "critic"):
            args["max_completion_tokens"] = min(config.FREELLMAPI_MAX_TOKENS, 3000)  # short answers
        elif role in ("summarizer", "writer"):
            args["max_completion_tokens"] = min(config.FREELLMAPI_MAX_TOKENS, 8000)
        for attempt in range(4):
            try:
                response = self.client.chat.completions.create(**args)
                break
            except self._openai.RateLimitError as exc:
                # Free tiers allow few tokens per minute: wait as long as the provider asks, then retry.
                if attempt == 3:
                    raise LLMError(f"Rate limit: {exc}") from exc
                wait = re.search(r"try again in ([\d.]+)s", str(exc))
                time.sleep(min(float(wait.group(1)) + 1 if wait else 20, 65))
            except self._openai.OpenAIError as exc:
                raise LLMError(f"Model API error: {exc}") from exc
        choice = response.choices[0]
        if choice.finish_reason == "length":
            raise LLMError("The model ran out of output tokens before finishing. Raise FREELLMAPI_MAX_TOKENS or ask for a smaller app.")
        return choice.message.content or ""


class GeminiLLM:
    name = "gemini"

    def __init__(self, model: str | None = None) -> None:
        from google import genai
        from google.genai import types

        self._types = types
        self.client = genai.Client()  # reads GEMINI_API_KEY / GOOGLE_API_KEY
        self.model = model or config.GEMINI_MODEL

    def complete(self, system: str, prompt: str, **_: object) -> str:
        cfg = self._types.GenerateContentConfig(system_instruction=system, max_output_tokens=60000)
        for attempt in range(3):
            try:
                response = self.client.models.generate_content(model=self.model, contents=prompt, config=cfg)
                break
            except Exception as exc:  # google-genai raises several error types
                busy = any(code in str(exc) for code in ("503", "429", "UNAVAILABLE", "RESOURCE_EXHAUSTED"))
                if not busy or attempt == 2:
                    raise LLMError(f"Gemini API error: {exc}") from exc
                time.sleep(8 * (attempt + 1))
        if str(getattr(response.candidates[0], "finish_reason", "")).endswith("MAX_TOKENS"):
            raise LLMError("Gemini ran out of output tokens before finishing.")
        return response.text or ""


class FallbackLLM:
    """Tries each model in order; a model that fails (busy, rate-limited, down) hands the call to the next."""

    def __init__(self, chain: list) -> None:
        self.chain = chain
        self.name = chain[0].name
        self.model = chain[0].model

    @property
    def label(self) -> str:
        return " > ".join(f"{m.name}:{m.model}" for m in self.chain)

    def complete(self, system: str, prompt: str, **kwargs: object) -> str:
        errors = []
        for llm in self.chain:
            try:
                return llm.complete(system, prompt, **kwargs)
            except LLMError as exc:
                errors.append(f"{llm.name}:{llm.model}: {str(exc)[:160]}")
        raise LLMError("Every model in the chain failed. " + " | ".join(errors))


from app.mock_templates import TEMPLATES, pick_template  # noqa: E402

# ---------------------------------------------------------------------------
# Mock provider: no network, no key. The first draft has one deliberate bug,
# so the Reviewer's tests catch it and the Coder fixes it in round 2.
# ---------------------------------------------------------------------------


class MockLLM:
    name = "mock"
    model = "mock-offline"

    def complete(self, system: str, prompt: str, role: str = "", context: dict | None = None) -> str:
        context = context or {}
        time.sleep(config.MOCK_DELAY)
        if role in ("search", "summarizer", "writer", "critic"):
            from app import research_mock

            fn = {"search": research_mock.search, "summarizer": research_mock.summarize,
                  "writer": research_mock.write, "critic": research_mock.critique}[role]
            return fn(context)
        task = context.get("task", "")
        tpl = TEMPLATES[pick_template(task)]
        if role == "planner":
            return self._plan(task, tpl)
        if role == "coder":
            return self._code(task, tpl, context.get("feedback") or "")
        if role == "reviewer":
            return self._review(tpl, context)
        return "OK"

    @staticmethod
    def _plan(task: str, tpl: dict) -> str:
        return (
            f"Goal: {task.strip()}\n\n"
            f"1. Put the {tpl['title'].lower()} rules in logic.js as small pure functions.\n"
            "2. Validate every input and throw clear errors.\n"
            "3. Build the page in index.html and style.css, and connect it in app.js.\n"
            "4. Save data in the browser (localStorage) so it survives a reload.\n"
            "5. Write unit tests in logic.test.js (node:test) for normal and edge cases.\n"
            "6. Explain how to run it in README.md."
        )

    @staticmethod
    def _code(task: str, tpl: dict, feedback: str) -> str:
        fixed = bool(feedback.strip())
        title = task.strip().split("\n")[0].replace("<", "").replace(">", "")[:80] or tpl["title"]
        files = []
        for path, content in tpl["files"].items():
            content = content.replace("__TITLE__", title)
            content = content.replace("__CHECK__", tpl["check"] if fixed else "")
            files.append({"path": path, "content": content})
        user_request = feedback.startswith("User request:")
        if user_request:
            note = feedback.removeprefix("User request:").strip()
            files[-1]["content"] += f"\n## Change log\n\n- Requested: {note}\n- Mock mode cannot rewrite code for free-text requests. Use a real LLM provider for that.\n"
            summary = "Noted your request in README.md. Mock mode keeps the code unchanged."
        elif fixed:
            summary = f"Applied the reviewer's feedback: {tpl['fix']}"
        else:
            summary = "First draft, following the plan."
        return json.dumps({"summary": summary, "files": files})

    @staticmethod
    def _review(tpl: dict, context: dict) -> str:
        checks = context.get("checks", {})
        if checks.get("ok"):
            return json.dumps(
                {
                    "passed": True,
                    "feedback": "All checks pass. Inputs are validated, the logic is separate from the page, "
                    "and the tests cover normal and edge cases. Approved.",
                }
            )
        report = checks.get("report", "")
        failing = re.findall(r"^not ok \d+ - (.+)$", report, re.MULTILINE) + re.findall(
            r"^(?:FAIL|ERROR): (\w+)", report, re.MULTILINE
        )
        detail = f" Failing tests: {', '.join(dict.fromkeys(failing))}." if failing else ""
        return json.dumps({"passed": False, "feedback": f"Bug: {tpl['bug']}{detail} Fix: {tpl['fix']}"})


def _make(provider: str, model: str = ""):
    """One provider; `model` overrides that provider's default model."""
    if provider in ("anthropic", "claude"):
        return AnthropicLLM()
    if provider == "openai":
        return OpenAILLM()
    if provider in ("gemini", "google"):
        return GeminiLLM(model or None)
    if provider == "groq":
        return OpenAICompatLLM("groq", "https://api.groq.com/openai/v1", config.GROQ_API_KEY,
                               model or config.GROQ_MODEL, "GROQ_API_KEY")
    if provider == "cerebras":
        return OpenAICompatLLM("cerebras", "https://api.cerebras.ai/v1", config.CEREBRAS_API_KEY,
                               model or config.CEREBRAS_MODEL, "CEREBRAS_API_KEY")
    if provider == "openrouter":
        return OpenAICompatLLM("openrouter", "https://openrouter.ai/api/v1", config.OPENROUTER_API_KEY,
                               model or config.OPENROUTER_MODEL, "OPENROUTER_API_KEY")
    if provider in ("freellmapi", "free"):
        return OpenAICompatLLM("freellmapi", config.FREELLMAPI_URL, config.FREELLMAPI_KEY,
                               model or config.FREELLMAPI_MODEL, "FREELLMAPI_KEY")
    return MockLLM()


def get_llm(role: str = ""):
    """The model for one agent. PLANNER_LLM ... CRITIC_LLM can name a chain such as
    "gemini:gemini-3.6-flash, groq"; models without a key are skipped. Default: LLM_PROVIDER."""
    # A research role without its own chain borrows the code crew's matching chain, so an existing
    # deployment that only sets PLANNER_LLM / CODER_LLM / REVIEWER_LLM runs both crews on real models.
    borrow = {"search": "planner", "summarizer": "reviewer", "writer": "coder", "critic": "reviewer"}
    spec = config.ROLE_LLMS.get(role) or config.ROLE_LLMS.get(borrow.get(role, ""), "") or config.LLM_PROVIDER
    chain, problems = [], []
    for item in (s.strip() for s in spec.split(",")):
        if not item:
            continue
        provider, _, model = item.partition(":")
        try:
            chain.append(_make(provider.strip().lower(), model.strip()))
        except LLMError as exc:  # no key for this one: skip it
            problems.append(str(exc))
    if not chain:
        raise LLMError("No usable model for the " + (role or "team") + ". " + " ".join(problems))
    return chain[0] if len(chain) == 1 else FallbackLLM(chain)


def describe(llm) -> str:
    return getattr(llm, "label", None) or f"{llm.name}:{llm.model}"
