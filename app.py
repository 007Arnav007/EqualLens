from pathlib import Path
from io import BytesIO
import re
import sys, subprocess, json, time
from collections import deque
from threading import Lock
from fastapi import Body
from fastapi import FastAPI, HTTPException, Request
from fastapi.staticfiles import StaticFiles
from starlette.concurrency import run_in_threadpool
from PIL import Image, ImageOps
import numpy as np
from engine import Item, audit

app = FastAPI(title="EqualLens", version="2.0")
lock = Lock()
reader = None


@app.get("/api/health")
def health():
    return {"ready": True}


@app.post("/api/audit")
def check(item: Item):
    return audit(item)


def recognize(data):
    global reader
    try:
        im = Image.open(BytesIO(data), formats=["PNG", "JPEG", "WEBP"])
        if im.width * im.height > 12000000:
            raise ValueError()
        im = ImageOps.exif_transpose(im).convert("RGB")
        im.thumbnail((1600, 1600))
    except Exception:
        raise HTTPException(
            422, "Choose a valid PNG, JPEG or WebP under 12 megapixels."
        )
    with lock:
        from rapidocr_onnxruntime import RapidOCR

        if reader is None:
            reader = RapidOCR(intra_op_num_threads=2)
        raw, _ = reader(np.array(im)[:, :, ::-1].copy())
    tokens = []
    for box, word, confidence in raw or []:
        x, y = np.mean(box, axis=0)
        tokens.append(
            dict(
                x=float(x),
                y=float(y),
                text=word.strip(),
                score=round(float(confidence), 3),
            )
        )
    # Labelled tables, then aligned point annotations above category labels.
    rows = []
    for t in tokens:
        match = re.fullmatch(r"([A-Za-z0-9 _-]+?)\s*[:=]\s*(\d+(?:\.\d+)?)", t["text"])
        if match:
            rows.append([match[1], match[2]])
    if len(rows) < 2:
        rows = []
        for t in sorted(tokens, key=lambda a: a["y"]):
            if not re.fullmatch(r"\d+(?:\.\d+)?", t["text"]):
                continue
            left = [
                a for a in tokens if a["x"] < t["x"] - 30 and abs(a["y"] - t["y"]) < 14
            ]
            if left:
                rows.append([max(left, key=lambda a: a["x"])["text"], t["text"]])
        base = max((t["y"] for t in tokens), default=0)
        pairs = []
        for t in sorted(tokens, key=lambda a: a["x"]):
            if t["y"] < base - 16:
                continue
            above = [
                a
                for a in tokens
                if a["y"] < base - 18
                and abs(a["x"] - t["x"]) < im.width * 0.045
                and re.fullmatch(r"\d+(?:\.\d+)?", a["text"])
            ]
            if len(above) == 1:
                pairs.append([t["text"], above[0]["text"]])
        if len(pairs) >= 2:
            rows = pairs
    return dict(tokens=tokens, rows=rows[:12])


# One isolated CPU task per process. A stalled inference can be killed.
slot = Lock()
budget = deque()


def isolated(data):
    if not slot.acquire(blocking=False):
        raise HTTPException(429, "Image reader busy. Try again shortly.")
    try:
        now = time.monotonic()
        while budget and now - budget[0] >= 60:
            budget.popleft()
        if len(budget) >= 12:
            raise HTTPException(429, "Image limit reached. Wait one minute.")
        budget.append(now)
        try:
            output = subprocess.run(
                [sys.executable, str(Path(__file__).resolve()), "--read"],
                input=bytes(data),
                capture_output=True,
                timeout=40,
                check=True,
            )
            reply = json.loads(output.stdout.splitlines()[-1])
        except subprocess.TimeoutExpired:
            raise HTTPException(504, "Image processing timed out. Try a smaller crop.")
        except (subprocess.CalledProcessError, ValueError, IndexError):
            raise HTTPException(
                503, "Image reader unavailable. Enter the values manually."
            )
        if "error" in reply:
            raise HTTPException(422, reply["error"])
        return reply
    finally:
        slot.release()


@app.post("/api/read")
async def read(request: Request):
    data = bytearray()
    async for chunk in request.stream():
        data.extend(chunk)
        if len(data) > 5000000:
            raise HTTPException(413, "5 MB maximum.")
    return await run_in_threadpool(isolated, data)


@app.post("/api/batch")
def batch(items: list[Item] = Body(min_length=1, max_length=100)):
    return [audit(i) for i in items]


@app.middleware("http")
async def fresh(request, call_next):
    res = await call_next(request)
    res.headers["Cache-Control"] = "no-store"
    res.headers["X-Content-Type-Options"] = "nosniff"
    return res


app.mount("/", StaticFiles(directory=Path(__file__).parent / "web", html=True))

if __name__ == "__main__" and sys.argv[1:] == ["--read"]:
    try:
        print(json.dumps(recognize(sys.stdin.buffer.read())))
    except HTTPException as exc:
        print(json.dumps({"error": exc.detail}))
