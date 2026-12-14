"""Time one turn and count actual operations. Replay has no billable model usage.

The timer includes the local callback. For a live run use the response's usage
fields, not string lengths. Apply your model's input, cached and output rates.
"""

from functools import partial
from time import perf_counter

from agent_unrolled.calendar import SCHEMAS, available_slots, book_meeting, open_calendar
from agent_unrolled.loop import start_turn, step
from agent_unrolled.replay import ReplayClient
from agent_unrolled.session import new_session
from experiments.scenarios import INSTRUCTIONS, QUESTIONS

db = open_calendar()
tools = {"available_slots": partial(available_slots, db), "book_meeting": partial(book_meeting, db)}
state, client = new_session(), ReplayClient("loop")
calls = actions = 0
for question in QUESTIONS:
    start_turn(state, question)
    while state["pending"]:
        before = perf_counter()
        event = step(client, state, SCHEMAS, tools, INSTRUCTIONS)
        elapsed = (perf_counter() - before) * 1000
        calls += 1
        if event["kind"] == "tool":
            actions += 1
        print(f"{calls}  {event.get('name', 'reply'):16} {elapsed:7.2f} ms  {len(state['messages'])} items")

print(f"Replay: {calls} responses, {actions} tools. API cost: $0. Model tokens: unavailable.")
assert (calls, actions) == (5, 3)
db.close()
