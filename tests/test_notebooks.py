"""Run every notebook's code in replay mode, independent of saved outputs."""

import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest


ROOT = Path(__file__).resolve().parents[1]
RUNNER = r'''
import json
from pathlib import Path
import sys
from unittest.mock import patch

from IPython.core.interactiveshell import InteractiveShell

path = Path(sys.argv[1])
notebook = json.loads(path.read_text(encoding="utf-8"))
shell = InteractiveShell(user_ns={"__name__": "__main__"})
with patch("socket.socket.connect", side_effect=AssertionError("Replay must not use the network")), \
     patch("socket.create_connection", side_effect=AssertionError("Replay must not use the network")), \
     patch("builtins.input", side_effect=AssertionError("Run All must not require input")):
    for index, cell in enumerate(notebook["cells"]):
        if cell["cell_type"] != "code":
            continue
        result = shell.run_cell("".join(cell["source"]), store_history=False, silent=True)
        if not result.success:
            raise RuntimeError(f"{path.name}: cell {index} failed") from (
                result.error_before_exec or result.error_in_exec
            )
'''


class NotebookReplayTests(unittest.TestCase):
    def test_all_notebooks_run_independently_offline(self):
        notebooks = sorted((ROOT / "notebooks").glob("*.ipynb"))
        self.assertTrue(notebooks, "No walkthrough notebooks found")
        env = os.environ.copy()
        env["AGENT_UNROLLED_MODE"] = "replay"
        env.pop("OPENAI_API_KEY", None)
        # Absolute paths also work when tests use an externally supplied PYTHONPATH.
        env["PYTHONPATH"] = os.pathsep.join(dict.fromkeys(
            [str(ROOT)] + [str(Path(entry or os.getcwd()).resolve()) for entry in sys.path]
        ))
        for path in notebooks:
            with self.subTest(notebook=path.name), tempfile.TemporaryDirectory() as directory:
                # Separate processes give each notebook a fresh interpreter and globals.
                result = subprocess.run(
                    [sys.executable, "-c", RUNNER, str(path)], cwd=directory, env=env,
                    capture_output=True, text=True, timeout=90,
                )
                self.assertEqual(result.returncode, 0, result.stdout + result.stderr)


if __name__ == "__main__":
    unittest.main()
