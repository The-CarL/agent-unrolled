"""One model decision per step. The notebook decides when to take another."""

import json
from uuid import uuid4

from .model import reply_text
from .session import compact_history


def start_turn(state, question, max_tools=4):
    if state["pending"] is not None:
        raise ValueError("Finish the pending turn before starting another.")
    if not isinstance(question, str) or not question.strip():
        raise ValueError("Supply a nonempty question.")
    if type(max_tools) is not int or max_tools < 0:
        raise ValueError("max_tools must be a nonnegative integer.")
    messages = state["messages"]
    state["pending"] = {
        "start": len(messages), "remaining": max_tools, "request_id": uuid4().hex,
    }
    messages.append({"role": "user", "content": question})


def step(client, state, tools, functions, instructions, *, compact=False):
    """Ask the model once, run one requested callback, or finish the turn."""
    pending = state["pending"]
    if pending is None:
        raise ValueError("Call start_turn before taking a step.")
    messages = state["messages"]
    model_input = messages.copy()
    if compact:
        start = pending["start"]
        model_input = compact_history(messages[:start]) + messages[start:]

    available = tools if pending["remaining"] > 0 else []
    options = {"tools": available, "parallel_tool_calls": False} if available else {}
    response = client.responses.create(
        model=state["model"], input=model_input, instructions=instructions,
        store=False, include=["reasoning.encrypted_content"], **options,
    )
    if response.status != "completed":
        raise RuntimeError(f"The model call ended with status {response.status}.")
    items = [item.to_dict(mode="json", exclude_none=True) for item in response.output]
    calls = [item for item in response.output if item.type == "function_call"]
    if not calls:
        messages.extend(items)
        state["pending"] = None
        refused = any(
            part.type == "refusal"
            for item in response.output if item.type == "message"
            for part in item.content
        )
        return {
            "kind": "refusal" if refused else ("reply" if response.output_text else "empty"),
            "text": reply_text(response),
            "budget_exhausted": pending["remaining"] == 0,
        }

    if len(calls) != 1 or calls[0].name not in {tool["name"] for tool in available}:
        raise RuntimeError("The model requested a tool outside this step's allowance.")
    call = calls[0]
    if call.name not in functions:
        raise ValueError(f"Register a Python callback for {call.name}.")
    function = functions[call.name]
    args = {}
    try:
        supplied = json.loads(call.arguments)
        if not isinstance(supplied, dict):
            raise ValueError("Expected a JSON object.")
        args = supplied
        result = function(**args)
        output = json.dumps(result, ensure_ascii=False, allow_nan=False)
    except Exception as error:
        result = {"error": f"{call.name} failed ({type(error).__name__})."}
        output = json.dumps(result)

    messages.extend(items)
    messages.append({"type": "function_call_output", "call_id": call.call_id, "output": output})
    pending["remaining"] -= 1
    return {"kind": "tool", "name": call.name, "args": args, "result": result}
