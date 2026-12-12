"""Simulate peers exchanging meeting constraints on a small fixed network."""

NEIGHBORS = {"organizer": ["Jo"], "Jo": ["organizer", "room"], "room": ["Jo"]}
AVAILABILITY = {
    "organizer": {"13:30", "15:00"},
    "Jo": {"13:30", "15:00", "16:00"},
    "room": {"15:00", "16:00"},
}


def exchange(availability, neighbors):
    """Every peer reads only its own and its neighbors' previous candidates."""
    return {
        peer: slots.intersection(*(availability[neighbor] for neighbor in neighbors[peer]))
        for peer, slots in availability.items()
    }


def main():
    candidates = AVAILABILITY
    print("June 8, 2027 · 30-minute start times in UTC")
    for round_number in range(3):
        snapshot = {peer: sorted(slots) for peer, slots in candidates.items()}
        print(f"Round {round_number}: {snapshot}")
        if round_number < 2:
            candidates = exchange(candidates, NEIGHBORS)


if __name__ == "__main__":
    main()
