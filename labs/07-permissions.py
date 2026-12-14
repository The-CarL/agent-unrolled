"""07 · The host enforces authorization, even when a proposed tool call is valid.

Run with: uv run python labs/07-permissions.py

These request records represent explicit user choices captured by the host;
the model does not get to set `may_book`, dates, or the earliest allowed time.
Check-only permission never becomes booking permission because a slot exists.
The host also enforces the earliest eligible slot before executing the write.
This example uses one process and the seeded ISO dates/UTC times. Concurrent
calendar writers would require checking and booking in one transaction.
"""

from agent_unrolled.calendar import available_slots, book_meeting, open_calendar


def guarded_book(db, request, day, time):
    if not request["may_book"]:
        raise PermissionError("This request authorized checking, not booking.")
    eligible = sorted(
        (date, start)
        for date in request["days"]
        for start in available_slots(db, date)["times"]
        if start >= request["not_before"]
    )
    if not eligible or (day, time) != eligible[0]:
        raise PermissionError("The proposed slot is not the earliest eligible opening.")
    return book_meeting(db, day, time)


check_only = {"may_book": False, "days": ("2027-06-07", "2027-06-08"), "not_before": "13:00"}
# A distinct, explicitly authorized request: "Book the earliest qualifying slot."
booking_request = {**check_only, "may_book": True}
db = open_calendar()
try:
    for request, proposed_time in ((check_only, "13:30"), (booking_request, "15:00")):
        try:
            guarded_book(db, request, "2027-06-08", proposed_time)
        except PermissionError as error:
            print("Rejected:", error)
        else:
            raise AssertionError("An unauthorized proposal was accepted.")
        assert db.execute("SELECT COUNT(*) FROM slots WHERE meeting_id IS NOT NULL").fetchone()[0] == 0

    print("Receipt:", guarded_book(db, booking_request, "2027-06-08", "13:30"))
    rows = db.execute("SELECT day, time FROM slots WHERE meeting_id IS NOT NULL").fetchall()
    assert rows == [("2027-06-08", "13:30")]
    print("Verified in SQLite:", rows)
finally:
    db.close()
