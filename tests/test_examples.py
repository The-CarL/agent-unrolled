"""Keep the standalone lessons and the browser's saved data runnable offline."""

import io
import os
from contextlib import redirect_stdout
from pathlib import Path
import runpy
import unittest
from unittest.mock import patch

from experiments.export import OUTPUT, build


ROOT = Path(__file__).resolve().parents[1]


class ExampleTests(unittest.TestCase):
    @patch.dict(os.environ, AGENT_UNROLLED_MODE="replay")
    @patch("socket.socket.connect", side_effect=AssertionError("Unexpected network request"))
    def test_examples(self, _connect):
        for path in [ROOT / "agent.py", *sorted((ROOT / "labs").glob("*.py"))]:
            with self.subTest(example=path.name), redirect_stdout(io.StringIO()) as output:
                runpy.run_path(str(path), run_name="__main__")
                if path.name == "agent.py":
                    self.assertIn("Stored: [('2027-06-08T13:30Z',)]", output.getvalue())

    def test_viewer_matches_current_replays_and_source(self):
        self.assertTrue(OUTPUT.read_text(encoding="utf-8") == build(),
                        "Rebuild viewer data with python -m experiments.export")
