import json
import tempfile
import unittest
from pathlib import Path
from backend import database
from backend.services.signals import collect, setup


class SignalTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.db = self.root / "events.sqlite3"
        self.file = self.root / "B.json"
        database.initialize(self.db)
        setup(self.db)

    def pulse(self, when):
        self.file.write_text(json.dumps(dict(node="B", ts=when, demo=True)), encoding="utf-8")

    def sample(self, when):
        return collect(self.db, self.root, "2026-12-24T10:00:00+00:00", now=when)

    def test_empty(self):
        self.assertEqual(self.sample(100)["signal_events"], [])

    def test_boundary_and_restart(self):
        self.pulse(100)
        self.assertEqual(self.sample(112)["nodes"]["B"], "live")
        self.assertEqual(self.sample(113)["nodes"]["B"], "stale")
        setup(self.db)
        self.sample(130)
        self.pulse(140)
        s = self.sample(141)
        self.assertEqual([e["kind"] for e in s["signal_events"]], ["restored","lost","connected"])
        self.assertEqual(s["inventory"]["B"]["age_sec"], 1)
        self.assertEqual(database.fetch_history(self.db), [])

    def test_disappearing_signal(self):
        self.pulse(100)
        self.sample(100)
        self.file.unlink()
        self.assertEqual(self.sample(113)["signal_events"][0]["kind"],"lost")

    def test_invalid_data(self):
        self.file.write_text('{"node":"B","demo":true,"ts":NaN}',encoding="utf-8")
        self.assertEqual(self.sample(100)["nodes"]["B"], "invalid")
        self.pulse(500)
        self.assertEqual(len(self.sample(100)["signal_events"]),1)
