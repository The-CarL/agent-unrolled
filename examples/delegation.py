#!/usr/bin/env python3
"""Delegate room checks to a bounded, read-only agent. All times are UTC.

Run ./examples/delegation.py or python -m examples.delegation from the repo.
Both policies stand in for model decisions, so the example runs offline.
"""

import argparse
import sys
from dataclasses import dataclass
from pathlib import Path

if __package__ in (None, ""):
    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from agent_unrolled.calendar import available_slots, book_meeting, open_calendar


DAYS = ("2027-06-07", "2027-06-08")
EARLIEST = "13:00"
ROOM_OPEN = {
    "shared": {"15:00"},
    "clear": {"13:30", "15:00"},
    "full": set(),
    "timeout": set(),
}


@dataclass
class Call:
    name: str
    args: dict


def run_agent(name, decide, tools, max_calls):
    """Every invocation gets its own history, tool permissions, and call budget."""
    history = []
    while True:
        action = decide(history)
        if not isinstance(action, Call):
            return action
        if len(history) >= max_calls:
            return {"status": "unconfirmed", "reason": f"{name} exhausted its tool budget"}

        print(f"{name} → {action.name} {action.args}")
        observation = tools[action.name](**action.args)
        print(f"{name} ← {observation}")
        history.append((action, observation))


def find_room(day, times, check_room):
    """The parent supplies candidate times. Only the child can check the room."""
    def decide(history):
        for call, observation in history:
            if observation["status"] == "timeout":
                return {"status": "unconfirmed", "reason": "room check timed out"}
            if observation["status"] == "free":
                return {"status": "found", "day": day, "time": call.args["time"]}
        if len(history) == len(times):
            return {"status": "no_slot"}
        return Call("check_room", {"day": day, "time": times[len(history)]})

    return run_agent("  Room agent", decide, {"check_room": check_room}, max_calls=2)


def scheduler_decision(history):
    """Search days in order, ask about eligible slots, and stop after a receipt."""
    if not history:
        return Call("available_slots", {"day": DAYS[0]})
    call, result = history[-1]
    if call.name == "book_meeting":
        return result
    if call.name == "find_room":
        if result["status"] == "unconfirmed":
            return result
        if result["status"] == "found":
            return Call("book_meeting", {"day": result["day"], "time": result["time"]})
    if call.name == "available_slots":
        eligible = [time for time in result["times"] if time >= EARLIEST]
        if eligible:
            return Call("find_room", {"day": result["day"], "times": eligible})

    # The current day had no eligible slot or the room agent ruled out all of them.
    day = call.args["day"]
    if day != DAYS[-1]:
        return Call("available_slots", {"day": DAYS[DAYS.index(day) + 1]})
    return {"status": "no_slot"}


def schedule(db, scenario):
    def check_room(day, time):
        if scenario == "timeout":
            return {"status": "timeout"}
        free = day == DAYS[1] and time in ROOM_OPEN[scenario]
        return {"status": "free" if free else "busy"}

    tools = {
        "available_slots": lambda day: available_slots(db, day),
        "find_room": lambda day, times: find_room(day, times, check_room),
        "book_meeting": lambda day, time: book_meeting(db, day, time),
    }
    return run_agent("Scheduler", scheduler_decision, tools, max_calls=4)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("scenario", nargs="?", choices=ROOM_OPEN, default="shared")
    scenario = parser.parse_args().scenario
    db = open_calendar()
    try:
        print("Book 30 minutes with Jo, June 7 or 8, at or after 13:00 UTC.")
        print("Use the earliest shared opening that also has a free room.")
        print("Result:", schedule(db, scenario))
        bookings = db.execute("SELECT meeting_id FROM slots WHERE meeting_id IS NOT NULL")
        print("Saved on the shared calendar:", [row[0] for row in bookings])
    finally:
        db.close()


if __name__ == "__main__":
    main()
