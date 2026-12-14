"""Application policy for one sandbox meeting request. All dates and times are UTC."""
from .calendar import SCHEMAS, available_slots, book_meeting
from .examples import DAYS
from .loop import step


POLICY = """Use the calendar to answer the user's request. Look up one date at a time.
Only book when the user asks and a booking tool is available. If a booking fails,
explain why and stop. Confirm only a booking receipt. If you have no tools left,
report what you know and what you could not do."""


def booking_tools(db, request_id, approved):
    def book(day, time):
        if not approved:
            raise PermissionError("No approval for this meeting.")
        if day not in DAYS or time < "13:00":
            return {"error": "Outside the approved meeting window."}
        return book_meeting(db, day, time, request_id=request_id)

    functions = {"available_slots": lambda day: available_slots(db, day)}
    if approved:
        functions["book_meeting"] = book
    tools = [schema for schema in SCHEMAS if schema["name"] in functions]
    return tools, functions


def advance(client, state, db, *, approved=False, compact=False):
    """Rebuild the callback registry from current permissions, even after restart."""
    tools, functions = booking_tools(db, state["pending"]["request_id"], approved)
    return step(client, state, tools, functions, POLICY, compact=compact)
