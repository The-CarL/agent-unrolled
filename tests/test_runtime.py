import json
import unittest
from contextlib import closing
from pathlib import Path
from tempfile import TemporaryDirectory
from types import SimpleNamespace
from unittest.mock import Mock

from openai.types.responses import Response

from agent_unrolled.calendar import bookings, open_calendar
from agent_unrolled.examples import BOOK, CHECK, DAYS
from agent_unrolled.loop import start_turn, step
from agent_unrolled.meeting import advance, booking_tools
from agent_unrolled.model import Trace
from agent_unrolled.replay import ReplayClient
from agent_unrolled.session import compact_history, load_session, new_session, save_session


class RuntimeTests(unittest.TestCase):
    def setUp(self):
        self.db = open_calendar()
        self.addCleanup(self.db.close)
        self.client = Trace(ReplayClient())
        self.state = new_session()

    def test_book_requires_permission_and_remaining_budget(self):
        for approved, budget in [(False, 4), (True, 2), (True, 0)]:
            with self.subTest(approved=approved, budget=budget):
                state = new_session()
                start_turn(state, BOOK, max_tools=budget)
                client = Trace(ReplayClient())
                while state["pending"]:
                    event = advance(client, state, self.db, approved=approved)
                self.assertEqual(bookings(self.db), [])
                self.assertEqual(event["budget_exhausted"], budget <= 2)
                if not approved:
                    for request in client.requests:
                        self.assertNotIn("book_meeting", [t["name"] for t in request["tools"]])
                else:
                    self.assertNotIn("tools", client.requests[-1])

    def test_unoffered_write_is_rejected_before_dispatch(self):
        call = SimpleNamespace(type="function_call", name="book_meeting", to_dict=Mock())
        fake = Mock()
        fake.responses.create.return_value = SimpleNamespace(status="completed", output=[call])
        book = Mock()
        start_turn(self.state, BOOK)
        with self.assertRaises(RuntimeError):
            step(fake, self.state, [], {"book_meeting": book}, "")
        book.assert_not_called()
        self.assertEqual(len(self.state["messages"]), 1)

    def test_booking_window_is_enforced_by_callback(self):
        _, functions = booking_tools(self.db, "abc", True)
        self.assertIn("error", functions["book_meeting"](DAYS[0], "12:00"))
        self.assertEqual(bookings(self.db), [])

    def test_snapshot_resume_at_each_boundary(self):
        for pause in range(5):
            with self.subTest(pause=pause), TemporaryDirectory() as root:
                path = Path(root) / "calendar.sqlite"
                checkpoint = Path(root) / "state.json"
                state = new_session()
                start_turn(state, BOOK)
                with closing(open_calendar(path)) as db:
                    for _ in range(pause):
                        advance(self.client, state, db, approved=True)
                    save_session(state, checkpoint)
                restored = load_session(checkpoint)
                self.assertEqual(state, restored)
                fresh = Trace(ReplayClient())
                with closing(open_calendar(path)) as db:
                    while restored["pending"]:
                        advance(fresh, restored, db, approved=True)
                    self.assertEqual(bookings(db), [(DAYS[1], "13:30")])
                self.assertEqual(len(fresh.requests), 4 - pause)
                if fresh.requests:
                    self.assertEqual(fresh.requests[0]["input"], state["messages"])
                calls = [i["name"] for i in restored["messages"] if i.get("type") == "function_call"]
                self.assertEqual(calls, ["available_slots", "available_slots", "book_meeting"])

    def test_refusal_is_returned_to_the_user(self):
        reply = ReplayClient().create(model="offline", input="What is the capital of France?")
        data = reply.to_dict()
        data["output"][0]["content"] = [{"type": "refusal", "refusal": "I cannot do that."}]
        client = Mock()
        client.responses.create.return_value = Response.model_validate(data)
        start_turn(self.state, BOOK)
        event = step(client, self.state, [], {}, "")
        self.assertEqual((event["kind"], event["text"]), ("refusal", "I cannot do that."))
        self.assertIsNone(self.state["pending"])

    def test_recheck_survives_compaction_and_active_turn_is_sent_whole(self):
        for _ in range(2):
            start_turn(self.state, CHECK)
            while self.state["pending"]:
                advance(self.client, self.state, self.db, compact=True)
        record = self.state["messages"]
        self.assertEqual(compact_history(record), record)
        pair = record[1:3]
        duplicate = [dict(i, call_id="repeat") for i in pair]
        record[3:3] = duplicate
        full = json.loads(json.dumps(record))
        start_turn(self.state, CHECK)
        advance(self.client, self.state, self.db, compact=True)
        advance(self.client, self.state, self.db, compact=True)
        sent = self.client.requests[-1]["input"]
        self.assertEqual(sent, full[:3] + full[5:] + record[-4:-1])
        self.assertEqual(record[:len(full)], full)
