"""A local calendar of shared 30-minute openings for you and Jo, all in UTC."""

import sqlite3


def open_calendar(path=":memory:"):
    db = sqlite3.connect(path)
    with db:
        db.execute("""
            CREATE TABLE IF NOT EXISTS slots (
                day TEXT NOT NULL, time TEXT NOT NULL, meeting_id TEXT, request_id TEXT,
                PRIMARY KEY (day, time)
            )
        """)
        # A calendar saved by an earlier notebook may only have a meeting ID.
        if "request_id" not in {col[1] for col in db.execute("PRAGMA table_info(slots)")}:
            db.execute("ALTER TABLE slots ADD COLUMN request_id TEXT")
        db.execute("CREATE UNIQUE INDEX IF NOT EXISTS one_meeting_per_request ON slots(request_id)")
        db.executemany(
            "INSERT OR IGNORE INTO slots (day, time) VALUES (?, ?)",
            [("2027-06-07", "09:00"), ("2027-06-07", "12:00"),
             ("2027-06-08", "13:30"), ("2027-06-08", "15:00")],
        )
    return db


def available_slots(db, day):
    rows = db.execute(
        "SELECT time FROM slots WHERE day = ? AND meeting_id IS NULL ORDER BY time",
        (day,),
    )
    return {"day": day, "times": [time for (time,) in rows]}


def bookings(db):
    return db.execute(
        "SELECT day, time FROM slots WHERE meeting_id IS NOT NULL ORDER BY day, time"
    ).fetchall()


def _receipt(row):
    if row is None:
        return None
    day, time, meeting_id = row
    return {"status": "booked", "day": day, "time": time, "meeting_id": meeting_id}


def receipt_for(db, request_id):
    """Look up a booking by the application's stable request ID."""
    row = db.execute(
        "SELECT day, time, meeting_id FROM slots WHERE request_id = ?", (request_id,)
    ).fetchone()
    return _receipt(row)


def book_meeting(db, day, time, *, request_id=None):
    """A retry with the same request ID returns the slot already booked for it."""
    if request_id is not None and (not isinstance(request_id, str) or not request_id.strip()):
        raise ValueError("Supply a nonempty string for request_id.")

    with db:
        # The WHERE clause protects occupied slots. The unique index also stops
        # a retry from booking a different slot for the same request.
        db.execute(
            """UPDATE OR IGNORE slots SET meeting_id = ?, request_id = ?
               WHERE day = ? AND time = ? AND meeting_id IS NULL""",
            (f"{day}T{time}Z", request_id, day, time),
        )
        if request_id is not None:
            receipt = receipt_for(db, request_id)
        else:
            # Without a request ID we can only recognize retries by slot.
            receipt = _receipt(db.execute(
                """SELECT day, time, meeting_id FROM slots WHERE day = ? AND time = ?
                   AND request_id IS NULL AND meeting_id IS NOT NULL""",
                (day, time),
            ).fetchone())
    if receipt:
        return receipt
    return {
        "error": "No shared half-hour slot is available at the requested time.",
        "day": day,
        "time": time,
        "alternatives": available_slots(db, day)["times"],
    }


def tool_schema(name, description, properties):
    return {
        "type": "function",
        "name": name,
        "description": description,
        "parameters": {
            "type": "object",
            "properties": properties,
            "required": list(properties),
            "additionalProperties": False,
        },
        "strict": True,
    }


DAY = {"type": "string", "description": "UTC date in YYYY-MM-DD format."}
TIME = {"type": "string", "description": "UTC start time in 24-hour HH:MM format."}
SCHEMAS = [
    tool_schema(
        "available_slots",
        "List the shared 30-minute openings for you and Jo on the local calendar.",
        {"day": DAY},
    ),
    tool_schema(
        "book_meeting",
        "Book a shared 30-minute slot for you and Jo on the local calendar. "
        "Check the returned day and time. A retry can return a previous booking.",
        {"day": DAY, "time": TIME},
    ),
]
