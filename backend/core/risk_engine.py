"""Две разные шкалы. Все величины условные."""
from backend.config import EDGES


def difficulty(links):
    return sum(EDGES[key][2] for key in links)


def measure_cost(links):
    return sum(EDGES[key][3] for key in links)
