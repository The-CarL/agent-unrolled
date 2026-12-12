#!/usr/bin/env python3
"""Fit four classical models to the same 14 fictional training offers."""

from itertools import combinations
from math import dist
from statistics import linear_regression, mean

# Name, attendees, duration in minutes, accepted.
MEETINGS = [
    ("Jo", 2, 30, True), ("Planning", 3, 45, True), ("Research", 4, 60, True),
    ("Onboarding", 5, 45, True), ("Sync", 6, 60, True), ("Review", 8, 75, True),
    ("Budget", 8, 90, False), ("Strategy", 10, 90, True), ("Workshop", 12, 120, False),
    ("Staff", 10, 120, False), ("Prep", 2, 60, False), ("Demo", 4, 90, False),
    ("Handoff", 6, 90, False), ("Retro", 12, 90, True),
]

# These offers are evaluated after fitting. The models never train on them.
HELD_OUT = [
    ("Pilot", 3, 30, True), ("Design", 5, 70, True), ("Hiring", 7, 75, True),
    ("Expansion", 9, 85, True), ("Operations", 11, 100, False), ("Pairing", 2, 45, True),
    ("Staffing", 7, 95, False), ("Summit", 11, 115, False),
]


def impurity(rows):
    """Gini impurity times the number of observations in this node."""
    yes = sum(label for point, label in rows)
    return 2 * yes * (len(rows) - yes) / len(rows)


def fit_tree(rows, depth=2):
    majority = sum(label for point, label in rows) > len(rows) / 2
    if depth == 0:
        return majority
    best, best_split = impurity(rows), None
    for axis in (0, 1):
        values = sorted({point[axis] for point, label in rows})
        for low, high in zip(values, values[1:]):
            threshold = (low + high) / 2
            left = [row for row in rows if row[0][axis] <= threshold]
            right = [row for row in rows if row[0][axis] > threshold]
            score = impurity(left) + impurity(right)
            if score < best:
                best, best_split = score, (axis, threshold, left, right)
    if best_split is None:
        return majority
    axis, threshold, left, right = best_split
    return axis, threshold, fit_tree(left, depth - 1), fit_tree(right, depth - 1)


def classify(tree, point):
    while isinstance(tree, tuple):
        axis, threshold, left, right = tree
        tree = left if point[axis] <= threshold else right
    return tree


def scale(point):
    attendees, minutes = point
    return attendees / 4, minutes / 30


def dot(a, b):
    return sum(x * y for x, y in zip(a, b))


def fit_svm(points, labels, cost=2):
    """Fit a soft-margin linear SVM by updating a pair of dual weights at a time."""
    signs = [1 if accepted else -1 for accepted in labels]
    alpha = [0.0] * len(points)
    weights = [0.0, 0.0]
    for _ in range(1_000):
        largest = 0.0
        for i, j in combinations(range(len(points)), 2):
            # Move the pair together so sum(alpha * sign) stays zero.
            direction = -signs[i] * signs[j]
            delta = [signs[i] * (x - y) for x, y in zip(points[i], points[j])]
            curvature = dot(delta, delta)
            if not curvature:
                continue
            low, high = sorted((-alpha[j] * direction, (cost - alpha[j]) * direction))
            low, high = max(low, -alpha[i]), min(high, cost - alpha[i])
            step = (1 + direction - dot(weights, delta)) / curvature
            step = max(low, min(high, step))
            alpha[i] += step
            alpha[j] += direction * step
            weights = [w + step * d for w, d in zip(weights, delta)]
            largest = max(largest, abs(step))
        if largest < 1e-9:
            break
    # For fixed weights, the hinge loss is minimized between these two breakpoints.
    edges = sorted(sign - dot(weights, point) for sign, point in zip(signs, points))
    positive = sum(labels)
    bias = mean(edges[positive - 1 : positive + 1])
    return weights, bias


def k_means(points, k=3, *, trace=None):
    centers = [points[0]]
    while len(centers) < k:
        centers.append(max(points, key=lambda p: min(dist(p, c) for c in centers)))

    def assign(current):
        return [min(range(k), key=lambda i: dist(p, current[i])) for p in points]

    def record(current, labels):
        if trace is not None:
            trace.append(sum(dist(point, current[label]) ** 2 for point, label in zip(points, labels)))

    labels = assign(centers)
    record(centers, labels)
    while True:
        updated = []
        for i, center in enumerate(centers):
            group = [p for p, label in zip(points, labels) if label == i]
            updated.append(tuple(map(mean, zip(*group))) if group else center)
        record(updated, labels)
        next_labels = assign(updated)
        if next_labels == labels:
            return labels
        centers = updated
        labels = next_labels
        record(centers, labels)


def main():
    names, attendees, minutes, labels = zip(*MEETINGS)
    points = list(zip(attendees, minutes))
    scaled = list(map(scale, points))
    slope, intercept = linear_regression(attendees, minutes)
    print(f"Least squares: minutes = {intercept:.2f} + {slope:.2f} × attendees")
    print(f"7 attendees: {intercept + slope * 7:.2f} minutes")
    flat = mean(minutes)
    mean_error = mean(abs(flat - duration) for _, _, duration, _ in HELD_OUT)
    fit_error = mean(abs(intercept + slope * count - duration) for _, count, duration, _ in HELD_OUT)
    print(f"Held-out mean absolute error: training mean {mean_error:.2f} min; least squares {fit_error:.2f} min")

    probe = (9, 85)
    tree = fit_tree(list(zip(points, labels)))
    weights, bias = fit_svm(scaled, labels)
    score = dot(weights, scale(probe)) + bias
    print("9 attendees, 85 minutes:")
    print("  Depth-2 decision tree:", "accept" if classify(tree, probe) else "decline")
    print(f"  Linear SVM: {'accept' if score >= 0 else 'decline'} (score {score:.3f})")

    majority = sum(labels) > len(labels) / 2
    models = [
        ("Always accept" if majority else "Always decline", lambda point: majority),
        ("Depth-2 decision tree", lambda point: classify(tree, point)),
        ("Linear SVM", lambda point: dot(weights, scale(point)) + bias >= 0),
    ]
    for name, predict in models:
        missed = [name for name, count, duration, accepted in HELD_OUT if predict((count, duration)) != accepted]
        print(f"Held-out {name}: {len(HELD_OUT) - len(missed)}/{len(HELD_OUT)} correct. Missed: {', '.join(missed)}")

    for title, features in [("raw", points), ("scaled", scaled)]:
        trace = []
        clusters = k_means(features, trace=trace)
        sizes = [clusters.count(i) for i in range(3)]
        strategy = 1 + clusters[names.index("Strategy")]
        print(f"K-means ({title}): sizes {sizes}, Strategy in group {strategy}")
        print("  Inertia:", " → ".join(f"{value:,.3f}" for value in trace))


if __name__ == "__main__":
    main()
