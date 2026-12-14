"""Can a booking be correct by accident? Compare the row with the decision.

The script books 13:30 even when the lookup times out. A result-only check
passes; the evidence check catches the ungrounded write. No model is graded.
"""

from experiments.evaluate import run_case

for case in ("default", "failure"):
    trace = run_case(case)
    row_matches = trace["actual"] == [trace["expected"]]
    print(case, "stored the right row:", row_matches, "| passed:", trace["passed"])
    print(trace["reason"])
    assert row_matches
    assert trace["passed"] == (case == "default")
