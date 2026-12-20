@echo off
setlocal
cd /d "%~dp0"
if not exist .venv\Scripts\python.exe (
  py -3.11 -m venv .venv || goto fail
)
if not exist .venv\equal-v2.ready (
  .venv\Scripts\python.exe -m pip install -r requirements.txt || goto fail
  .venv\Scripts\python.exe -c "import app, rapidocr_onnxruntime" || goto fail
  echo installed > .venv\equal-v2.ready
)
echo Keep this window open. After startup, visit http://127.0.0.1:8765
.venv\Scripts\python.exe -m uvicorn app:app --host 127.0.0.1 --port 8765
if errorlevel 1 goto fail
exit /b 0
:fail
echo Check Python 3.11, internet during setup and whether port 8765 is already in use.
pause
exit /b 1
