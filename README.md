# EqualLens

**Can a student solve the question using only the screen-reader description?**

A teacher-facing prototype for ForgeHacks • AI for Social Good. A chart says production rose from 40 to 80. The description only says production rose. EqualLens shows that 40 → 60 fits the same words. One gives 100% growth, the other 50%. Then it builds a neutral alternative and rechecks it.

## Version 2 workspace

Overview opens the two-answer example. Use Question audit to upload and check one chart, Batch review for CSV sets of 1–100 questions, Student preview for speech, keyboard table exploration and pitch playback, Saved audits for opt-in local history, and Model report for classifier evidence. The pages use hash navigation and share one FastAPI origin.

The [model card](MODEL.md) covers the 107,984 training prompts, TabMWP attribution, noncommercial model terms and evaluation limits. [Recording plan](DEMO.md).

## Run locally

Python 3.11 recommended. From the repository directory on Windows, run **start.cmd** or use the following commands.

~~~powershell
py -3.11 -m venv .venv
.venv\Scripts\python -m pip install -r requirements.txt
.venv\Scripts\python -m uvicorn app:app --host 127.0.0.1 --port 8765
~~~

On macOS/Linux substitute python3.11 and .venv/bin/python. Open http://127.0.0.1:8765 and see /docs for the interactive API. No keys, external AI service, Node build or database needed. Installation needs network access. Docker alternative:

~~~sh
docker build -t equallens .
docker run --rm -p 127.0.0.1:8765:8765 equallens
~~~

## Try it

1. Click **Explore the example**. Compare the two production charts. Download the practice PNG and upload it with **Read chart or table image** to try OCR. Confirm the rows, run the audit, apply the proposed description, recheck and download the student HTML. Keep the report private because it includes answers.
2. Try the rainfall example to flag a disclosed conclusion. The temperature example demonstrates a mismatched value.
3. Start a new audit. Enter a question and units. Upload a PNG, JPEG or WebP with two-column data or clearly printed annotations above labels. Inspect the transcription, edit the rows and confirm. Manual entry also works.
4. Choose the intended operation. Use exactly two ordered values for signed percent change or absolute difference. Sum, average and highest/lowest category use every row. For a decrease, signed change is negative. Verify ties and rounding with an instructor.
5. Use neutral pairs like “Jan: 40 units; Feb: 80 units.” Listen, then check the final HTML using a real screen reader. Never publish the teacher report to students.

## How it works

~~~mermaid
flowchart LR
  A[Image] --> B[RapidOCR on CPU]
  B --> C[Teacher confirms rows]
  D[Question] --> E[SGD classifier and language rules]
  C --> F[Exact rational calculation]
  E --> F
  G[Description] --> H[Pair and trend parser]
  H --> I[Bounded counterexample search]
  F --> I
  I --> J[Teacher review]
  J --> K[Neutral table and recheck]
~~~

POST /api/read accepts raw image bytes up to 5 MB and 12 MP. POST /api/audit accepts JSON. Try this body in /docs:

~~~json
{"question":"Find the percentage change","operation":"auto","unit":"units","description":"Production increased","rows":[{"label":"2023","value":40},{"label":"2024","value":80}]}
~~~

RapidOCR runs pretrained neural text detection and recognition locally on the server. Geometry heuristics suggest rows. The operation suggestion uses a trained linear classifier and explicit cues. The detector uses rules for common disclosures. The search varies one unknown at a time, preserving explicit pairs and supported directional claims. A witness demonstrates ambiguity under the parsed constraints. Search failure goes to review.

POST /api/batch takes a JSON array of 1–100 audit objects. Use Download template in Batch review for a sample CSV.

## If the connection drops

Keep the server window open. On Windows, stop an older copy with Ctrl+C before starting the updated code. Visit /api/health and look for ready=true. If 8765 is occupied, run the same uvicorn command with --port 8766 and use that port in your browser. Hard-refresh after updates.

After the UI loads, Browser mode supports limited checks of structured pairs and the sample trend, even if the service disconnects. It cannot read images. Some results differ from server mode. Restore the service and run a fresh audit before sharing student materials. Local saves are unencrypted on this browser profile. Avoid saving private material on shared devices.

## Evaluation

~~~sh
python -m pytest test_app.py -q
python benchmark.py
python -m pip install playwright
python -m playwright install chromium
python browser_test.py
~~~

The browser suite uses Chrome or Chromium with in-process ASGI requests by default. Set TEST_URL to exercise a running server. The synthetic regression benchmark uses 100 seeded two-row datasets × four templated descriptions. It checks the expected status and operation. It does not measure OCR accuracy, language generalization, student outcomes or educational equivalence. The explicit cue rules were improved after running this suite. Treat it as a development set.

## Boundaries

English, one nonnegative series, simple labels, and explicitly printed values. No automatic inference from unlabelled bar heights, PDFs or geometry. Natural language beyond supported templates, source transcription, the learning objective and accommodations all require human review. A numerical table can change the skill being assessed. A pass covers only the recorded pairs and selected operation. No claim of accessibility certification. Use synthetic or authorized material. No intentional file retention. Browser speech may use a network voice. Keep the server local unless access control, rate limits and upload protections are configured.

## Sources and credits

- [RapidOCR](https://github.com/RapidAI/RapidOCR) and its bundled models via rapidocr-onnxruntime, Apache-2.0 package. [ONNX Runtime](https://github.com/microsoft/onnxruntime) runs inference.
- [FastAPI](https://github.com/fastapi/fastapi), MIT, and [scikit-learn](https://github.com/scikit-learn/scikit-learn), BSD-3-Clause.
- [Olli](https://github.com/umwelt-data/olli) for accessible visualization context. Original frontend and audit logic. No external project source copied.
- [NC State assessment guidance](https://teaching-resources.delta.ncsu.edu/ai-as-an-accessiblity-assistant/) and [W3C complex images](https://www.w3.org/WAI/tutorials/images/complex/).

See [DEMO.md](DEMO.md) for the recording plan. Built with AI coding assistance for the December 2026 event.
