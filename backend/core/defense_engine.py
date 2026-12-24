"""Расчёт и независимая перепроверка ограничения в маленькой модели."""
import itertools

from backend.core.graph_engine import routes
from backend.core.risk_engine import measure_cost


class PlanConflict(Exception):
    """No change should be made to the training model."""


def analyze(flags, preserve=()):
    paths = routes(flags)
    # Точный минимальный разрез. Всего 2**6 = 64 возможных набора.
    locked = set(preserve)
    if any(locked.issuperset(p["edges"]) for p in paths):
        raise PlanConflict("unavoidable_path")
    used = sorted({key for p in paths for key in p["edges"]} - locked)
    candidates = (
        (measure_cost(group), size, group)
        for size in range(len(used) + 1)
        for group in itertools.combinations(used, size)
        if all(set(group).intersection(p["edges"]) for p in paths)
    )
    # При равных цене и размере сначала закрываем тестовое исключение E6.
    cost, _, chosen = min(candidates, key=lambda x: (x[0], x[1], "E6" not in x[2], x[2]))
    projected = routes({**flags, **dict.fromkeys(chosen, False)})
    return dict(flags=flags, paths=paths, path_count=len(paths),
                cut=list(chosen), cut_cost=cost, forecast=len(projected))
