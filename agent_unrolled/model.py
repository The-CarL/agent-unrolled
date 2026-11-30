import os

from openai import OpenAI

from .replay import ReplayClient


MODEL = os.environ.get("OPENAI_MODEL", "gpt-6-luna")


def mode():
    """Return the selected mode. Live requests require an explicit opt-in."""
    selected = os.environ.get("AGENT_UNROLLED_MODE", "replay").lower().strip()
    if selected not in {"replay", "live"}:
        raise ValueError("Set AGENT_UNROLLED_MODE to 'replay' or 'live'.")
    return selected


def make_client(scenario):
    """Use the normal SDK interface in both modes."""
    if mode() == "live":
        return OpenAI()
    return ReplayClient(scenario)
