import asyncio
import sqlite3
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles

from backend.config import DATA, FRONTEND, INTERVAL, INVENTORY, VERSION
from backend.routers import dashboard, history, simulation
from backend.services.monitoring import Lab


def create_app(folder=DATA, inventory=INVENTORY, interval=INTERVAL):
    lab = Lab(folder, inventory, interval)

    @asynccontextmanager
    async def lifespan(app):
        try:
            lab.snapshot(trigger="startup")
        except (OSError, ValueError, sqlite3.Error):
            # Панель покажет ошибку, а фоновая проверка дождётся исправления файла.
            pass
        task = asyncio.create_task(lab.watch())
        try:
            yield
        finally:
            task.cancel()
            await asyncio.gather(task, return_exceptions=True)

    api = FastAPI(title="QALQAN", version=VERSION, lifespan=lifespan,
                  docs_url=None, redoc_url=None)
    api.state.lab = lab

    @api.middleware("http")
    async def local_only(request: Request, call_next):
        host = request.headers.get("host", "")
        if host.split(":")[0] not in {"localhost", "127.0.0.1", "testserver"}:
            return JSONResponse({"detail": "Local only"}, status_code=403)
        if request.method == "POST":
            origin = request.headers.get("origin")
            if origin and origin != "http://" + host:
                return JSONResponse({"detail": "Invalid origin"}, status_code=403)
        try:
            response = await call_next(request)
        except (OSError, ValueError, sqlite3.Error):
            return JSONResponse({"detail": "Check model.json and SQLite"}, status_code=503)
        response.headers["Cache-Control"] = "no-store"
        response.headers["X-Frame-Options"] = "DENY"
        return response


    for module in (dashboard, history, simulation):
        api.include_router(module.create_router(lab))
    api.mount("/static", StaticFiles(directory=FRONTEND), name="static")
    return api
