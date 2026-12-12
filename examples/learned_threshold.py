"""Fit a one-feature classifier to synthetic meeting choices."""

TRAINING = [(9, False), (11, False), (12, False), (13, True), (15, True)]
HELD_OUT = [(10, False), (14, True), (17, True)]


def predict(hour, cutoff):
    return hour >= cutoff


def mistakes(cutoff):
    return sum(predict(hour, cutoff) != accepted for hour, accepted in TRAINING)


def main():
    cutoff = min(range(24), key=mistakes)
    print(f"Learned cutoff: {cutoff:02d}:00 UTC")
    print(f"Training mistakes: {mistakes(cutoff)} of {len(TRAINING)}")
    for hour, accepted in HELD_OUT:
        print(f"Held-out {hour:02d}:00: predicted {predict(hour, cutoff)}, label {accepted}")


if __name__ == "__main__":
    main()
