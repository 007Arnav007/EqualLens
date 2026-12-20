import io
import pytest
from fastapi.testclient import TestClient
from PIL import Image, ImageDraw, ImageFont
from app import app
from engine import Item, audit

client = TestClient(app)
base = dict(
    question="What is the percentage increase?",
    unit="units",
    rows=[dict(label="2023", value=40), dict(label="2024", value=80)],
    description="Production increased from 2023 to 2024.",
)


@pytest.mark.parametrize(
    "desc,status",
    [
        ("Production increased from 2023 to 2024.", "missing"),
        ("2023: 40 units; 2024: 80 units.", "pass"),
        ("Production doubled.", "leak"),
        ("2024: 40 units", "conflict"),
        ("Production fell.", "conflict"),
        ("An unusual relationship", "review"),
    ],
)
def test_status(desc, status):
    res = client.post("/api/audit", json={**base, "description": desc})
    assert res.json()["status"] == status


def test_witness():
    r = audit(Item(**base))
    assert [e["answer"] for e in r["examples"]] == ["100%", "50%"]
    assert all(x["values"][1] > x["values"][0] for x in r["examples"])
    assert audit(Item(**{**base, "description": r["repair"]}))["status"] == "pass"


def test_bad_data():
    assert client.post("/api/read", content=b"hello").status_code == 422
    for rows in [[], base["rows"] * 2, [dict(label="A", value=-1), base["rows"][1]]]:
        assert client.post("/api/audit", json={**base, "rows": rows}).status_code == 422
    assert client.get("/").status_code == 200


def test_zero():
    item = Item(**base)
    item.rows[0].value = 0
    assert audit(item)["status"] == "review"


def test_ocr():
    image = Image.new("RGB", (720, 330), "white")
    pen = ImageDraw.Draw(image)
    font = ImageFont.load_default(size=42)
    for x, y, value, label in [(140, 160, "40", "Jan"), (460, 70, "80", "Feb")]:
        pen.rectangle((x - 35, y, x + 85, 250), fill="#5443b0")
        pen.text((x, y - 54), value, fill="black", font=font)
        pen.text((x - 10, 260), label, fill="black", font=font)
    buf = io.BytesIO()
    image.save(buf, format="PNG")
    r = client.post("/api/read", content=buf.getvalue()).json()
    print(r)
    assert [pair[1] for pair in r["rows"]] == ["40", "80"]


def test_batch():
    r = client.post("/api/batch", json=[base] * 100)
    assert len(r.json()) == 100 and r.json()[99]["status"] == "missing"
    assert client.post("/api/batch", json=[base] * 101).status_code == 422


@pytest.mark.parametrize(
    "desc,expected",
    [
        ("40 units in 2023 and 80 units in 2024", "pass"),
        ("2023: 40 units; 2024: 80", "review"),
        ("2023: 40 units; 2024: 90 units", "conflict"),
        ("2023: 40 units; 2024: 80 units. Answer is 100%", "leak"),
    ],
)
def test_descriptions(desc, expected):
    assert audit(Item(**{**base, "description": desc}))["status"] == expected


def test_multiple_objectives():
    r = audit(Item(**{**base, "question": "Find the highest and lowest values"}))
    assert r["status"] == "review"

def test_semantic_clue_requires_review():
    item = Item(**{**base,"question":"Which year was highest?","description":"2024 leads the group."})
    result = audit(item)
    assert result['status']=="review" and "wording model" in result["issues"][0]
    item.description="2023: 40 units; 2024: 80 units."
    assert audit(item)['status']=="pass"


@pytest.mark.parametrize("objective", ["extract", "trend", "infer"])
def test_preserve_skill(objective):
    result = audit(Item(**base, objective=objective))
    assert result["status"] == "review"
    assert result["repair"] is None and result["answer"] is None


def test_limit_ocr(monkeypatch):
    import app as server
    import subprocess

    def timeout(*args, **kwargs):
        raise subprocess.TimeoutExpired("ocr", 40)

    monkeypatch.setattr(server.subprocess, "run", timeout)
    with pytest.raises(server.HTTPException) as error:
        server.isolated(b"image")
    assert error.value.status_code == 504
    monkeypatch.setattr(server, "budget", __import__("collections").deque([server.time.monotonic()] * 12))
    with pytest.raises(server.HTTPException) as error:
        server.isolated(b"image")
    assert error.value.status_code == 429
