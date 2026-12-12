#!/usr/bin/env python3
"""Compare word counts, recurrent memory and one row of attention on tiny inputs."""

import math
import re
from collections import Counter


def compare_orders():
    for sentence in ("Cancel lunch, book dinner", "Book lunch, cancel dinner"):
        words = re.findall(r"\w+", sentence.lower())
        print(sentence)
        print("  Counts:", dict(sorted(Counter(words).items())))
        print("  Adjacent pairs:", list(zip(words, words[1:])))


def retention(gap):
    """Start with a cue of 1. Each neutral token supplies zero new input."""
    hidden = cell = 1.0
    for _ in range(gap):
        hidden = 0.60 * hidden  # Linear recurrent state.
        cell = 0.98 * cell      # LSTM cell with a fixed forget gate and zero write.
    return hidden, cell


TOKENS = ["Book", "dinner", "with", "Jo", "Friday"]
QUERIES = [(1, 0), (0, 2), (0, 1), (0, 2), (2, 0)]
KEYS = [(1, 0), (1, 1), (0, 0), (0, 2), (2, 0)]
VALUES = [1, 2, 0, 3, 4]


def attention(position, causal):
    """Compute scaled dot-product attention with hand-picked query, key and value vectors."""
    query = QUERIES[position]
    scores = [sum(q * k for q, k in zip(query, key)) / math.sqrt(len(query)) for key in KEYS]
    if causal:
        for index in range(position + 1, len(scores)):
            scores[index] = -math.inf
    peak = max(scores)
    exps = [math.exp(score - peak) for score in scores]
    total = sum(exps)
    weights = [value / total for value in exps]
    output = sum(weight * value for weight, value in zip(weights, VALUES))
    return weights, output


def main():
    compare_orders()
    gap = 6
    hidden, cell = retention(gap)
    print(f"After {gap} neutral tokens: recurrent state {hidden:.6f}, LSTM cell {cell:.6f}")
    position = TOKENS.index("dinner")
    print(f"Attention from {TOKENS[position]!r} to {TOKENS}:")
    for label, causal in [("Full", False), ("Causal", True)]:
        weights, value = attention(position, causal)
        percentages = ", ".join(f"{w:.2%}" for w in weights)
        print(f"  {label}: [{percentages}] → weighted value {value:.4f}")


if __name__ == "__main__":
    main()
