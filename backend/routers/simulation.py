from typing import Literal

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, ConfigDict, Field

from backend.core.defense_engine import PlanConflict


Edge = Literal["E1", "E2", "E3", "E4", "E5", "E6"]


class Selection(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    event_id: int = Field(gt=0)
    preserve: list[Edge] = Field(max_length=6)
    expected_cut: list[Edge] = Field(min_length=1, max_length=6)
    expected_cost: int = Field(gt=0)


def create_router(lab):
    router = APIRouter()

    @router.post("/api/demo/{action}")
    def run_action(action: str):
        if action not in {"apply", "reset", "new-risk"}:
            raise HTTPException(404, "Unknown demo action")
        return lab.change(action)

    @router.post("/api/plans/apply")
    def apply_plan(request: Selection):
        try:
            return lab.apply_plan(request.event_id, request.preserve,
                                  request.expected_cut, request.expected_cost)
        except PlanConflict as exc:
            raise HTTPException(409, str(exc)) from None

    return router
