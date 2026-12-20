"""Small manual operation screen on the first 55 TabMWP test items."""

import re, json, sys
from pathlib import Path
from intent import rank, predict

gold = {
    0: "difference",
    1: "mean",
    4: "max",
    5: "difference",
    8: "sum",
    12: "difference",
    22: "max",
    33: "difference",
    35: "min",
    48: "mean",
    49: "mean",
}
q = [
    json.loads(m)
    for m in re.findall(
        r'"question": (".*"),\s*$', Path(sys.argv[1]).read_text(encoding="utf8"), re.M
    )
][:55]
assert len(q) == 55
for name, f in [("model", lambda x: rank(x)[0]), ("guarded", predict)]:
    correct = [i for i, s in enumerate(q) if f(s) == gold.get(i, "review")]
    print(
        name,
        len(correct),
        len(gold.keys() & set(correct)),
        len(set(correct) - gold.keys()),
    )
