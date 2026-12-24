from fastapi import APIRouter
from fastapi.responses import FileResponse, JSONResponse

from backend.config import FRONTEND, MODE, VERSION
from backend.services.reports import make_report


def create_router(lab):
    router = APIRouter()

    @router.get("/")
    def index():
        return FileResponse(FRONTEND / "index.html")

    @router.get("/health")
    def health():
        return {"status": "error" if lab.error else "ok",
                "mode": MODE, "version": VERSION}

    @router.get("/api/status")
    def status():
        return lab.status()

    @router.get("/api/scan")
    def scan():
        return lab.snapshot()

    @router.get("/api/inventory")
    def inventory():
        return lab.status()["inventory"]

    @router.get("/api/signals")
    def signals():
        return lab.status()["signal_events"]

    @router.get("/api/report")
    def report():
        return JSONResponse(make_report(lab.status()), headers={
            "Content-Disposition": 'attachment; filename="QALQAN-report.json"'})

    return router
