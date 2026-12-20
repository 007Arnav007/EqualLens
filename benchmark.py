"""Synthetic regression suite, not a study of students or OCR accuracy."""

import random
from collections import Counter
from engine import Item, audit


def benchmark():
    rng = random.Random(21)
    totals = Counter()
    errors = Counter()
    questions = [
        ("percent", "What is the percentage change?", "The percentage change is {}."),
        ("sum", "Find the total number of units.", "The total is {}."),
        ("mean", "Calculate the average.", "The mean is {}."),
        ("max", "Which month had the highest value?", "{} had the highest value."),
        ("min", "Which month had the lowest value?", "{} was lowest."),
        ("difference", "Find the absolute difference.", "The difference is {}."),
    ]
    for i in range(100):
        op, q, leak = questions[i % len(questions)]
        a, b = rng.sample(range(1, 110), 2)
        data = dict(
            question=q,
            unit="units",
            rows=[dict(label="Jan", value=a), dict(label="Feb", value=b)],
        )
        pair = f"Jan: {a} units; Feb: {b} units."
        ans = audit(Item(**data, description=pair))["answer"]
        for status, desc in [
            ("pass", pair),
            ("missing", "Jan: %d units" % a),
            ("conflict", f"Jan: {a + 1} units; Feb: {b} units."),
            ("leak", leak.format(ans)),
        ]:
            r = audit(Item(**data, description=desc))
            totals[status] += 1
            if r["status"] != status or r["operation"] != op:
                errors[(status, r["status"], op, r["operation"])] += 1
    print("Synthetic descriptions:", dict(totals), "errors:", dict(errors))
    return errors


if __name__ == "__main__":
    benchmark()
