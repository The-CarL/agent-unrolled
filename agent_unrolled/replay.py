"""Scripted API responses for the notebook examples."""

import json
from dataclasses import dataclass

from openai.types.responses import Response


SLACK_SOURCE = (
    "https://slack.com/help/articles/"
    "27204752526611-Feature-limitations-on-the-free-version-of-Slack"
)
CLARIFICATION = "Which plans are you comparing?"
ANSWER = (
    "Customers on either free plan can search the past 90 days of messages. "
    "Drop the ‘twice as much’ claim.\n\n"
    f"Sources: docs/search.md and {SLACK_SOURCE}"
)


@dataclass(frozen=True)
class ToolRequest:
    key: str
    name: str
    query: str


PLAN = ToolRequest("plan", "search_internal", "free plan message history")
SLACK = ToolRequest(
    "slack", "search_web", "Slack free plan searchable message history site:slack.com"
)
SEARCH_WINDOW = ToolRequest(
    "search_window", "search_internal", "how far back can free users search messages"
)
CLAIM_CHECK = (PLAN, SLACK, SEARCH_WINDOW, ANSWER)

SCENARIOS = {
    "inference": (CLARIFICATION,),
    "chat": (CLARIFICATION, "How far back can customers search on your free plan?"),
    "tool": (
        PLAN,
        "Our plan sheet says the free plan retains message history for 180 days "
        "(docs/plans.md). I still need the search limit.",
    ),
    "loop": (CLARIFICATION, *CLAIM_CHECK),
    "resume": CLAIM_CHECK,
    "resume_after_two": (SEARCH_WINDOW, ANSWER),
    "blocked": (
        ToolRequest("quasar", "search_internal", "quasar"),
        "I couldn't verify the claim. The internal search returned no evidence.",
    ),
}


class ReplayClient:
    """Return real SDK Responses from a fixed sequence without an HTTP client."""

    def __init__(self, scenario):
        try:
            self._steps = SCENARIOS[scenario]
        except KeyError:
            raise ValueError(f"Unknown replay scenario {scenario!r}.") from None
        self._scenario = scenario
        self._next_step = 0
        self.responses = self

    def create(self, *, model, tools=None, tool_choice="auto", parallel_tool_calls=False, **_):
        if self._next_step == len(self._steps):
            raise RuntimeError(f"Replay scenario {self._scenario!r} is exhausted. Make a fresh client.")

        tools = tools or []
        forced_name = tool_choice.get("name") if isinstance(tool_choice, dict) else None
        step = self._steps[self._next_step]

        if isinstance(step, ToolRequest):
            available = {tool.get("name") for tool in tools if tool.get("type") == "function"}
            if (
                step.name not in available
                or tool_choice == "none"
                or forced_name not in {None, step.name}
            ):
                raise RuntimeError(f"Replay scenario {self._scenario!r} expects the {step.name!r} tool.")
            item = {
                "type": "function_call",
                "id": f"fc_replay_{step.key}",
                "call_id": f"call_replay_{step.key}",
                "name": step.name,
                "arguments": json.dumps({"query": step.query}),
                "status": "completed",
            }
        else:
            if tool_choice == "required" or forced_name:
                raise RuntimeError(f"Replay scenario {self._scenario!r} expects a text reply at this step.")
            item = {
                "type": "message",
                "id": f"msg_replay_{self._scenario}_{self._next_step}",
                "role": "assistant",
                "status": "completed",
                "content": [{"type": "output_text", "text": step, "annotations": []}],
            }

        response = Response.model_validate({
            "object": "response",
            "id": f"resp_replay_{self._scenario}_{self._next_step}",
            "created_at": 0,
            "status": "completed",
            "model": model,
            "output": [item],
            "parallel_tool_calls": parallel_tool_calls,
            "tool_choice": tool_choice,
            "tools": tools,
        })
        self._next_step += 1
        return response
