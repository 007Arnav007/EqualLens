"""Portable linear classifier. No pickle loading or startup training."""

import json, re
from pathlib import Path

model = json.loads(
    (Path(__file__).parent / "web/model.js")
    .read_text(encoding="utf8")
    .split("=", 1)[1]
    .strip()
    .rstrip(";")
)


def rank(text):
    words = set(re.findall("[a-z]+", text.lower()))
    active = [i for i, t in enumerate(model["vocab"]) if t in words]
    scores = sorted(
        (
            (b + sum(w[i] for i in active), label)
            for label, b, w in zip(model["classes"], model["bias"], model["weights"])
        ),
        reverse=True,
    )
    return scores[0][1], round(scores[0][0] - scores[1][0], 3)


def predict(q):
    label, margin = rank(q)
    cues = {
        "min": r"lowest|least|fewest|smallest|minimum",
        "max": r"highest|most|largest|maximum|greatest|peak",
        "sum": r"total|sum|altogether",
        "mean": r"average|mean",
        "percent": r"percent(?:age)?",
        "difference": r"difference|subtract",
    }
    explicit = [k for k, p in cues.items() if re.search(r"\b(" + p + r")\b", q.lower())]
    if (
        re.search(
            r"\b(at least|at most|median|ratio|fraction|standard deviation|mode|how many.*more than \d+)\b",
            q.lower(),
        )
        or len(explicit) > 1
    ):
        return "review"
    if explicit:
        return explicit[0]
    return label if margin >= 1.5 else "review"
