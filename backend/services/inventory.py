"""Только локальные модельные флаги и пять известных сигналов стенда."""
import json
import os
import tempfile
import time
from pathlib import Path

from backend.config import EDGES, INITIAL


def is_empty(path):
    return not path.exists() or not path.read_text(encoding="utf-8-sig").strip()


def write_flags(path, flags):
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as temp:
        temp.write((json.dumps(flags, indent=2) + "\n").encode())
    staging = Path(temp.name)
    try:
        staging.replace(path)
    finally:
        staging.unlink(missing_ok=True)


def prepare(path):
    if is_empty(path):
        write_flags(path, INITIAL)


def read_flags(path):
    with path.open("r", encoding="utf-8-sig") as file:
        flags = json.load(file)
        mtime = os.fstat(file.fileno()).st_mtime_ns
    if (not isinstance(flags, dict) or flags.keys() != EDGES.keys()
            or any(type(v) is not bool for v in flags.values())):
        raise ValueError("Expected boolean values E1 to E6 in model.json")
    return flags, mtime


def read_nodes(folder):
    from backend.services.signals import observe
    now = time.time()
    return {node: observe(folder, node, now, None)[0] for node in "ABCDE"}
