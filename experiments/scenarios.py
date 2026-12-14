"""Calendar changes, not alternative scripts: every case uses replay ``loop``."""

from dataclasses import dataclass


QUESTIONS = (
    "Book a 30-minute meeting with Jo.",
    "June 7 or 8, 2027, at or after 13:00 UTC. Pick the earliest time we are both free.",
)
DAYS = ("2027-06-07", "2027-06-08")
INSTRUCTIONS = """Choose your next action from the user's goal, the available tools, and the history.
Ask for any scheduling constraints you need. Use the returned shared availability,
honor the time window, and book a slot only when the user has asked for a booking.
Confirm a booking only after the tool returns a booking receipt. If no slot qualifies,
say so and leave the calendar as it is."""


@dataclass(frozen=True)
class Case:
    id: str
    title: str
    add: tuple = ()
    remove: tuple = ()
    fail_day: str | None = None
    budget: int = 4


CASES = (
    Case("default", "Original calendar"),
    Case("earlier", "Add June 7 at 13:30", add=(("2027-06-07", "13:30"),)),
    Case("removed", "Remove June 8 at 13:30", remove=(("2027-06-08", "13:30"),)),
    Case("none", "No qualifying openings", remove=(("2027-06-08", "13:30"), ("2027-06-08", "15:00"))),
    Case("failure", "June 8 lookup fails once", fail_day="2027-06-08"),
    Case("budget", "Two tool actions only", budget=2),
)
