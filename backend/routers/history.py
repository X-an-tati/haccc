from fastapi import APIRouter, Query
from backend.database import fetch_history


def create_router(lab):
    router = APIRouter()

    @router.get("/api/history")
    def history(limit: int = Query(50, ge=1, le=200)):
        return fetch_history(lab.db, limit)

    return router
