FROM python:3.11-slim
RUN apt-get update && apt-get install -y --no-install-recommends libgl1 libglib2.0-0 libgomp1 && rm -rf /var/lib/apt/lists/*
WORKDIR /service
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY app.py engine.py intent.py disclosure.py ./
COPY web ./web
USER 1000
EXPOSE 8765
CMD ["python","-m","uvicorn","app:app","--host","0.0.0.0","--port","8765"]
