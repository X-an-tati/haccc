"""Перебор путей внутри фиксированного учебного графа."""
from backend.config import EDGES
from backend.core.risk_engine import difficulty


def routes(flags):
    """Все простые пути от A до E в маленьком учебном графе."""
    found = []

    def walk(nodes, links):
        if nodes[-1] == "E":
            found.append(dict(nodes=nodes, edges=links, difficulty=difficulty(links)))
            return
        for key, (src, dst, _, _) in EDGES.items():
            if flags[key] and src == nodes[-1] and dst not in nodes:
                walk(nodes + [dst], links + [key])

    walk(["A"], [])
    return sorted(found, key=lambda path: path["difficulty"])
