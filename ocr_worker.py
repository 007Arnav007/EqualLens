"""Run one CPU OCR job without loading the audit models into this process."""
from io import BytesIO
import json
import re
import sys
import cv2
import numpy as np
from PIL import Image, ImageOps
from fastapi import HTTPException

cv2.setNumThreads(1)

def recognize(data):
    try:
        im = Image.open(BytesIO(data), formats=["PNG", "JPEG", "WEBP"])
        if im.width * im.height > 12000000:
            raise ValueError()
        im.thumbnail((1280, 1280))
        im = ImageOps.exif_transpose(im).convert("RGB")
    except Exception:
        raise HTTPException(
            422, "Choose a valid PNG, JPEG or WebP under 12 megapixels."
        )
    from rapidocr_onnxruntime import RapidOCR

    reader = RapidOCR(intra_op_num_threads=1, inter_op_num_threads=1, det_limit_side_len=736)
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


if __name__ == "__main__" and sys.argv[1:] == ["--read"]:
    try:
        print(json.dumps(recognize(sys.stdin.buffer.read())))
    except HTTPException as exc:
        print(json.dumps({"error": exc.detail}))
