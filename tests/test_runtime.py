"""Test observable calendar, budget, recovery, and context guarantees."""

import copy
import json
import tempfile
import unittest
from functools import partial
from pathlib import Path
from unittest.mock import Mock

from openai.types.responses import Response

from agent_unrolled.calendar import SCHEMAS, available_slots, book_meeting, open_calendar
from agent_unrolled.loop import start_turn, step
from agent_unrolled.replay import ReplayClient
from agent_unrolled.session import compact_history, load_session, new_session, save_session


def call(call_id, name="available_slots", **args):
    return {"type": "function_call", "call_id": call_id, "name": name,
            "arguments": json.dumps(args)}


def observation(request, result):
    return [request, {"type": "function_call_output", "call_id": request["call_id"],
                      "output": json.dumps(result)}]


def response(*items):
    return Response.model_validate({
        "id": "response-test", "object": "response", "created_at": 0,
        "model": "test-model", "status": "completed", "output": list(items),
        "parallel_tool_calls": False, "tool_choice": "auto", "tools": [],
    })


def answer():
    return response({"id": "message-test", "type": "message", "role": "assistant",
                     "status": "completed", "content": [
                         {"type": "output_text", "text": "Done.", "annotations": []}
                     ]})


def client_with(*responses):
    client = Mock()
    client.responses.create.side_effect = responses
    return client


class RuntimeTests(unittest.TestCase):
    def setUp(self):
        self.db = open_calendar()
        self.addCleanup(self.db.close)
        self.functions = {
            "available_slots": partial(available_slots, self.db),
            "book_meeting": partial(book_meeting, self.db),
        }

    def test_budget_is_consumed_and_next_request_has_no_tools(self):
        state = new_session()
        start_turn(state, "Check June 8.", max_tools=1)
        client = client_with(response(call("read", day="2027-06-08")), answer())
        step(client, state, SCHEMAS, self.functions, "Check availability.")
        self.assertEqual(state["pending"]["remaining"], 0)
        event = step(client, state, SCHEMAS, self.functions, "Check availability.")
        self.assertFalse(client.responses.create.call_args.kwargs.get("tools"))
        self.assertEqual(event["kind"], "reply")
        self.assertIsNone(state["pending"])

    def test_tool_request_after_budget_exhaustion_cannot_write(self):
        state = new_session()
        start_turn(state, "No tools left.", max_tools=0)
        before = copy.deepcopy(state)
        booking = Mock()
        client = client_with(response(call("book", "book_meeting", day="2027-06-08", time="13:30")))
        with self.assertRaises(RuntimeError):
            step(client, state, SCHEMAS, {"book_meeting": booking}, "Book a meeting.")
        booking.assert_not_called()
        self.assertEqual(state, before)

    def test_failed_callback_returns_paired_error_and_consumes_budget(self):
        state = new_session()
        start_turn(state, "Check availability.", max_tools=1)
        client = client_with(response(call("failed-read", day="2027-06-08")))
        event = step(client, state, SCHEMAS,
                     {"available_slots": Mock(side_effect=OSError("unavailable"))}, "")
        self.assertIn("error", event["result"])
        self.assertEqual(state["pending"]["remaining"], 0)
        request, result = state["messages"][-2:]
        self.assertEqual(request["call_id"], result["call_id"])
        self.assertIn("error", json.loads(result["output"]))

    def test_checkpoint_resume_preserves_budget_and_same_slot_retry(self):
        # This is a completed-step restart, not an exactly-once crash guarantee.
        with tempfile.TemporaryDirectory() as directory:
            calendar_path = Path(directory) / "calendar.sqlite"
            checkpoint = Path(directory) / "session.json"
            db = open_calendar(calendar_path)
            try:
                functions = {"available_slots": partial(available_slots, db),
                             "book_meeting": partial(book_meeting, db)}
                state = new_session()
                start_turn(state, "Book the earliest June 7/8 slot after 13:00 UTC.", max_tools=4)
                client = ReplayClient("resume")
                for _ in range(2):
                    step(client, state, SCHEMAS, functions, "")
                save_session(state, checkpoint)
            finally:
                db.close()
            restored = load_session(checkpoint)
            self.assertEqual(restored, state)
            self.assertEqual(restored["pending"]["remaining"], 2)
            db = open_calendar(calendar_path)
            try:
                functions = {"available_slots": partial(available_slots, db),
                             "book_meeting": partial(book_meeting, db)}
                client = ReplayClient("resume_after_two")
                receipt = step(client, restored, SCHEMAS, functions, "")["result"]
                self.assertEqual(restored["pending"]["remaining"], 1)
                self.assertEqual(step(client, restored, SCHEMAS, functions, "")["kind"], "reply")
                save_session(restored, checkpoint)
                self.assertIsNone(load_session(checkpoint)["pending"])
                self.assertEqual(book_meeting(db, "2027-06-08", "13:30"), receipt)
                self.assertEqual(db.execute("SELECT COUNT(*) FROM slots WHERE meeting_id IS NOT NULL").fetchone()[0], 1)
                self.assertNotIn("13:30", available_slots(db, "2027-06-08")["times"])
            finally:
                db.close()

    def test_compacted_input_preserves_active_turn_and_full_checkpoint(self):
        read = {"day": "2027-06-08", "times": ["13:30", "15:00"]}
        state = new_session()
        state["messages"] = [
            {"role": "user", "content": "Check June 8."},
            *observation(call("first", day="2027-06-08"), read),
            *observation(call("repeat", day="2027-06-08"), read),
            {"role": "assistant", "content": "Two slots are available."},
        ]
        start_turn(state, "Check again before booking.")
        active = state["pending"]["start"]
        state["messages"].extend(observation(call("fresh", day="2027-06-08"), read))
        original = copy.deepcopy(state["messages"])
        client = client_with(answer())
        step(client, state, SCHEMAS, self.functions, "", compact=True)
        sent = client.responses.create.call_args.kwargs["input"]
        self.assertLess(len(sent), len(original))
        self.assertEqual(sent[-len(original[active:]):], original[active:])
        self.assertEqual(state["messages"][:len(original)], original)


class CompactionTests(unittest.TestCase):
    def setUp(self):
        self.db = open_calendar()
        self.addCleanup(self.db.close)

    def read(self, call_id, day="2027-06-08"):
        return observation(call(call_id, day=day), available_slots(self.db, day))

    def assert_paired(self, messages):
        calls = [item["call_id"] for item in messages if item.get("type") == "function_call"]
        outputs = [item["call_id"] for item in messages if item.get("type") == "function_call_output"]
        self.assertEqual(calls, outputs)
        return calls

    def test_same_turn_duplicate_removed_as_a_pair_without_mutating_history(self):
        first, duplicate = self.read("first"), self.read("duplicate")
        history = [{"role": "user", "content": "Check availability."}, *first, *duplicate]
        original = copy.deepcopy(history)
        smaller = compact_history(history)
        self.assertEqual(self.assert_paired(smaller), ["first"])
        self.assertEqual(history, original)

    def test_new_user_turn_keeps_unchanged_recheck(self):
        history = [
            {"role": "user", "content": "What is available?"}, *self.read("first"),
            {"role": "assistant", "content": "There are two openings."},
            {"role": "user", "content": "Please check again now."}, *self.read("recheck"),
        ]
        self.assertEqual(compact_history(history), history)
        self.assertEqual(self.assert_paired(compact_history(history)), ["first", "recheck"])

    def test_writes_retries_and_first_post_write_observation_are_kept(self):
        history = self.read("before", "2027-06-07")
        for call_id in ("book", "retry"):
            args = {"day": "2027-06-08", "time": "13:30"}
            history.extend(observation(call(call_id, "book_meeting", **args), book_meeting(self.db, **args)))
        history.extend(self.read("after", "2027-06-07"))
        smaller = compact_history(history)
        self.assertEqual(smaller, history)
        self.assertEqual(self.assert_paired(smaller), ["before", "book", "retry", "after"])

    def test_changed_observation_preserves_fresh_reads_of_other_days(self):
        history = self.read("day7", "2027-06-07") + self.read("day8")
        # Another actor changes the calendar without adding to this transcript.
        book_meeting(self.db, "2027-06-08", "13:30")
        history.extend(self.read("changed8"))
        history.extend(self.read("fresh7", "2027-06-07"))
        self.assertEqual(compact_history(history), history)


if __name__ == "__main__":
    unittest.main()
