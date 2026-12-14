"""15 · A small harness connects decisions, authority, checkpoints and audit.

The unchanged loop replay supplies fixed model decisions. Real callbacks act on
SQLite; a write guard enforces this example's explicit dates, cutoff and earliest
choice. The first turn has no tools and the booking turn has three actions.
Every step is checkpointed and reloaded. That saves model history and budget,
while the replay client stays in memory; this is not a process restart. It is
not an atomic transaction spanning the database and checkpoint file. A production
harness must also handle a crash between a write and saving its tool receipt.
"""

from pathlib import Path
from tempfile import TemporaryDirectory

from agent_unrolled.calendar import SCHEMAS, available_slots, book_meeting, open_calendar
from agent_unrolled.loop import start_turn, step
from agent_unrolled.replay import ReplayClient
from agent_unrolled.session import load_session, new_session, save_session


with TemporaryDirectory() as directory:
    checkpoint = Path(directory) / "session.json"
    db = open_calendar(Path(directory) / "calendar.sqlite")
    try:
        state, client = new_session(), ReplayClient("loop")
        permitted = db.execute("SELECT day, time FROM slots WHERE day IN (?, ?) AND time >= ? ORDER BY day, time LIMIT 1",
                               ("2027-06-07", "2027-06-08", "13:00")).fetchone()

        def guarded_book(day, time):
            if (day, time) != permitted:
                raise ValueError("Booking is outside this user's authorized earliest slot.")
            return book_meeting(db, day, time)

        functions = {"available_slots": lambda day: available_slots(db, day), "book_meeting": guarded_book}
        turns = [("Book a 30-minute meeting with Jo.", 0),
                 ("June 7 or 8, 2027, at or after 13:00 UTC. Pick the earliest time we are both free.", 3)]
        print("Policy: allow only", permitted, "; tool budgets: 0, then 3.")
        for question, budget in turns:
            start_turn(state, question, max_tools=budget)
            save_session(state, checkpoint)
            while state["pending"] is not None:
                event = step(client, state, SCHEMAS, functions, "Respect the user's constraints; confirm only a booking receipt.")
                save_session(state, checkpoint)
                state = load_session(checkpoint)
                print("Checkpointed:", event)
        rows = db.execute("SELECT meeting_id FROM slots WHERE meeting_id IS NOT NULL").fetchall()
        assert rows == [("2027-06-08T13:30Z",)]
        assert state["pending"] is None
        assert len([item for item in state["messages"] if item.get("type") == "function_call_output"]) == 3
        print("Audit: authorized row persisted; three receipts saved; turn closed.")
    finally:
        db.close()
