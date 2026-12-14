import sqlite3
import unittest
from contextlib import closing
from pathlib import Path
from tempfile import TemporaryDirectory

from agent_unrolled.calendar import (
    SCHEMAS, available_slots, book_meeting, bookings, open_calendar, receipt_for,
)


DAY = "2027-06-08"


class CalendarTests(unittest.TestCase):
    def test_retry_after_crash_before_checkpoint(self):
        with TemporaryDirectory() as directory:
            path = Path(directory) / "calendar.sqlite"
            with closing(open_calendar(path)) as db:
                first = book_meeting(db, DAY, "13:30", request_id="meeting-1")

            with closing(open_calendar(path)) as db:
                self.assertEqual(receipt_for(db, "meeting-1"), first)
                self.assertEqual(available_slots(db, DAY)["times"], ["15:00"])
                retry = book_meeting(db, DAY, "15:00", request_id="meeting-1")
                self.assertEqual(retry, first)
                self.assertEqual(retry["time"], "13:30")
                self.assertEqual(bookings(db), [(DAY, "13:30")])
                self.assertEqual(available_slots(db, DAY)["times"], ["15:00"])

    def test_another_request_cannot_claim_an_occupied_slot(self):
        with closing(open_calendar()) as db:
            first = book_meeting(db, DAY, "15:00", request_id="first")
            conflict = book_meeting(db, DAY, "15:00", request_id="second")
            self.assertIn("error", conflict)
            self.assertEqual(conflict["alternatives"], ["13:30"])
            self.assertIsNone(receipt_for(db, "second"))
            self.assertIn("error", book_meeting(db, DAY, "15:00"))
            self.assertEqual(receipt_for(db, "first"), first)
            book_meeting(db, DAY, "13:30", request_id="second")
            self.assertEqual(bookings(db), [(DAY, "13:30"), (DAY, "15:00")])

    def test_retry_without_request_id_is_limited_to_the_same_slot(self):
        with closing(open_calendar()) as db:
            first = book_meeting(db, DAY, "13:30")
            self.assertEqual(book_meeting(db, DAY, "13:30"), first)
            self.assertIn("error", book_meeting(db, DAY, "14:00"))
            self.assertEqual(bookings(db), [(DAY, "13:30")])

    def test_existing_calendar_keeps_its_bookings(self):
        with TemporaryDirectory() as directory:
            path = Path(directory) / "legacy.sqlite"
            with closing(sqlite3.connect(path)) as db:
                db.execute("CREATE TABLE slots (day, time, meeting_id, PRIMARY KEY (day, time))")
                db.execute("INSERT INTO slots VALUES (?, '13:30', 'old-id')", (DAY,))
                db.commit()
            with closing(open_calendar(path)) as db:
                self.assertIn("error", book_meeting(db, DAY, "13:30", request_id="new"))
                self.assertEqual(book_meeting(db, DAY, "13:30")["meeting_id"], "old-id")
                book_meeting(db, DAY, "15:00", request_id="new")
                self.assertEqual(receipt_for(db, "new")["time"], "15:00")

    def test_request_id_is_application_state(self):
        self.assertEqual(list(SCHEMAS[1]["parameters"]["properties"]), ["day", "time"])
        with closing(open_calendar()) as db:
            with self.assertRaises(ValueError):
                book_meeting(db, DAY, "13:30", request_id=" ")
            self.assertEqual(bookings(db), [])
