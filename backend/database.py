"""Формат events совместим с предыдущей версией QALQAN."""
import json
import sqlite3
from contextlib import closing

from backend.config import EDGES


def initialize(path):
    with closing(sqlite3.connect(path)) as db, db:
        db.execute("""CREATE TABLE IF NOT EXISTS events (
            id INTEGER PRIMARY KEY, stamp TEXT, kind TEXT,
            old_count INTEGER, new_count INTEGER,
            changed TEXT, snapshot TEXT)""")
        db.execute("""CREATE TABLE IF NOT EXISTS observations (
            event_id INTEGER PRIMARY KEY REFERENCES events(id),
            trigger TEXT NOT NULL, elapsed_ms INTEGER)""")
        # Additive migration. Historical rows do not need conversion.
        db.execute("""CREATE TABLE IF NOT EXISTS plan_decisions (
            event_id INTEGER PRIMARY KEY REFERENCES events(id),
            preserve_json TEXT NOT NULL, cost INTEGER NOT NULL)""")


def history(db, limit=50):
    rows = db.execute("""SELECT e.id, e.stamp, e.kind, e.old_count,
                      e.new_count, e.changed, o.trigger, o.elapsed_ms, d.preserve_json, d.cost
                      FROM events e LEFT JOIN observations o ON o.event_id=e.id
                      LEFT JOIN plan_decisions d ON d.event_id=e.id
                      ORDER BY e.id DESC LIMIT ?""", (limit,))
    result = []
    for row in rows:
        item = dict(row)
        kept, cost = item.pop("preserve_json"), item.pop("cost")
        if kept is not None:
            item["decision"] = {"preserve": json.loads(kept), "cost": cost,
                                "cut": item["changed"].split(", ")}
        result.append(item)
    return result


def fetch_history(path, limit=50):
    with closing(sqlite3.connect(path)) as db:
        db.row_factory = sqlite3.Row
        return history(db, limit)


def record(path, flags, count, stamp, event, trigger, elapsed_ms, decision=None):
    with closing(sqlite3.connect(path)) as db, db:
        db.row_factory = sqlite3.Row
        db.execute("BEGIN IMMEDIATE")
        last = db.execute("SELECT * FROM events ORDER BY id DESC LIMIT 1").fetchone()
        previous = json.loads(last["snapshot"]) if last else flags
        if decision is not None:
            if not last or last["id"] != decision["event_id"]:
                raise ValueError("Stale journal entry")
            expected = {**previous, **dict.fromkeys(decision["cut"], False)}
            if expected != flags or flags == previous or count != 0:
                raise ValueError("Unverified plan")
        if not last or previous != flags:
            keys = [k for k in EDGES if previous.get(k) != flags[k]]
            cur = db.execute("""INSERT INTO events
                    (stamp, kind, old_count, new_count, changed, snapshot)
                    VALUES(?,?,?,?,?,?)""",
                    (stamp, event if last else "start",
                     last["new_count"] if last else None, count,
                     ", ".join(keys), json.dumps(flags, sort_keys=True)))
            if decision is not None:
                db.execute("INSERT INTO plan_decisions VALUES (?,?,?)",
                           (cur.lastrowid, json.dumps(decision["preserve"]), decision["cost"]))
            measured = last and event == "external" and trigger == "background"
            db.execute("INSERT INTO observations VALUES (?,?,?)",
                       (cur.lastrowid, trigger, elapsed_ms if measured else None))
        return history(db)
