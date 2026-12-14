"""A session is a JSON-serializable transcript and the position of its open turn."""

import json
import os
import tempfile
from pathlib import Path

from .model import MODEL


def new_session():
    return {"model": MODEL, "messages": [], "pending": None}


def save_session(state, path):
    """Atomically replace a checkpoint, including the remaining tool budget."""
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, temporary = tempfile.mkstemp(dir=path.parent, prefix=f".{path.name}.")
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as stream:
            json.dump(state, stream, ensure_ascii=False, indent=2)
        os.replace(temporary, path)
    finally:
        Path(temporary).unlink(missing_ok=True)


def load_session(path):
    return json.loads(Path(path).read_text(encoding="utf-8"))


def _repeated_availability(step, latest):
    calls = [item for item in step if item.get("type") == "function_call"]
    output = step[-1]
    if (
        len(calls) != 1
        or calls[0].get("name") != "available_slots"
        or calls[0].get("call_id") != output.get("call_id")
    ):
        # A booking or another tool could have changed the calendar.
        latest.clear()
        return False
    try:
        args = json.loads(calls[0]["arguments"])
        slots = json.loads(output["output"])
    except (KeyError, TypeError, ValueError):
        latest.clear()
        return False
    if not (
        isinstance(args, dict) and set(args) == {"day"} and isinstance(args["day"], str)
        and isinstance(slots, dict) and set(slots) == {"day", "times"}
        and slots["day"] == args["day"] and isinstance(slots["times"], list)
    ):
        latest.clear()
        return False

    day = args["day"]
    repeated = latest.get(day) == slots
    if day in latest and not repeated:
        # An intervening change also makes our other cached reads uncertain.
        latest.clear()
    latest[day] = slots
    return repeated and not any(item.get("role") == "assistant" for item in step)


def compact_history(items):
    """Remove complete availability reads that repeat an unchanged calendar observation."""
    kept = []
    step = []
    latest = {}
    for item in items:
        if item.get("role") == "user":
            kept.extend(step)
            kept.append(item)
            step = []
            # A new request may explicitly ask for a fresh observation.
            latest.clear()
            continue
        step.append(item)
        if item.get("type") == "function_call_output":
            if not _repeated_availability(step, latest):
                kept.extend(step)
            step = []
    return kept + step
