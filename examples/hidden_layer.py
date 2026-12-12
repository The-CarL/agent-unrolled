"""Train a tiny neural network on four synthetic availability labels."""

import math
import random

EXAMPLES = [((0, 0), 0), ((0, 1), 1), ((1, 0), 1), ((1, 1), 0)]


def sigmoid(value):
    return 1.0 / (1.0 + math.exp(-value))


def activate(features, weights):
    return sigmoid(sum(value * weight for value, weight in zip((*features, 1.0), weights)))


def forward(inputs, hidden_weights, output_weights):
    hidden = [activate(inputs, weights) for weights in hidden_weights]
    return hidden, activate(hidden, output_weights)


def train(epochs=4_000, rate=0.5):
    rng = random.Random(7)
    hidden_weights = [[rng.uniform(-1, 1) for _ in range(3)] for _ in range(3)]
    output_weights = [rng.uniform(-1, 1) for _ in range(4)]

    for _ in range(epochs):
        for inputs, target in EXAMPLES:
            hidden, prediction = forward(inputs, hidden_weights, output_weights)
            # For sigmoid with binary cross-entropy, this is the logit gradient.
            error = prediction - target
            hidden_errors = [
                error * weight * value * (1 - value)
                for weight, value in zip(output_weights, hidden)
            ]
            for i, value in enumerate((*hidden, 1.0)):
                output_weights[i] -= rate * error * value
            for weights, hidden_error in zip(hidden_weights, hidden_errors):
                for i, value in enumerate((*inputs, 1.0)):
                    weights[i] -= rate * hidden_error * value

    return hidden_weights, output_weights


def main():
    weights = train()
    print("Host free · Jo free → learned score for exactly one being free")
    for inputs, target in EXAMPLES:
        _, prediction = forward(inputs, *weights)
        print(f"{inputs[0]} · {inputs[1]} → {prediction:.3f} (label {target})")


if __name__ == "__main__":
    main()
