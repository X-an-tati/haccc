FROM python:3.13-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /app
COPY requirements.txt .
RUN python -m pip install --no-cache-dir -r requirements.txt
COPY backend/ backend/
COPY frontend/ frontend/
COPY tests/ tests/
COPY lab/scenarios/ lab/scenarios/
COPY qalqan.py qalqan_check.py ./
EXPOSE 8000
CMD ["python","-m","uvicorn","backend.main:create_app","--factory","--host","0.0.0.0","--port","8000"]
