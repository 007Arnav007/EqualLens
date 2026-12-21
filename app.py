from pathlib import Path
import sys, subprocess, json, time
from collections import deque
from threading import Lock
from fastapi import Body
from fastapi import FastAPI, HTTPException, Request
from fastapi.staticfiles import StaticFiles
from starlette.concurrency import run_in_threadpool
from engine import Item, audit

app = FastAPI(title="EqualLens", version="2.0")


@app.get("/api/health")
def health():
    return {"ready": True}


@app.post("/api/audit")
def check(item: Item):
    return audit(item)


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
                [sys.executable, str(Path(__file__).with_name("ocr_worker.py").resolve()), "--read"],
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
    if request.method == "POST" and request.url.path in ("/api/audit", "/api/batch"):
        # Bound JSON requests before FastAPI allocates the full body.
        from fastapi.responses import JSONResponse
        if not request.headers.get("content-length", "").isdigit():
            return JSONResponse({"detail": "Send a JSON body with a length."}, status_code=411)
        if int(request.headers["content-length"]) > 1000000:
            return JSONResponse({"detail": "Maximum JSON size is 1 MB."}, status_code=413)
    res = await call_next(request)
    res.headers["Cache-Control"] = "no-store"
    res.headers["X-Content-Type-Options"] = "nosniff"
    return res


app.mount("/", StaticFiles(directory=Path(__file__).parent / "web", html=True))
