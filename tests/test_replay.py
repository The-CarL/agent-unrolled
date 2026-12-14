import json
import unittest

from agent_unrolled.calendar import SCHEMAS
from agent_unrolled.examples import DAYS, FIND, WINDOW, conversation
from agent_unrolled.model import MODEL, Trace
from agent_unrolled.replay import ReplayClient


class ReplayTests(unittest.TestCase):
    def setUp(self):
        self.client = Trace(ReplayClient())

    def ask(self, history, tools=None):
        return self.client.responses.create(model=MODEL, input=history, tools=tools)

    def after_first_lookup(self, *times):
        history = conversation()
        call, = self.ask(history, SCHEMAS[:1]).output
        self.assertEqual(call.name, "available_slots")
        self.assertEqual(json.loads(call.arguments)["day"], DAYS[0])
        history.append(call.to_dict(exclude_none=True))
        history.append({
            "type": "function_call_output",
            "call_id": call.call_id,
            "output": json.dumps({"day": DAYS[0], "times": times}),
        })
        return history

    def test_only_supplied_history_carries_the_meeting_details(self):
        self.ask(FIND)
        self.assertNotIn("Jo", self.ask(WINDOW).output_text)
        self.assertIn("Jo", self.ask(conversation()).output_text)

    def test_missing_or_unrecognized_goal_fails_clearly(self):
        for prompt in ([], "Find a train to Tokyo."):
            with self.subTest(prompt=prompt), self.assertRaises(ValueError):
                self.ask(prompt)

    def test_rejects_missing_or_mismatched_results(self):
        history = self.after_first_lookup("12:00")
        for change in (None, {"call_id": "unrelated"},
                       {"output": json.dumps({"day": DAYS[1], "times": []})}):
            with self.subTest(change=change):
                items = history[:-1]
                if change:
                    items.append(history[-1] | change)
                with self.assertRaises(ValueError):
                    self.ask(items, SCHEMAS[:1])

    def test_an_earlier_opening_changes_the_next_action(self):
        late = self.ask(self.after_first_lookup("12:00"), SCHEMAS[:1])
        call, = late.output
        self.assertEqual(call.name, "available_slots")
        self.assertEqual(json.loads(call.arguments)["day"], DAYS[1])

        early = self.ask(self.after_first_lookup("12:00", "14:00"), SCHEMAS[:1])
        self.assertEqual(early.output[0].type, "message")
        self.assertIn(DAYS[0], early.output_text)
        self.assertIn("14:00", early.output_text)

    def test_trace_keeps_a_snapshot_of_the_input(self):
        history = conversation()
        self.ask(history)
        history[0]["content"] = "new goal"
        history.clear()
        self.assertEqual(self.client.requests[0]["input"], conversation())
