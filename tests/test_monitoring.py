import asyncio
import json
import sqlite3
import tempfile
import time
import unittest
from contextlib import closing
from pathlib import Path

from backend.config import INITIAL
from backend.services.inventory import read_nodes, write_flags
from backend.services.monitoring import Lab


class MonitoringTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.folder = Path(tmp.name)

    def test_empty_placeholders(self):
        (self.folder / "model.json").write_text(" ", encoding="utf-8-sig")
        (self.folder / "events.sqlite3").touch()
        lab = Lab(self.folder)
        self.assertEqual(lab.snapshot()["flags"], INITIAL)
        self.assertEqual(len(lab.snapshot()["history"]), 1)

    def test_existing_history(self):
        db_path = self.folder / "events.sqlite3"
        with closing(sqlite3.connect(db_path)) as db, db:
            db.execute("""CREATE TABLE events (
              id INTEGER PRIMARY KEY, stamp TEXT, kind TEXT,
              old_count INTEGER, new_count INTEGER, changed TEXT, snapshot TEXT)""")
            db.execute("INSERT INTO events VALUES(1, '2026-12-23', 'start', NULL, 2, '', ?)",
                       (json.dumps(INITIAL),))
        lab = Lab(self.folder)
        self.assertEqual(len(lab.snapshot()["history"]), 1)
        lab.change("apply")
        snapshot = Lab(self.folder).snapshot()
        self.assertEqual(snapshot["path_count"], 0)
        self.assertEqual(snapshot["history"][1]["stamp"], "2026-12-23")

    def test_bad_input_is_preserved(self):
        p = self.folder / "model.json"
        p.write_text("not json", encoding="utf-8")
        lab = Lab(self.folder)
        with self.assertRaises(ValueError):
            lab.snapshot()
        self.assertEqual(p.read_text(), "not json")
        write_flags(p, INITIAL)
        self.assertEqual(lab.snapshot()["path_count"], 2)
        self.assertFalse(lab.error)

    def test_signals(self):
        def emit(node, age):
            (self.folder / (node + ".json")).write_text(
                json.dumps({"ts":time.time()-age, "demo":True, "node":node}), encoding="utf-8")
        emit("A", 0)
        emit("B", 40)
        (self.folder / "C.json").write_text("{}", encoding="utf-8")
        self.assertEqual(read_nodes(self.folder), dict(A="live", B="stale", C="invalid",
                                                      D="model", E="model"))

    def test_background_change(self):
        async def run():
            lab = Lab(self.folder, interval=0.05)
            lab.change("apply")
            watcher = asyncio.create_task(lab.watch())
            try:
                write_flags(lab.file, dict(INITIAL, E5=False, E6=True))
                for _ in range(100):
                    await asyncio.sleep(.02)
                    if lab.status()["path_count"] == 1:
                        break
                item = lab.status()["history"][0]
                self.assertEqual((item["trigger"], item["kind"], item["changed"]),
                                 ("background", "external", "E6"))
                self.assertEqual((item["old_count"], item["new_count"]), (0,1))
                self.assertIsNotNone(item["elapsed_ms"])
            finally:
                watcher.cancel()
                await asyncio.gather(watcher, return_exceptions=True)
        asyncio.run(run())
