"""14 · Parallelize independent reads, then make the write serial.

June 7 and June 8 availability checks do not depend on each other. Each worker
owns its SQLite connection; executor.map returns results in input date order.
Python combines the observations here, not a model. This local example assumes
no other writer; concurrent production booking also needs atomic reservation.
"""

import sqlite3
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
from pathlib import Path
from tempfile import TemporaryDirectory

from agent_unrolled.calendar import available_slots, book_meeting, open_calendar


with TemporaryDirectory() as directory:
    path = Path(directory) / "calendar.sqlite"
    open_calendar(path).close()

    def read(day):
        with closing(sqlite3.connect(path)) as db:
            return available_slots(db, day)

    days = ("2027-06-07", "2027-06-08")
    with ThreadPoolExecutor(max_workers=2) as pool:
        observations = list(pool.map(read, days))
    assert [item["day"] for item in observations] == list(days)
    for observation in observations:
        print("Read:", observation)
    qualifying = sorted((item["day"], time) for item in observations for time in item["times"] if time >= "13:00")
    assert qualifying[0] == ("2027-06-08", "13:30")
    with closing(sqlite3.connect(path)) as db:
        receipt = book_meeting(db, *qualifying[0])  # One write, after both reads.
        rows = db.execute("SELECT meeting_id FROM slots WHERE meeting_id IS NOT NULL").fetchall()
    assert rows == [(receipt["meeting_id"],)]
    print("Serial write:", receipt)
    print("Audit: two independent reads, one stored meeting.")
