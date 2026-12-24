"""Машиночитаемый отчёт без скрытого пересчёта графа."""
from backend.config import VERSION


def make_report(snapshot):
    history = snapshot["history"]
    return {
        "version": VERSION,
        "model_only": True,
        "weights": ["from", "to", "difficulty", "control_cost"],
        "last_background_change": next(
            (row for row in history if row["elapsed_ms"] is not None), None),
        **snapshot,
    }
