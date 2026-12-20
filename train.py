"""Reproducible operation classifier. See MODEL.md for data and scope."""

from pathlib import Path
import json, random, re, sys
from collections import Counter
from sklearn.feature_extraction.text import CountVectorizer
from sklearn.linear_model import SGDClassifier
from sklearn.metrics import classification_report, confusion_matrix
import numpy as np

phrases = {
    "percent": "percentage change|percent rise|growth rate in percent|percentage increase|relative change|percentage decline|percent decrease|percent growth|percentage growth|percentage drop",
    "difference": "difference between|absolute difference in|gap between|how many more|how much less|how many fewer|how much more|subtract the values for|how far apart are|how many less",
    "mean": "mean of|average of|arithmetic mean for|on average how many|mean value of|typical value using the average of|average across|mean across|average number of|average amount of",
    "sum": "total of|combined number of|how many altogether for|sum of|add up|combined total for|how many in all for|grand total of|add together|total amount of",
    "max": "which recorded the most|highest|maximum|largest|greatest|which leads in|top category by|most|which peaked in|biggest",
    "min": "which recorded the least|lowest|minimum|smallest|fewest|least|which trails in|bottom category by|which had the fewest|which has the smallest",
    "review": "median of|mode of|range of|ratio of|fraction of|how long until|probability of|predict the next|why did|what caused|how much money is left for|standard deviation of|how many at least|what time is|what is the price of",
}
held = {
    "percent": "by what percent did|what was the percentage gain for",
    "difference": "compute the gap in|how many more were seen for",
    "mean": "estimate the arithmetic average for|what is the mean count of",
    "sum": "count them altogether for|what was the sum across",
    "max": "which reported the highest count of|where were there most",
    "min": "which reported the lowest count of|where were there fewest",
    "review": "estimate the variance of|what was the median value for",
}


def generate(source, n, seed):
    rng = random.Random(seed)
    nouns = "books bikes rainfall students sales production units visitors temperature tickets scores medals points revenue shipments cars".split()
    for op, patterns in source.items():
        seen = set()
        while len(seen) < n:
            a, b = rng.sample(range(1980, 2031), 2)
            q = " ".join(
                [
                    rng.choice(
                        [
                            "Find",
                            "Give",
                            "Calculate",
                            "Compare",
                            "Determine",
                            "Report",
                            "What is",
                            "Show",
                            "Using this chart, find",
                            "",
                        ]
                    ),
                    rng.choice(patterns.split("|")),
                    rng.choice(nouns),
                    f"for {a} and {b}?",
                ]
            ).strip()
            if q not in seen:
                seen.add(q)
                yield q, op


def weak(q):
    rules = {
        "percent": r"percent(?:age)? (?:increase|decrease|change)",
        "difference": "how (?:many|much) (?:more|fewer|less)|difference between",
        "sum": "in total|altogether|in all|sum of",
        "mean": "mean|average",
        "min": "least|fewest|lowest|smallest|minimum",
        "max": "most|highest|greatest|maximum|largest",
        "review": "at least|at most|fraction|median|mode|money|probability|how long|what time|ratio|range|surplus|shortage",
    }
    hits = [k for k, v in rules.items() if re.search(r"\b(?:" + v + r")\b", q.lower())]
    return hits[0] if len(hits) == 1 else "review"


def fit(real):
    train = list(generate(phrases, 15000, 8))
    test = list(generate(held, 500, 25))
    vocab = sorted(set(re.findall("[a-z]+", " ".join(phrases.values()))))
    vec = CountVectorizer(vocabulary=vocab, binary=True, token_pattern=r"[a-z]+")
    x, y = zip(*(train + [(q, weak(q)) for q in real]))
    clf = SGDClassifier(loss="log_loss", alpha=0.0001, random_state=17, max_iter=60)
    clf.fit(
        vec.transform(x),
        y,
        sample_weight=np.array([1.0] * len(train) + [3.0] * len(real)),
    )
    classes = clf.classes_.tolist()
    model = dict(
        vocab=vocab,
        classes=classes,
        weights=clf.coef_.round(6).tolist(),
        bias=clf.intercept_.round(6).tolist(),
    )
    xt, yt = zip(*test)
    pred = clf.predict(vec.transform(xt))
    metrics = dict(
        synthetic=len(train),
        external=len(real),
        weak_labels=dict(Counter(weak(q) for q in real)),
        holdout=len(test),
        metrics=classification_report(yt, pred, output_dict=True, zero_division=0),
        confusion=confusion_matrix(yt, pred, labels=classes).tolist(),
    )
    print(metrics["metrics"]["macro avg"], metrics["external"])
    Path("web/model.js").write_text(
        "window.EqualModel="
        + json.dumps(dict(**model, **metrics), separators=(",", ":"))
        + ";\n",
        encoding="utf8",
    )


if __name__ == "__main__":
    raw = Path(sys.argv[1]).read_text(encoding="utf8") if len(sys.argv) > 1 else ""
    real = [
        json.loads(m)
        for m in re.findall(
            r'"question": (".*"),\s*$', "\n".join(raw.splitlines()[:100000]), re.M
        )
    ]
    fit(real)
