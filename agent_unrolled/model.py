"""One real or simulated Responses client, with an inspectable request log."""
import json
import os
from copy import deepcopy

from openai import OpenAI

from .replay import ReplayClient

MODEL = os.environ.get("OPENAI_MODEL", "gpt-6-luna")


def mode():
    selected = os.environ.get("AGENT_UNROLLED_MODE", "replay").lower().strip()
    if selected not in {"replay", "live"}:
        raise ValueError("Set AGENT_UNROLLED_MODE to 'replay' or 'live'.")
    return selected


def make_client():
    return Trace(OpenAI() if mode() == "live" else ReplayClient())


def reply_text(response):
    """The SDK's output_text omits refusals."""
    for item in response.output:
        if item.type == "message":
            for part in item.content:
                if part.type == "refusal":
                    return part.refusal
    return response.output_text or "The response contained no text."


class Trace:
    """Keep copies of local request arguments for inspection as history grows."""

    def __init__(self, client):
        self.responses = self
        self.client = client
        self.requests = []
        self.replies = []

    def create(self, **request):
        snapshot = deepcopy(request)
        response = self.client.responses.create(**request)
        self.requests.append(snapshot)
        self.replies.append(response)
        return response

    def show(self):
        for i, (request, response) in enumerate(zip(self.requests, self.replies), 1):
            items = request["input"]
            size = 1 if isinstance(items, str) else len(items)
            print(f"{i:02} · {size} input item{'s' if size != 1 else ''}", end="  ")
            calls = [item for item in response.output if item.type == "function_call"]
            if not calls:
                print("→ reply")
                continue
            for call in calls:
                try:
                    values = ", ".join(str(x) for x in json.loads(call.arguments).values())
                except (ValueError, AttributeError):
                    values = call.arguments
                print(f"→ {call.name}({values})")
                if i == len(self.requests):
                    continue
                for item in self.requests[i]["input"]:
                    if not isinstance(item, dict) or item.get("type") != "function_call_output":
                        continue
                    if item["call_id"] == call.call_id:
                        result = json.loads(item["output"])
                        print("   ↳", result.get("times", result.get("meeting_id", result)))

    def inspect(self, index):
        """Expand the public request and response in Jupyter. Omit reasoning items."""
        from html import escape
        from IPython.display import HTML, display

        request = self.requests[index]
        output = self.replies[index].to_dict(mode="json", exclude_none=True)["output"]
        data = {"request": request, "output": output}
        data = deepcopy(data)
        for items in (data["request"]["input"], data["output"]):
            if isinstance(items, list):
                items[:] = [i for i in items if i.get("type") != "reasoning"]
        text = escape(json.dumps(data, indent=2, ensure_ascii=False))
        display(HTML(f"<details><summary>Inspect call {index + 1} · request and output"
                     f" (reasoning omitted)</summary><pre>{text}</pre></details>"))
