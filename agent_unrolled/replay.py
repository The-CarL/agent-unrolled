"""Scripted API responses for the notebook examples."""

import json
from dataclasses import dataclass

from openai.types.responses import Response


CLARIFICATION = "Which days and times work for you?"
CONFIRMATION = "Booked 30 minutes with Jo on June 8, 2027, from 13:30 to 14:00 UTC."


@dataclass(frozen=True)
class ToolRequest:
    key: str
    name: str
    args: dict


FIRST_DAY = ToolRequest("june_7", "available_slots", {"day": "2027-06-07"})
SECOND_DAY = ToolRequest("june_8", "available_slots", {"day": "2027-06-08"})
BOOK = ToolRequest("booking", "book_meeting", {"day": "2027-06-08", "time": "13:30"})
BOOKING_TURN = (FIRST_DAY, SECOND_DAY, BOOK, CONFIRMATION)

SCENARIOS = {
    "inference": ("Paris.",),
    "single_turn": (CLARIFICATION, "Who are you meeting, and for how long?"),
    "chat": (
        CLARIFICATION,
        "You need 30 minutes with Jo on June 7 or 8 from 13:00 UTC onward. "
        "I need calendar access to check those times and book a meeting.",
    ),
    "tool": (
        FIRST_DAY,
        "The openings on June 7 are 09:00 and 12:00 UTC. Both are before 13:00.",
    ),
    "loop": (CLARIFICATION, *BOOKING_TURN),
    "resume": BOOKING_TURN,
    "resume_after_two": (BOOK, CONFIRMATION),
    "blocked": (
        FIRST_DAY,
        "There are no openings from 13:00 UTC on June 7. The meeting is still unbooked.",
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

    def create(self, *, model, input=None, tools=None, tool_choice="auto", parallel_tool_calls=False, **_):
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
                "arguments": json.dumps(step.args),
                "status": "completed",
            }
        else:
            if tool_choice == "required" or forced_name:
                raise RuntimeError(f"Replay scenario {self._scenario!r} expects a text reply at this step.")
            if step == CONFIRMATION:
                booking_id = self._booking_id(input)
                if booking_id:
                    step = f"{CONFIRMATION} Booking ID: {booking_id}"
                else:
                    step = "I couldn't confirm a booking for June 8 at 13:30 UTC."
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

    @staticmethod
    def _booking_id(items):
        if not isinstance(items, list):
            return None
        for item in reversed(items):
            if item.get("type") != "function_call_output":
                continue
            if item["call_id"] != f"call_replay_{BOOK.key}":
                return None
            try:
                receipt = json.loads(item["output"])
            except (TypeError, ValueError):
                return None
            if (
                isinstance(receipt, dict)
                and receipt.get("status") == "booked"
                and all(receipt.get(k) == v for k, v in BOOK.args.items())
            ):
                return receipt.get("meeting_id")
            return None
        return None
