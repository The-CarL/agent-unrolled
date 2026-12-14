"""Offline teaching fixture. The rules below simulate decisions for known prompts only."""
import json

from openai.types.responses import Response

from .examples import ASK, BOOK, CHECK, DAYS, FIND, WINDOW


def observations(turn):
    """Pair every request with the result Python actually returned."""
    calls = [item for item in turn if item.get("type") == "function_call"]
    outputs = [item for item in turn if item.get("type") == "function_call_output"]
    if len(calls) != len(outputs):
        raise ValueError("Missing tool request or observation.")
    for call, output in zip(calls, outputs):
        if call["call_id"] != output["call_id"]:
            raise ValueError("Tool result has the wrong call ID.")
        result = json.loads(output["output"])
        if call["name"] == "available_slots" and "error" not in result:
            if result["day"] != json.loads(call["arguments"])["day"]:
                raise ValueError("The result belongs to a different day.")
        yield call["name"], result


def decide(items, available):
    users = [i for i, item in enumerate(items) if item.get("role") == "user"]
    if not users:
        raise ValueError("Replay needs the user's request in the transcript.")
    question = items[users[-1]]["content"]
    if question == "What is the capital of France?":
        return "Paris."
    if question == "What is its population?":
        return "Which place do you mean?"
    if question == FIND:
        return ASK
    if question == WINDOW:
        if len(users) < 2 or items[users[-2]]["content"] != FIND:
            return "Who are you meeting, and for how long?"
    elif question not in (BOOK, CHECK):
        raise ValueError("Unknown replay prompt. Use the example text or switch to live mode.")

    slots = {}
    for name, result in observations(items[users[-1] + 1:]):
        if "error" in result:
            return f"I stopped. {result['error']}"
        if name == "book_meeting":
            if result.get("status") == "booked" and result.get("meeting_id"):
                return f"Booked with Jo. Receipt {result['meeting_id']}"
            return "I couldn't verify the booking."
        slots[result["day"]] = result["times"]

    if question == CHECK:
        if DAYS[1] in slots:
            return "June 8 openings (UTC) — " + (", ".join(slots[DAYS[1]]) or "none")
        if "available_slots" in available:
            return "available_slots", {"day": DAYS[1]}
        return "I need calendar access to check again."

    for day in DAYS:
        if day not in slots:
            if "available_slots" in available:
                return "available_slots", {"day": day}
            if slots:
                return "No qualifying time on June 7. June 8 is still unchecked."
            return "I need calendar access to find 30 minutes with Jo."
        times = sorted(time for time in slots[day] if time >= "13:00")
        if times:
            if question == BOOK and "book_meeting" in available:
                return "book_meeting", {"day": day, "time": times[0]}
            suffix = " No booking made." if question == BOOK else ""
            return f"Earliest opening with Jo is {day} at {times[0]} UTC.{suffix}"
    return "Neither day has a qualifying opening."


class ReplayClient:
    """Match the SDK's Responses interface without HTTP or a hidden step counter."""

    def __init__(self):
        self.responses = self

    def create(self, *, model, input, tools=None, tool_choice="auto", **options):
        items = [{"role": "user", "content": input}] if isinstance(input, str) else input
        available = {tool["name"] for tool in tools or []}
        if tool_choice == "none":
            available.clear()
        choice = decide(items, available)
        key = str(len(items))
        if isinstance(choice, str):
            if tool_choice == "required" or isinstance(tool_choice, dict):
                raise ValueError("The fixture has no matching tool call.")
            item = {
                "type": "message", "id": "msg_" + key, "role": "assistant",
                "content": [{"type": "output_text", "text": choice, "annotations": []}],
            }
        else:
            name, args = choice
            if isinstance(tool_choice, dict) and tool_choice["name"] != name:
                raise ValueError("The fixture expects a different tool.")
            used = {i.get("call_id") for i in items}
            while "call_" + key in used:
                key += "_a"
            item = {
                "type": "function_call", "name": name, "id": "fc_" + key,
                "call_id": "call_" + key, "arguments": json.dumps(args),
            }
        return Response.model_validate({
            "object": "response", "id": "resp_" + key, "created_at": 0,
            "model": model, "status": "completed", "tools": tools or [],
            "tool_choice": tool_choice, "parallel_tool_calls": False,
            "output": [dict(item, status="completed")],
        })
