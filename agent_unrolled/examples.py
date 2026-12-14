"""Shared sample inputs. Dates are ISO strings, times are UTC."""
FIND = "Find 30 minutes with Jo."
ASK = "Which days and times work for you?"
WINDOW = "June 7 or 8, 2027, at or after 13:00 UTC. Pick the earliest."
BOOK = "Book 30 minutes with Jo. " + WINDOW
CHECK = "Check June 8, 2027 again. What is still free?"
DAYS = ("2027-06-07", "2027-06-08")


def conversation():
    return [
        {"role": "user", "content": FIND},
        {"role": "assistant", "content": ASK},
        {"role": "user", "content": WINDOW},
    ]


def sample_input(*lines):
    """Feed the same prompts through the interactive loop on Run All."""
    turns = iter(lines)

    def read(prompt):
        line = next(turns, "/exit")
        print(prompt + line)
        return line

    return read
