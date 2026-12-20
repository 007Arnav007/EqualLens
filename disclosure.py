"""Question-conditioned screening of conclusions in English alternative text."""

from functools import lru_cache
import re
import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.pipeline import FeatureUnion, Pipeline
from sklearn.svm import LinearSVC
from sklearn.model_selection import StratifiedGroupKFold, cross_val_predict
from sklearn.metrics import classification_report

# "|" separates independent wording families. "/" separates close paraphrases.
families = {
    "max": "A comes first/A finished first|A leads the group/A is leading|A outperformed everyone/A outperforms the rest|A tops the list/A topped the chart|A is the winner/A wins|A is ahead of all others/A is ahead of the rest|A beats every other month/A beat all others|A ranks number one/A ranked first|A is bigger than all others/A is the biggest|no one exceeded A/nothing surpassed A|A sits at the top/A is on top|A recorded the largest amount/A had the highest value",
    "min": "A comes last/A finished last|A trails the group/A is trailing|A ranks at the bottom/A is bottom ranked|A performed worst/A did the worst|A fell behind everyone/A is behind the rest|A is smaller than all others/A is the smallest|no one was below A/nothing fell below A|A ranks last/A ranked last|A is the lowest point/A was lowest|A had the least amount/A received the fewest|A lags all others/A lagged behind everyone|A is at the bottom/A sits at the bottom",
    "sum": "adding them gives 80/adding all gives 80|together they make 80/together they amount to 80|the combined figure is 80/combined sales were 80|80 in all/80 units in all|everything adds up to 80/the figures add up to 80|the grand total was 80/the total is 80|all categories together reach 80/all together 80|the sum equals 80/sum is 80|overall there are 80/overall count is 80|80 altogether/altogether there are 80|put together we get 80/taken together 80|across all groups combined 80/combined count 80",
    "percent": "doubled since A/it has doubled|fell by half/dropped by half|went up by 80 percent/increased by 80 percent|growth rate was 80 percent/growth rate 80 percent|became twice as large/now twice as much|a twofold increase/a twofold rise|sales tripled/sales have tripled|a rise of 80 percent/a decline of 80 percent|it was halved/the number halved|one quarter higher/a quarter lower|a fifty percent gain/a fifty percent reduction|the relative change is 80 percent/the percentage change is 80",
    "difference": "A is 80 above B/A stands 80 above B|A exceeds B by 80/A exceeded B by 80|80 separates them/80 units separate them|they are 80 apart/the two are 80 units apart|subtracting gives 80/subtraction gives 80|B is short by 80/B falls short by 80|there is a gap of 80/the gap is 80|A has 80 extra/A has an extra 80|A has 80 more than B/A is 80 more than B|A is 80 less than B/A has 80 fewer than B|they differ by 80/values differ by 80|the difference is 80/a difference of 80",
    "mean": "the average is 80/the average equals 80|on average each has 80/an average of 80|the mean is 80/the mean equals 80|shared equally each gets 80/equal sharing gives 80|dividing the total by the count gives 80/divide the sum by the count to get 80|the arithmetic mean is 80/arithmetic mean 80|evenly distributed each gets 80/evenly distributed gives 80|the per person average is 80/average per person 80|each would get 80 if split equally/80 each when split equally|the mean value comes to 80/the mean works out to 80|the average comes to 80/averaging gives 80|the mean across groups is 80/mean across categories 80",
    "neutral": "A shows 80 and B shows 40/A is 80 B is 40|A comes first on the horizontal axis/A is shown first on the axis|the bars compare groups/the chart compares two groups|sales increased from A to B/sales rose|values for each month/values by year|the chart has a title/the axis is labelled|A is at the top of the table/A is listed first in the table|the line fell over time/the line rises|A has 80 units/A has 80|the last year is B/the first category is A|there are two bars/the chart has two values|one bar per person/one point for each city",
}
# Domain vocabulary supplements small-data lexical features.
concepts = {
    "rankhigh": "first winner win wins lead leads leading outperforms outperformed highest largest biggest greatest top tops topped ahead beats beat exceeded surpassed peak",
    "ranklow": "last bottom lowest least fewest smallest behind trails trailing lagged lags worst below",
    "aggregate": "combined together sum altogether total adding add overall adds",
    "rate": "doubled double percent percentage tripled twofold twice half quarter halved relative",
    "delta": "above exceeds exceeded apart short subtracting subtraction gap extra fewer less differ difference separates separate",
    "central": "average mean averaging equally evenly shared dividing divide",
    "layout": "shown axis listed table bars compare chart compares bar line",
}


def enrich(sentence):
    words = set(sentence.lower().split())
    return (
        sentence
        + " "
        + " ".join(
            (" concept" + k) * 2
            for k, v in concepts.items()
            if words.intersection(v.split())
        )
    )


def samples():
    for label, text in families.items():
        for index, group in enumerate(text.split("|")):
            for phrase in group.split("/"):
                yield enrich(phrase), label, (label, index)


def make():
    return Pipeline(
        [
            (
                "features",
                FeatureUnion(
                    [
                        (
                            "words",
                            TfidfVectorizer(ngram_range=(1, 2), sublinear_tf=True),
                        ),
                        (
                            "chars",
                            TfidfVectorizer(analyzer="char_wb", ngram_range=(3, 5)),
                        ),
                    ]
                ),
            ),
            ("model", LinearSVC(C=2, dual=True, random_state=13)),
        ]
    )


@lru_cache(maxsize=1)
def trained():
    x, y, _ = zip(*samples())
    return make().fit(x, y)


def flag(text, op, names):
    s = text.lower()
    for i, n in enumerate(names):
        s = re.sub(
            r"(?<!\w)" + re.escape(n.lower()) + r"(?!\w)", "a" if not i else "b", s
        )
    s = re.sub(r"\d+(?:\.\d+)?", "80", s)
    if not re.search("[a-z]{3}", s):
        return False
    model = trained()
    scores = model.decision_function([enrich(s)])[0]
    return model.classes_[scores.argmax()] == op and scores.max() > 0.35


if __name__ == "__main__":
    X, y, groups = zip(*samples())
    groups = [str(g) for g in groups]
    cv = StratifiedGroupKFold(n_splits=4, shuffle=True, random_state=22)
    pred = cross_val_predict(make(), X, y, groups=groups, cv=cv)
    print(classification_report(y, pred, zero_division=0, digits=3))
    scores = cross_val_predict(
        make(), X, y, groups=groups, cv=cv, method="decision_function"
    )
    chosen = (scores.max(axis=1) > 0.35) & (pred != "neutral")
    print(
        "suggested", chosen.sum(), "matching", sum(pred[chosen] == np.array(y)[chosen])
    )
    for s in [
        "July came first",
        "July leads the group",
        "July topped the list",
        "The values add up to 45",
        "July is the winner",
        "April is shown first on the axis",
    ]:
        print(s, flag(s, "max", ["July", "April"]), flag(s, "sum", ["July", "April"]))
