# EqualLens

[Open EqualLens](https://equallens.onrender.com) · [Service health](https://equallens.onrender.com/api/health)

The free demo may take around a minute to wake up. Use practice data only. Voice commands need browser support and microphone permission.

**Can a student solve the question using only the screen-reader description?**

A teacher-facing prototype for ForgeHacks • AI for Social Good. A chart says production rose from 40 to 80. The description only says production rose. EqualLens shows that 40 → 60 fits the same words. One gives 100% growth, the other 50%. Then it builds a neutral alternative and rechecks it.

[Download the captioned 32-second demo](https://github.com/007Arnav007/EqualLens/raw/main/demo.webm) | [Run locally](#run-locally) | [Evidence](#evaluation)

<details>
<summary>Try it here. You hear "Production increased from 2023 to 2024." Can you calculate the percentage increase?</summary>

No unique answer follows. Growth from 40 to 80 is 100%. Growth from 40 to 60 is 50%. Both fit. A neutral repair gives the original observations, "2023, 40 units. 2024, 80 units." The student still does the calculation.

</details>

![EqualLens interactive production example with adjustable growth and teacher and student actions](preview.jpg)

## Try the listening walkthrough

Try moving the 2024 slider from 60 to 80. The same description fits both answers. Select **See why** to compare the two charts. Choose **Start walkthrough** for the guided version. Listen to the chart description, move the final value with the arrow keys, then compare with a version containing both values. Open the example to inspect the source. An interactive slider is available for simple supported increases. A passing check lets you save a standalone student HTML file with a semantic table, speech and a tone for each data point. Its script reads only exported question data. No account or installation is needed to open it. If scripting is disabled the table remains visible.

**Language & voice** lets you choose English, Hindi or Marathi for the four-step guide and commands. Press Alt+M or Voice command for one utterance. Try “Start walkthrough”, “Next”, “Back”, “Read question”, “Listen to chart”, “Play chart”, “Read table”, “Run audit” or “Read results”. Type commands in the settings dialog if speech recognition is unavailable. Escape stops speech. Microphone access requires permission and a supported browser on localhost or HTTPS. Browser speech may use external services. Device voices and language availability vary.

**Listen to chart** offers a local translation of the original question and description using Chrome's Translator API where available. Initial language downloads may be required. The production sample has built-in Hindi and Marathi versions. A Google Translate button opens a separate tab only after confirmation. That sends source text to Google and may expose it in history. Use public examples only. Verify translations before use. The teacher interface and audit engine use English. After a passing check, select English, Hindi or Marathi for a standalone handout. The four examples include suggested translations. Supply any missing question, unit and category translations and confirm the wording before export. Numbers remain locked. No paid credentials required.

## Workspace

Overview opens the two-answer example. Use Question audit to upload and check one chart, Batch review for CSV sets of 1–100 questions, Listen to chart for speech, keyboard table exploration and pitch playback, Saved work for opt-in local history, and Model report for classifier evidence. The pages use hash navigation and share one FastAPI origin.

The [model card](MODEL.md) covers the 107,984 training prompts, TabMWP attribution, noncommercial model terms and evaluation limits. [Recording plan](DEMO.md).

## Deploy on Render

[Deploy EqualLens on Render](https://render.com/deploy?repo=https://github.com/007Arnav007/EqualLens)

Use the single Free Docker service in render.yaml. The same HTTPS origin serves the frontend, model weights, audit API and OCR worker. No database, secrets or paid add-ons are required. Check /api/health after deployment. Manual redeploys are required for later commits. The free service can sleep after 15 minutes without traffic. Open it before a demo and allow time for startup.

Use practice material only on a public instance. The API has no authentication. Files sent to the server are processed in memory. The device controls microphone permissions, voices and speech recognition support.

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

1. Click **Try example** under Missing numbers. Compare the two production charts. Download the practice PNG and upload it with **Read chart or table image** to try OCR. Confirm the rows, run the audit, apply the proposed description, recheck and download the student HTML. Keep the report private because it includes answers.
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

Only the server returns audit verdicts. If the server disconnects, the open form keeps your entries and lets you retry. Downloaded handouts work independently. New saved audits default to this tab. Saved work lets you opt into persistent browser storage or clear both stores. Local saves are unencrypted.

## Protect the intended skill

Choose the skill before running a check. For graph reading, trends or inference, automatic table replacement and export pause for teacher review. Batch review assumes calculations and comparisons. Its school example splits a two-series chart into two questions, one for each school. Cross-series reasoning still needs manual review. See [W3C guidance on tests](https://www.w3.org/WAI/WCAG22/Understanding/non-text-content.html).

The server runs one OCR subprocess per worker at a time with a 40-second timeout and up to 12 attempts per minute per worker. These limits do not provide public hosting security.

## Evaluation

Run `python field_check.py` for 40 authored descriptions across four questions. The first run matched 36 expected outcomes. We adjusted direction recognition, superlatives and total wording, then matched 40 on the same development set. Eight cases produced two different answers. All 31 proposed repairs for flagged descriptions passed the structured recheck. Only four distinct source charts were used. No educator or student outcomes were measured.

For new evidence, follow the [pilot protocol](DEMO.md#pilot-protocol).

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
