"""LLM providers: Anthropic (Claude), OpenAI, Gemini, and an offline mock.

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


class GeminiLLM:
    name = "gemini"

    def __init__(self) -> None:
        from google import genai
        from google.genai import types

        self._types = types
        self.client = genai.Client()  # reads GEMINI_API_KEY / GOOGLE_API_KEY
        self.model = config.GEMINI_MODEL

    def complete(self, system: str, prompt: str, **_: object) -> str:
        try:
            response = self.client.models.generate_content(
                model=self.model,
                contents=prompt,
                config=self._types.GenerateContentConfig(system_instruction=system),
            )
        except Exception as exc:  # google-genai raises several error types
            raise LLMError(f"Gemini API error: {exc}") from exc
        return response.text or ""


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


def get_llm():
    provider = config.LLM_PROVIDER
    if provider in ("anthropic", "claude"):
        return AnthropicLLM()
    if provider == "openai":
        return OpenAILLM()
    if provider in ("gemini", "google"):
        return GeminiLLM()
    return MockLLM()
