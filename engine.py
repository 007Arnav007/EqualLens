"""Conservative audit of one nonnegative, labelled data series."""

import re
from disclosure import flag
from fractions import Fraction
from typing import Literal
from pydantic import BaseModel, Field, model_validator
from intent import predict, rank


class Point(BaseModel):
    label: str = Field(pattern=r"^[a-zA-Z0-9][a-zA-Z0-9 _-]{0,29}$")
    value: float = Field(ge=0, le=1e9, allow_inf_nan=False)


class Item(BaseModel):
    objective: Literal["compute", "extract", "trend", "infer"] = "compute"
    question: str = Field(min_length=3, max_length=600)
    description: str = Field(max_length=1500)
    unit: str = Field(pattern=r"^[a-zA-Z][a-zA-Z /-]{0,24}$")
    rows: list[Point] = Field(min_length=2, max_length=12)
    operation: Literal["auto", "percent", "difference", "sum", "mean", "max", "min"] = (
        "auto"
    )

    @model_validator(mode="after")
    def validate_labels(self):
        if len(set(p.label.strip().lower() for p in self.rows)) != len(self.rows):
            raise ValueError("Use distinct row labels.")
        if not self.question.strip():
            raise ValueError("Enter a question.")
        return self


def solve(op, v, names):
    if op == "percent":
        return None if not v[0] else 100 * (v[1] - v[0]) / v[0]
    if op == "difference":
        return abs(v[1] - v[0])
    if op == "mean":
        return sum(v) / len(v)
    if op == "sum":
        return sum(v)
    extreme = (max if op == "max" else min)(v)
    return ", ".join(n for n, x in zip(names, v) if x == extreme)


def fmt(x):
    return (
        format(float(x), ".12f").rstrip("0").rstrip(".")
        if not isinstance(x, str)
        else x
    )


def audit(item):
    names = [p.label.strip() for p in item.rows]
    v = [Fraction(str(p.value)) for p in item.rows]
    unit = item.unit.strip()
    op = predict(item.question) if item.operation == "auto" else item.operation
    d = item.description.strip().lower()
    repair = "; ".join(f"{n}: {fmt(x)} {unit}" for n, x in zip(names, v)) + "."
    prediction, margin = rank(item.question)
    result = dict(
        model=prediction,
        margin=margin,
        operation=op,
        repair=repair,
        examples=[],
        answer=None,
        missing=[],
        issues=[],
    )

    def finish(status, msg):
        return dict(result, status=status, message=msg)

    guidance = {
        "extract": "A table of exact values could supply the answer. Preserve axis labels and scale in a tactile or navigable chart and review with the student.",
        "trend": "Use an ordered audio or tactile chart. Let the student describe the pattern independently. Check that the description does not state the trend.",
        "infer": "Provide the original context, units and observations without the conclusion. Have an educator verify that the same inference is required.",
    }
    result["objective"] = item.objective
    if item.objective in guidance:
        result["repair"] = None
        return finish("review", guidance[item.objective])
    if op == "review" or (op in ("percent", "difference") and len(v) != 2):
        return finish(
            "review",
            "Choose an operation. Change and difference need exactly two rows in question order.",
        )
    answer = solve(op, v, names)
    if answer is None:
        return finish(
            "review", "Percentage change from zero is undefined. Review this question."
        )

    def display(a):
        return fmt(a) + (
            "%" if op == "percent" else "" if isinstance(a, str) else " " + unit
        )

    result["answer"] = display(answer)
    if op == "percent" and (
        (re.search(r"\bincrease\b", item.question.lower()) and answer < 0)
        or (re.search(r"\bdecrease\b", item.question.lower()) and answer > 0)
    ):
        return finish(
            "review",
            "The requested direction disagrees with the source. Check the question and row order.",
        )
    # Extract explicit label/value pairs, keeping unmatched language for review.
    rest = d
    # Allow simple prose only when every token is accounted for.
    for n in names:
        key = re.escape(n.lower())
        rest = re.sub(
            rf"\bin\s+{key},?\s+(?:the )?(?:production|output|value|sales|rainfall)\s+(?:was|were|reached)\s+",
            lambda m: f"{n.lower()}: ",
            rest,
        )
    rest = re.sub(
        r"^(?:production|sales|output|rainfall|the value) (?:was|were) (?=\d)", "", rest
    )
    for n in names:
        key = re.escape(n.lower())
        rest = re.sub(
            rf"(?<!\w)(\d+(?:\.\d+)?)\s+{re.escape(unit.lower())}\s+(?:in|for|on)\s+{key}(?!\w)",
            lambda m: f"{n.lower()}: {m[1]} {unit.lower()}",
            rest,
        )
    rest = re.sub(
        r"\s+and\s+(?=[\w -]+?\s*(?:[:=]|\bwas\b|\bhad\b|\bis\b))", "; ", rest
    )
    known = set()
    with_units = set()
    for i in sorted(range(len(v)), key=lambda j: -len(names[j])):
        label = re.escape(names[i].lower())
        pattern = rf"(?<![\w-]){label}\s*(?::|=|\bis\b|\bwas\b|\bhad\b)\s*(\d+(?:\.\d+)?)(?![\w]|\.\d)(?:\s+{re.escape(unit.lower())}\b)?"
        matches = re.findall(pattern, rest)
        if matches:
            known.add(i)
            if re.search(pattern.removesuffix("?"), rest):
                with_units.add(i)
            if any(Fraction(x) != v[i] for x in matches):
                result["issues"].append(
                    f"Check {names[i]} against the source ({fmt(v[i])} {unit})."
                )
            rest = re.sub(pattern, " ", rest)
    result["missing"] = [n for i, n in enumerate(names) if i not in known]
    if result["issues"]:
        return finish(
            "conflict", "A transcribed value disagrees with the confirmed source."
        )
    leaks = {
        "percent": r"\d\s*%|\b(?:double[ds]?|tripled|halved|percent)\b",
        "max": r"\b(highest|largest|most(?!\s+of\b)|wettest|maximum|greatest|peak)\b",
        "min": r"\b(lowest|smallest|least|minimum|fewest)\b",
        "sum": r"\b(sum|total|altogether|together(?=.{0,28}\d))\b",
        "mean": r"\b(mean|average)\b",
        "difference": r"\b(difference|gap|more than|less than)\b",
    }
    clue = re.search(leaks[op] + r"|\b(answer|solution)\b", rest)
    if clue:
        result["issues"].append(
            f"Check the phrase “{clue.group().strip()}” in the description."
        )
        return finish(
            "leak",
            "The description may disclose a conclusion. Check whether the student still has to do the calculation.",
        )
    if rest.strip(" ,;.\\n\\t") and flag(rest, op, names):
        result["issues"].append(
            "A wording model flagged a possible clue. Check this phrase against the intended skill."
        )
        return finish(
            "review",
            "The description may give away the result. Compare it with the neutral version below.",
        )
    if not result["missing"]:
        if rest.strip(" ,;.\n\t") or len(with_units) < len(v):
            return finish(
                "review",
                "Values found. Check the units and extra wording, or use the structured version.",
            )
        return finish(
            "pass",
            "All source pairs are present. Confirm that the selected operation matches the learning objective.",
        )
    direction = 0
    if (
        re.fullmatch(
            r"(?:production |output |sales |values? )?(increased|rose|decreased|fell)(?: from "
            + re.escape(names[0].lower())
            + " to "
            + re.escape(names[1].lower())
            + r")?\.?",
            d,
        )
        and len(v) == 2
    ):
        direction = 1 if re.search("increased|rose", d) else -1
        if (v[1] - v[0]) * direction <= 0:
            return finish("conflict", "The stated direction contradicts the source.")
        if op in ("max", "min"):
            return finish(
                "leak", "The direction identifies the extreme for these two rows."
            )
    elif rest.strip(" ,;.\n\t"):
        return finish(
            "review",
            "Free text may contain additional constraints. Use Label: value unit pairs for an exact comparison.",
        )
    # Construct witnesses, never infer uniqueness from unsuccessful search.
    for i in range(len(v) - 1, -1, -1):
        if i in known:
            continue
        for trial in [
            v[i] * Fraction(3, 4),
            max(v) + 1,
            Fraction(0),
            min(v) / 2,
            (min(v) + max(v)) / 2,
        ]:
            if trial > 10**9:
                continue
            w = v.copy()
            w[i] = trial
            if direction and (w[1] - w[0]) * direction <= 0:
                continue
            other = solve(op, w, names)
            if other is None or display(answer) == display(other):
                continue
            result["examples"] = [
                dict(values=list(map(float, seq)), answer=display(a))
                for seq, a in [(v, answer), (w, other)]
            ]
            return finish(
                "missing",
                "Two datasets fit the recorded information and give different answers.",
            )
    return finish(
        "review",
        "Some values are absent. No distinct answer was established by the bounded search.",
    )
