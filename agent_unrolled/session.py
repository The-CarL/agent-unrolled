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


def _repeated_search(step, seen):
    calls = [item for item in step if item.get("type") == "function_call"]
    if len(calls) != 1 or calls[0]["name"] not in {"search_internal", "search_web"}:
        return False
    output = step[-1]
    if output["call_id"] != calls[0]["call_id"]:
        return False
    try:
        hits = json.loads(output["output"])
        if not isinstance(hits, list) or not hits:
            return False
        passages = {(hit["source"], hit["passage"]) for hit in hits}
    except (KeyError, TypeError, ValueError):
        return False
    repeated = passages <= seen
    seen.update(passages)
    return repeated and not any(item.get("role") == "assistant" for item in step)


def compact_history(items):
    """Project completed turns, removing entire searches that repeated known passages."""
    kept = []
    step = []
    seen = set()
    for item in items:
        if item.get("role") == "user":
            kept.extend(step)
            kept.append(item)
            step = []
            continue
        step.append(item)
        if item.get("type") == "function_call_output":
            if not _repeated_search(step, seen):
                kept.extend(step)
            step = []
    return kept + step
