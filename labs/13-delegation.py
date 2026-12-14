"""13 · A tool can delegate work to another agent loop.

The parent calls a reader tool; its callback starts a separate child session.
Only the child has direct calendar access, and that access is read-only. Both
use the fixed June 7 ``tool`` replay: this demonstrates delegation, not adaptive
planning or a complete booking. No write capability crosses the boundary.
"""

from agent_unrolled.calendar import SCHEMAS, available_slots, open_calendar, tool_schema, DAY
from agent_unrolled.loop import start_turn, step
from agent_unrolled.replay import ReplayClient
from agent_unrolled.session import new_session


def delegate(day):
    assert day == "2027-06-07", "This fixed replay only demonstrates June 7."
    child, client = new_session(), ReplayClient("tool")
    start_turn(child, f"Read the shared openings for Jo on {day}; do not book.", max_tools=1)
    functions = {"available_slots": lambda day: available_slots(db, day)}
    while child["pending"] is not None:
        event = step(client, child, SCHEMAS[:1], functions, "Read availability only.")
        print("  child:", event)
    assert event["kind"] == "reply"
    return {"day": day, "reader_report": event["text"]}


db = open_calendar()
try:
    parent, client = new_session(), ReplayClient("tool")
    delegated_tools = [tool_schema("available_slots", "Ask a read-only calendar agent for openings.", {"day": DAY})]
    start_turn(parent, "Ask the reader about June 7, 2027, for Jo; our cutoff is 13:00 UTC.", max_tools=1)
    while parent["pending"] is not None:
        print("parent:", step(client, parent, delegated_tools, {"available_slots": delegate}, "Delegate the read."))
    assert db.execute("SELECT count(*) FROM slots WHERE meeting_id IS NOT NULL").fetchone()[0] == 0
    print("Audit: parent delegated one read; neither agent could book.")
finally:
    db.close()
