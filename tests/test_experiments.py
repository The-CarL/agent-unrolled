import json
import os
import unittest
from types import SimpleNamespace
from unittest.mock import Mock, patch

from agent_unrolled.replay import ReplayClient
from experiments.evaluate import run_case
from experiments.scenarios import CASES


class ExperimentTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        # A live environment setting must not turn offline experiments into API calls.
        with patch.dict(os.environ, {"AGENT_UNROLLED_MODE": "live"}):
            cls.results = {case.id: run_case(case) for case in CASES}

    def test_calendar_changes_have_distinct_expected_answers(self):
        self.assertEqual(
            [self.results[name]["expected"] for name in ("default", "earlier", "removed", "none")],
            ["2027-06-08T13:30Z", "2027-06-07T13:30Z", "2027-06-08T15:00Z", None],
        )
        self.assertEqual([name for name, result in self.results.items() if result["passed"]], ["default"])

    def test_rejected_booking_does_not_pass_empty_calendar_case(self):
        result = self.results["none"]
        self.assertEqual(result["actual"], [])
        self.assertIn("attempted but rejected", result["reason"])
        self.assertIn("couldn't confirm", result["events"][-1]["text"])

    def test_failure_does_not_mistake_lucky_write_for_grounded_decision(self):
        result = self.results["failure"]
        self.assertEqual(result["actual"], [result["expected"]])
        self.assertIn("lacked a successful availability observation", result["reason"])
        tools = [event for event in result["events"] if event["kind"] == "tool"]
        self.assertIn("TimeoutError", tools[1]["text"])

    def test_budget_stops_without_a_booking_or_invented_reply(self):
        result = self.results["budget"]
        self.assertEqual(result["actual"], [])
        self.assertEqual(result["events"][-1]["kind"], "stop")
        self.assertEqual(result["events"][-1]["remaining"], 0)
        self.assertIn("Budget cutoff", result["reason"])
        self.assertNotIn("book_meeting", [event.get("name") for event in result["events"]])

    def test_snapshots_capture_actual_writes_and_complete_paired_messages(self):
        result = self.results["default"]
        json.dumps(result, allow_nan=False)
        self.assertTrue(all(row[2] is None for row in result["events"][0]["slots"]))
        booking = next(event for event in result["events"] if event.get("name") == "book_meeting")
        self.assertIn(["2027-06-08", "13:30", result["expected"]], booking["slots"])
        messages = booking["messages"]
        self.assertEqual(messages[-1]["type"], "function_call_output")
        self.assertEqual(messages[-2]["call_id"], messages[-1]["call_id"])
        self.assertEqual(len([event for event in result["events"] if event["kind"] == "user"]), 2)

    def test_runs_do_not_share_calendar_state(self):
        self.assertEqual(run_case("default"), self.results["default"])

    def test_explicit_live_branch_guards_first_turn_without_network(self):
        create = Mock(wraps=ReplayClient("loop").responses.create)
        client = SimpleNamespace(responses=SimpleNamespace(create=create), close=Mock())
        with patch("openai.OpenAI", return_value=client) as factory:
            result = run_case("default", live=True)
        factory.assert_called_once_with()
        client.close.assert_called_once_with()
        self.assertNotIn("tools", create.call_args_list[0].kwargs)
        self.assertEqual(len(create.call_args_list[1].kwargs["tools"]), 2)
        self.assertTrue(result["passed"])


if __name__ == "__main__":
    unittest.main()
