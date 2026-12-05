"""A local calendar of shared 30-minute openings for you and Jo, all in UTC."""

import sqlite3


def open_calendar(path=":memory:"):
    db = sqlite3.connect(path)
    with db:
        db.execute("""
            CREATE TABLE IF NOT EXISTS slots (
                day TEXT NOT NULL, time TEXT NOT NULL, meeting_id TEXT,
                PRIMARY KEY (day, time)
            )
        """)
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


def book_meeting(db, day, time):
    meeting_id = f"{day}T{time}Z"
    with db:
        matched = db.execute(
            "UPDATE slots SET meeting_id = ? WHERE day = ? AND time = ?",
            (meeting_id, day, time),
        ).rowcount
    if matched:
        return {"status": "booked", "day": day, "time": time, "meeting_id": meeting_id}
    return {
        "error": "No shared half-hour slot starts at the requested time.",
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
        "Repeating the same start time on the same day returns the existing booking.",
        {"day": DAY, "time": TIME},
    ),
]
