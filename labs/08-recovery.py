"""08 · Commit a booking and its retry receipt together, then lose the reply.

Run with: uv run python labs/08-recovery.py

The caller supplies one stable intent ID for one authorized booking request.
A retry must reuse both that ID and its payload; a new request gets a new ID.
BEGIN IMMEDIATE serializes the receipt check and slot claim. Both records commit
in the same SQLite transaction, so retrying after a post-commit exception returns
the saved receipt. Reusing the ID for another slot is rejected.
This deliberately simulates a lost response, not an operating-system crash.
It covers local SQLite effects only: invitations, external calendars, and durable
agent checkpoints are separate concerns. The temporary example files are removed
on exit. We execute SQL directly because the earlier booking callback commits its
own transaction and therefore cannot be composed into this transaction unchanged.
"""

import json
from pathlib import Path
from tempfile import TemporaryDirectory

from agent_unrolled.calendar import open_calendar


def book_once(db, intent_id, day, time, *, lose_reply=False):
    payload = json.dumps({"day": day, "time": time}, sort_keys=True)
    with db:
        db.execute("BEGIN IMMEDIATE")
        saved = db.execute("SELECT payload, receipt FROM intents WHERE id = ?", (intent_id,)).fetchone()
        if saved:
            if saved[0] != payload:
                raise ValueError("An intent ID cannot be reused with a different payload.")
            receipt = json.loads(saved[1])
        else:
            meeting_id = f"meeting:{intent_id}"
            claimed = db.execute(
                "UPDATE slots SET meeting_id = ? WHERE day = ? AND time = ? AND meeting_id IS NULL",
                (meeting_id, day, time),
            ).rowcount
            if not claimed:
                raise ValueError("The requested slot is not available.")
            receipt = {"status": "booked", "day": day, "time": time, "meeting_id": meeting_id}
            db.execute("INSERT INTO intents VALUES (?, ?, ?)", (intent_id, payload, json.dumps(receipt)))
    # The booking and receipt have committed, but the caller has not received them.
    if lose_reply:
        raise RuntimeError("Injected interruption after commit, before returning the receipt.")
    return receipt


with TemporaryDirectory() as directory:
    path = Path(directory) / "calendar.sqlite"
    db = open_calendar(path)
    try:
        with db:
            db.execute("CREATE TABLE intents (id TEXT PRIMARY KEY, payload TEXT NOT NULL, receipt TEXT NOT NULL)")
        try:
            book_once(db, "request-001", "2027-06-08", "13:30", lose_reply=True)
        except RuntimeError as error:
            print("Reply lost:", error)
        else:
            raise AssertionError("The post-commit interruption did not occur.")
    finally:
        db.close()

    db = open_calendar(path)
    try:
        receipt = book_once(db, "request-001", "2027-06-08", "13:30")
        assert book_once(db, "request-001", "2027-06-08", "13:30") == receipt
        print("Recovered receipt:", receipt)
        try:
            book_once(db, "request-001", "2027-06-08", "15:00")
        except ValueError as error:
            print("Rejected:", error)
        else:
            raise AssertionError("A conflicting payload reused the intent ID.")
        rows = db.execute("SELECT day, time, meeting_id FROM slots WHERE meeting_id IS NOT NULL").fetchall()
        assert rows == [("2027-06-08", "13:30", receipt["meeting_id"])]
        assert db.execute("SELECT COUNT(*) FROM intents").fetchone()[0] == 1
        print("Verified one booking and one intent:", rows)
    finally:
        db.close()
