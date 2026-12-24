"""Состояния пяти локальных демо-источников. Сетевых запросов нет."""
import json
import time
import sqlite3
from contextlib import closing
from datetime import datetime, timezone

TTL = 12


def setup(path):
    with closing(sqlite3.connect(path)) as db, db:
        db.execute("""CREATE TABLE IF NOT EXISTS signal_state(
            node TEXT PRIMARY KEY, status TEXT NOT NULL, seen REAL)""")
        db.execute("""CREATE TABLE IF NOT EXISTS signal_events(
            id INTEGER PRIMARY KEY, stamp TEXT NOT NULL, node TEXT NOT NULL,
            previous TEXT NOT NULL, status TEXT NOT NULL, kind TEXT NOT NULL)""")


def observe(folder, node, now, seen):
    path = folder / (node + ".json")
    try:
        with path.open("r", encoding="utf-8-sig") as handle:
            obj = json.loads(handle.read(4097))
        stamp = obj["ts"]
        if (obj["node"] != node or obj["demo"] is not True
                or type(stamp) not in (int, float) or not 0 < stamp <= now + 2):
            raise ValueError("Invalid demo signal")
        return ("live" if now - stamp <= TTL else "stale"), stamp
    except FileNotFoundError:
        if seen is None:
            return "model", None
        return ("stale" if now - seen > TTL else "live"), seen
    except (ValueError, TypeError, KeyError, OSError, RecursionError):
        return "invalid", seen


def collect(path, folder, stamp, now=None):
    now = time.time() if now is None else now
    inventory = {}
    with closing(sqlite3.connect(path)) as db, db:
        db.row_factory = sqlite3.Row
        db.execute("BEGIN IMMEDIATE")
        for node in "ABCDE":
            row = db.execute("SELECT status, seen FROM signal_state WHERE node=?", (node,)).fetchone()
            prev, seen = tuple(row) if row else ("model", None)
            status, last = observe(folder, node, now, seen)
            if row is None or (prev, seen) != (status, last):
                db.execute("INSERT OR REPLACE INTO signal_state VALUES (?,?,?)", (node,status,last))
            if prev != status and status != "model":
                kind = {"invalid":"invalid", "stale":"lost", "live":"restored"}[status]
                if prev == "model" and status == "live":
                    kind = "connected"
                db.execute("""INSERT INTO signal_events(stamp,node,previous,status,kind)
                              VALUES (?,?,?,?,?)""", (stamp,node,prev,status,kind))
            inventory[node] = {
                "status": status,
                "last_seen": datetime.fromtimestamp(last, timezone.utc).isoformat() if last else None,
                "age_sec": max(0, int(now - last)) if last else None,
                "source": f"lab/inventory/{node}.json",
            }
        events = [dict(row) for row in db.execute(
            "SELECT * FROM signal_events ORDER BY id DESC LIMIT 50")]
    return {"inventory":inventory, "signal_events":events, "signal_ttl":TTL,
            "nodes":{k:v["status"] for k,v in inventory.items()}}
