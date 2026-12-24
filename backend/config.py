from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
FRONTEND = ROOT / "frontend"
DATA = ROOT / "qalqan_data"
INVENTORY = ROOT / "lab" / "inventory"
INTERVAL = 3
VERSION = "3.0"
MODE = "synthetic_lab"

# Только шесть заранее заданных связей вымышленной модели.
# Источник, получатель, условная сложность, стоимость ограничения.
EDGES = {
    "E1": ("A", "B", 2, 2),
    "E2": ("A", "C", 3, 2),
    "E3": ("B", "D", 2, 2),
    "E4": ("C", "D", 3, 2),
    "E5": ("D", "E", 4, 3),
    "E6": ("B", "E", 3, 2),
}
INITIAL = {key: key != "E6" for key in EDGES}
