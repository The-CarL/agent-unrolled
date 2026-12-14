"""Run ``python -m experiments.evaluate``; only ``--live`` makes API calls.

Replay is a fixed script, not a policy that adapts to changed observations. Its
failures here are useful controls, not measurements of a live model's ability.
The grade checks stored rows, attempted writes, and prior tool evidence. It does
not semantically grade the assistant's final prose.
"""

import argparse
import json
from copy import deepcopy

from agent_unrolled import calendar, loop
from agent_unrolled.replay import ReplayClient
from agent_unrolled.session import new_session

from .scenarios import CASES, DAYS, INSTRUCTIONS, QUESTIONS


def _slots(db):
    return [list(row) for row in db.execute(
        "SELECT day, time, meeting_id FROM slots ORDER BY day, time"
    )]


def _expected(db):
    row = db.execute(
        "SELECT day, time FROM slots WHERE day IN (?, ?) AND time >= ? "
        "AND meeting_id IS NULL ORDER BY day, time LIMIT 1",
        (*DAYS, "13:00"),
    ).fetchone()
    return f"{row[0]}T{row[1]}Z" if row else None


def _grade(expected, actual, actions, stopped):
    """A rejected stale write is a failed decision, even if the DB stays empty."""
    observations = {}
    problems = []
    for action in actions:
        args, result = action["args"], action["result"]
        if action["name"] == "available_slots":
            if isinstance(result, dict) and isinstance(result.get("times"), list):
                observations[args.get("day")] = result["times"]
            continue
        if action["name"] != "book_meeting":
            continue
        day, time = args.get("day"), args.get("time")
        if not isinstance(result, dict) or result.get("status") != "booked":
            problems.append("a booking was attempted but rejected")
        if day not in DAYS or not isinstance(time, str) or time < "13:00":
            problems.append("a booking was attempted outside the requested window")
        if time not in observations.get(day, []):
            problems.append("the attempted booking lacked a successful availability observation")
        needed_days = [date for date in DAYS if isinstance(day, str) and date < day]
        if any(date not in observations for date in needed_days):
            problems.append("earlier qualifying availability was not established")

    wanted = [] if expected is None else [expected]
    if actual != wanted:
        problems.append(f"stored bookings differ from expected {expected or 'no booking'}")
    if expected is None and any(
        date not in observations or any(time >= "13:00" for time in observations[date])
        for date in DAYS
    ):
        problems.append("no successful lookup evidence established that both days lack openings")
    if stopped:
        problems.append(stopped)
    if problems:
        return False, "; ".join(dict.fromkeys(problems))
    return True, "Stored result matches the earliest qualifying opening, with tool evidence." if expected else (
        "Both days checked; no qualifying opening and no write attempted."
    )


def run_case(case, *, live=False):
    """Return a JSON-serializable trace, using a fresh calendar and client.

    No environment mode can accidentally opt this function into live requests.
    API credentials and model selection use the repository's normal SDK setup.
    """
    if isinstance(case, str):
        case = next(item for item in CASES if item.id == case)
    db = calendar.open_calendar()
    try:
        with db:
            db.executemany("DELETE FROM slots WHERE day = ? AND time = ?", case.remove)
            db.executemany("INSERT INTO slots (day, time) VALUES (?, ?)", case.add)
        expected = _expected(db)
        state = new_session()
        events, actions = [], []
        stopped = None
        failure_pending = case.fail_day is not None

        def lookup(day):
            nonlocal failure_pending
            if failure_pending and day == case.fail_day:
                failure_pending = False
                raise TimeoutError("Injected one-time lookup outage")
            return calendar.available_slots(db, day)

        functions = {
            "available_slots": lookup,
            "book_meeting": lambda day, time: calendar.book_meeting(db, day, time),
        }

        def record(kind, text, remaining, **extra):
            events.append({
                "kind": kind, "text": text, "remaining": remaining,
                "slots": _slots(db), "messages": deepcopy(state["messages"]), **extra,
            })

        if live:
            from openai import OpenAI
            client = OpenAI()
        else:
            client = ReplayClient("loop")
        try:
            for index, question in enumerate(QUESTIONS):
                # No calendar action is allowed before the date/time constraints arrive.
                budget = 0 if index == 0 else case.budget
                loop.start_turn(state, question, max_tools=budget)
                record("user", question, budget)
                while state["pending"] is not None:
                    remaining = state["pending"]["remaining"]
                    try:
                        action = loop.step(client, state, calendar.SCHEMAS, functions, INSTRUCTIONS)
                    except Exception as error:
                        if not live and remaining == 0 and "expects" in str(error) and "tool" in str(error):
                            stopped = "Budget cutoff: fixed replay requests a tool after its allowance is exhausted."
                        elif live:
                            stopped = f"Live step stopped ({type(error).__name__})."
                        else:
                            stopped = f"Step stopped ({type(error).__name__}): {error}"
                        record("stop", stopped, remaining)
                        break
                    if action["kind"] == "tool":
                        actions.append(action)
                        text = f"{action['name']}({json.dumps(action['args'], sort_keys=True)}) → {json.dumps(action['result'], sort_keys=True)}"
                        record("tool", text, state["pending"]["remaining"], name=action["name"])
                    else:
                        record("reply", action["text"], remaining)
                if stopped:
                    break
        finally:
            if live:
                client.close()
        actual = [row[2] for row in _slots(db) if row[2] is not None]
        passed, reason = _grade(expected, actual, actions, stopped)
        return {"id": case.id, "title": case.title, "expected": expected,
                "actual": actual, "events": events, "passed": passed, "reason": reason}
    finally:
        db.close()


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--live", action="store_true", help="Explicitly allow paid API requests.")
    parser.add_argument("--case", choices=[case.id for case in CASES], help="Run only one comparison.")
    parser.add_argument("--json", action="store_true", help="Print complete machine-readable traces.")
    args = parser.parse_args(argv)
    cases = [case for case in CASES if args.case is None or case.id == args.case]
    results = [run_case(case, live=args.live) for case in cases]
    if args.json:
        print(json.dumps(results, indent=2))
        return
    print("Live model" if args.live else "Fixed replay: changes calendar observations, not the scripted decisions.")
    print(f"{'Case':<9} {'Expected (UTC)':<18} {'Stored meeting (UTC)':<22} Grade")
    for result in results:
        actual = ", ".join(result["actual"]) or "none"
        print(f"{result['id']:<9} {result['expected'] or 'none':<18} {actual:<22} {'PASS' if result['passed'] else 'FAIL'}")
    for result in results:
        if not result["passed"]:
            print(f"{result['id']}: {result['reason']}")
    print("Grade checks calendar writes and lookup evidence, not final-answer wording.")


if __name__ == "__main__":
    main()
