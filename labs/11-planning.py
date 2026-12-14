"""11 · Plan ahead or react to the latest observation?

Run from the repo root: uv run python labs/11-planning.py
These are two FIXED Python policies, not model-generated plans or replayed reasoning.
Both get the same changed calendar. Compare actual reads and stored bookings.
The reactive policy can stop early because it visits dates in chronological order.
"""

from agent_unrolled.calendar import available_slots, book_meeting, open_calendar

goal = "Book 30 minutes with Jo on June 7 or 8, 2027, from 13:00 UTC; choose the earliest slot."
days = ["2027-06-07", "2027-06-08"]
print(goal)
read_counts = {}

for policy in ["eager plan: read both days", "reactive: stop at first eligible day"]:
    db = open_calendar()
    with db:
        db.execute("INSERT INTO slots (day, time) VALUES (?, ?)", (days[0], "13:30"))
    print(f"\nFixed policy — {policy}")
    candidates, reads = [], 0
    for day in days:
        observation = available_slots(db, day)
        reads += 1
        print("Read:", observation)
        candidates.extend((day, time) for time in observation["times"] if time >= "13:00")
        if policy.startswith("reactive") and candidates:
            break
    assert candidates, "This fixture should have an eligible slot."
    day, time = min(candidates)
    print("Receipt:", book_meeting(db, day, time))
    stored = db.execute("SELECT day, time FROM slots WHERE meeting_id IS NOT NULL").fetchall()
    print("Stored:", stored, "| reads:", reads)
    assert stored == [("2027-06-07", "13:30")]
    read_counts[policy] = reads
    db.close()

assert list(read_counts.values()) == [2, 1]
print("\nSame valid booking; the reactive policy saved one read on this fixture.")
print("This does not show that planning is generally worse, or that a model would adapt.")
