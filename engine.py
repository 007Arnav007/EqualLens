"""Conservative audit of one nonnegative, labelled data series."""
import re
from fractions import Fraction
from typing import Literal
from pydantic import BaseModel, Field, model_validator
from sklearn.feature_extraction.text import TfidfVectorizer

examples = {
 "percent": ["percentage increase","percentage change","percent growth","by what percent did production rise","percent decrease","percentage decline","relative change in percent"],
 "difference": ["absolute difference","how many more","difference between","how much more","how much less","how many fewer","subtract the two values"],
 "mean": ["calculate the mean","average value","arithmetic mean","on average","find the average"],
 "sum": ["sum of all values","combined total","total number","how many altogether","add together"],
 "max": ["which has the largest value","highest production","maximum value","which month had most","greatest number","peak sales"],
 "min": ["minimum value","lowest production","which month had least","smallest number","fewest sales"]
}
labels,phrases=zip(*[(k,p) for k,items in examples.items() for p in items])
vectorizer=TfidfVectorizer(analyzer="char_wb",ngram_range=(3,5))
matrix=vectorizer.fit_transform(phrases)

def predict(q):
    cues={"min":r"lowest|least|fewest|smallest|minimum",
          "max":r"highest|most|largest|maximum|greatest|peak",
          "sum":r"total|sum|altogether","mean":r"average|mean",
          "percent":r"percent(?:age)?","difference":r"difference|subtract"}
    explicit=[k for k,p in cues.items() if re.search(r"\b("+p+r")\b",q.lower())]
    if explicit:
        return explicit[0] if len(explicit)==1 else "review"
    scores=(matrix @ vectorizer.transform([q]).T).toarray().ravel()
    i=scores.argmax()
    return labels[i] if scores[i]>=.46 else "review"

class Point(BaseModel):
    label:str=Field(pattern=r"^[a-zA-Z0-9][a-zA-Z0-9 _-]{0,29}$")
    value:float=Field(ge=0,le=1e9,allow_inf_nan=False)

class Item(BaseModel):
    question:str=Field(min_length=3,max_length=600)
    description:str=Field(max_length=1500)
    unit:str=Field(pattern=r"^[a-zA-Z][a-zA-Z /-]{0,24}$")
    rows:list[Point]=Field(min_length=2,max_length=12)
    operation:Literal["auto","percent","difference","sum","mean","max","min"]="auto"

    @model_validator(mode="after")
    def validate_labels(self):
        if len(set(p.label.strip().lower() for p in self.rows))!=len(self.rows):
            raise ValueError("Use distinct row labels.")
        if not self.question.strip():
            raise ValueError("Enter a question.")
        return self

def solve(op,v,names):
    if op=="percent":
        return None if not v[0] else 100*(v[1]-v[0])/v[0]
    if op=="difference": return abs(v[1]-v[0])
    if op=="mean": return sum(v)/len(v)
    if op=="sum": return sum(v)
    extreme=(max if op=="max" else min)(v)
    return ", ".join(n for n,x in zip(names,v) if x==extreme)

def fmt(x):
    return str(float(x)).removesuffix(".0") if not isinstance(x,str) else x

def audit(item):
    names=[p.label.strip() for p in item.rows]
    v=[Fraction(str(p.value)) for p in item.rows]
    unit=item.unit.strip()
    op=predict(item.question) if item.operation=="auto" else item.operation
    d=item.description.strip().lower()
    repair="; ".join(f"{n}: {fmt(x)} {unit}" for n,x in zip(names,v))+"."
    result=dict(operation=op,repair=repair,examples=[],answer=None,missing=[],issues=[])
    def finish(status,msg):
        return dict(result,status=status,message=msg)
    if op=="review" or (op in ("percent","difference") and len(v)!=2):
        return finish("review","Choose an operation. Change and difference need exactly two rows in question order.")
    answer=solve(op,v,names)
    if answer is None:
        return finish("review","Percentage change from zero is undefined. Review this question.")
    def display(a):
        return fmt(a)+("%" if op=="percent" else "" if isinstance(a,str) else " "+unit)
    result["answer"]=display(answer)
    # Extract explicit label/value pairs, keeping unmatched language for review.
    rest=d
    known=set()
    for i in sorted(range(len(v)),key=lambda j:-len(names[j])):
        label=re.escape(names[i].lower())
        pattern=rf"(?<![\w-]){label}\s*(?::|=|\bis\b|\bwas\b|\bhad\b)\s*(\d+(?:\.\d+)?)(?![\w]|\.\d)(?:\s+{re.escape(unit.lower())}\b)?"
        matches=re.findall(pattern,rest)
        if matches:
            known.add(i)
            if any(Fraction(x)!=v[i] for x in matches):
                result["issues"].append(f"Check {names[i]} against the source ({fmt(v[i])} {unit}).")
            rest=re.sub(pattern," ",rest)
    result["missing"]=[n for i,n in enumerate(names) if i not in known]
    if result["issues"]:
        return finish("conflict","A transcribed value disagrees with the confirmed source.")
    leaks={"percent":r"\d\s*%|\b(?:double[ds]?|tripled|halved|percent)\b",
           "max":r"\b(highest|largest|most|maximum|greatest|peak)\b",
           "min":r"\b(lowest|smallest|least|minimum|fewest)\b",
           "sum":r"\b(sum|total|altogether)\b","mean":r"\b(mean|average)\b",
           "difference":r"\b(difference|gap|more than|less than)\b"}
    if re.search(leaks[op]+r"|\b(answer|solution)\b",rest):
        return finish("leak","The description may disclose a conclusion. Review the highlighted task before release.")
    if not result["missing"]:
        if rest.strip(" ,;.\n\t") or d.count(unit.lower())<len(v):
            return finish("review","Values found. Check the units and extra wording, or use the structured version.")
        return finish("pass","All source pairs are present. Confirm that the selected operation matches the learning objective.")
    direction=0
    if re.fullmatch(r"(?:production |sales |values? )?(increased|rose|decreased|fell)(?: from "+re.escape(names[0].lower())+" to "+re.escape(names[1].lower())+r")?\.?",d) and len(v)==2:
        direction=1 if re.search("increased|rose",d) else -1
        if (v[1]-v[0])*direction<=0:
            return finish("conflict","The stated direction contradicts the source.")
        if op in ("max","min"):
            return finish("leak","The direction identifies the extreme for these two rows.")
    elif rest.strip(" ,;.\n\t"):
        return finish("review","Free text may contain additional constraints. Use Label: value unit pairs for an exact comparison.")
    # Construct witnesses, never infer uniqueness from unsuccessful search.
    for i in range(len(v)-1,-1,-1):
        if i in known: continue
        for trial in [v[i]*Fraction(3,4),max(v)+1,Fraction(0),min(v)/2,(min(v)+max(v))/2]:
            w=v.copy()
            w[i]=trial
            if direction and (w[1]-w[0])*direction<=0: continue
            other=solve(op,w,names)
            if other is None or display(answer)==display(other): continue
            result["examples"]=[dict(values=list(map(float,seq)),answer=display(a)) for seq,a in [(v,answer),(w,other)]]
            return finish("missing","Two datasets fit the recorded information and give different answers.")
    return finish("review","Some values are absent. No distinct answer was established by the bounded search.")
