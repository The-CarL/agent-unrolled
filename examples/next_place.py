#!/usr/bin/env python3
"""Predict Paris or Rome from a four-word prompt using one learned attention head."""

import math
from collections import defaultdict


def examples(days):
    return [
        (["Meet", name, day, "in"], label)
        for name, label in [("Jo", 1), ("Sam", 0)]
        for day in days
    ]


TRAIN = examples(["Monday", "Tuesday", "Wednesday"])
TEST = examples(["Thursday", "Friday"])


def predict(tokens, keys, values):
    scores = [keys.get(token, 0.0) for token in tokens]  # Fixed scalar query = 1.
    peak = max(scores)
    exps = [math.exp(score - peak) for score in scores]
    total = sum(exps)
    attention = [weight / total for weight in exps]
    logit = sum(a * values.get(token, 0.0) for token, a in zip(tokens, attention))
    probability = 1 / (1 + math.exp(-logit))
    return attention, logit, probability


def train(epochs=60):
    keys, values = defaultdict(float), defaultdict(float)
    for _ in range(epochs):
        dk, dv = defaultdict(float), defaultdict(float)
        for tokens, label in TRAIN:
            attention, logit, probability = predict(tokens, keys, values)
            error = probability - label
            for token, a in zip(tokens, attention):
                dv[token] += error * a
                dk[token] += error * a * (values[token] - logit)

        for token in dv:
            keys[token] -= 1.5 * dk[token] / len(TRAIN)
            values[token] -= 1.5 * dv[token] / len(TRAIN)
    return keys, values


def report(name, probabilities):
    correct = 0
    loss = 0.0
    for probability, (_, label) in zip(probabilities, TEST):
        correct += (probability >= 0.5) == label  # Choose Paris on a tie.
        loss -= math.log(probability) if label else math.log1p(-probability)
    print(f"{name}: {correct}/{len(TEST)} correct, mean loss {loss / len(TEST):.4f} nats")


def main():
    keys, values = train()
    # All training examples end in "in". Its two possible continuations tie.
    paris_after_in = sum(label for _, label in TRAIN) / len(TRAIN)
    report("Bigram", [paris_after_in] * len(TEST))
    report("Attention", [predict(tokens, keys, values)[2] for tokens, _ in TEST])

    tokens, _ = TEST[0]
    attention, logit, probability = predict(tokens, keys, values)
    print("Held-out prompt:", " ".join(tokens))
    for token, weight in zip(tokens, attention):
        print(f"  {token:<8} attention {weight:.2%}")
    print(f"Logit {logit:.4f}, P(Paris) {probability:.2%}")


if __name__ == "__main__":
    main()
