import asyncio
import sqlite3
import threading
import time
from datetime import datetime, timezone
from pathlib import Path

from backend import database
from backend.config import EDGES, INITIAL, INTERVAL, MODE
from backend.core.defense_engine import PlanConflict, analyze
from backend.services.inventory import prepare, read_flags, write_flags
from backend.services import signals
from backend.services.summary import summarize


class Lab:
    def __init__(self, folder, inventory=None, interval=INTERVAL):
        folder = Path(folder)
        folder.mkdir(exist_ok=True, parents=True)
        self.file = folder / "model.json"
        self.db = folder / "events.sqlite3"
        self.inventory = inventory or folder / "inventory"
        self.interval = interval
        self.lock = threading.RLock()
        self.error = False
        self.cached = None
        prepare(self.file)
        database.initialize(self.db)
        signals.setup(self.db)

    def snapshot(self, event="external", trigger="manual", decision=None):
        with self.lock:
            try:
                flags, mtime = read_flags(self.file)
                data = analyze(flags)
                detected = time.time_ns()
                stamp = datetime.now(timezone.utc).isoformat(timespec="milliseconds")
                elapsed = (detected - mtime) // 1_000_000
                if decision is not None and (flags != decision["target"] or data["path_count"]):
                    raise PlanConflict("verification_failed")
                readings = signals.collect(self.db, self.inventory, stamp)
                history = database.record(
                    self.db, flags, data["path_count"], stamp, event, trigger,
                    elapsed if elapsed >= 0 else None, decision=decision)
                self.cached = dict(data, history=history, checked_at=stamp, edges=EDGES,
                                   source="qalqan_data/model.json", mode=MODE,
                                   interval=self.interval, can_apply_plan=True, **readings)
                self.cached["summary"] = summarize(self.cached)
            except (OSError, ValueError, sqlite3.Error):
                self.error = True
                raise
            self.error = False
            return self.cached

    def status(self):
        # Отображение панели само по себе не инициирует проверку.
        with self.lock:
            if self.error or self.cached is None:
                raise ValueError("No valid snapshot")
            return self.cached

    def change(self, action):
        with self.lock:
            if action not in ("reset", "new-risk", "apply"):
                raise ValueError("Unknown action")
            before = self.snapshot()
            flags = before["flags"].copy()
            if action == "reset":
                flags = INITIAL.copy()
            elif action == "new-risk":
                flags["E6"] = True
            else:
                for key in before["cut"]:
                    flags[key] = False
            if flags != before["flags"]:
                if read_flags(self.file)[0] != before["flags"]:
                    raise ValueError("Model changed during update")
                write_flags(self.file, flags)
            after = self.snapshot(action, "button")
            return {"before": before, "after": after}

    def apply_plan(self, event_id, preserve, expected_cut, expected_cost):
        """Only change the six flags in the local demo model, never a container."""
        with self.lock:
            before = self.snapshot()
            if before["history"][0]["id"] != event_id or not before["path_count"]:
                raise PlanConflict("stale_model")
            used = {k for p in before["paths"] for k in p["edges"]}
            if len(preserve) != len(set(preserve)) or not set(preserve) <= used:
                raise PlanConflict("invalid_selection")
            proposal = analyze(before["flags"], preserve)
            if (proposal["forecast"] or proposal["cut"] != sorted(expected_cut)
                    or expected_cost != proposal["cut_cost"]):
                raise PlanConflict("preview_mismatch")
            flags = {**before["flags"], **dict.fromkeys(proposal["cut"], False)}
            decision = dict(event_id=event_id, preserve=sorted(preserve), target=flags,
                            cut=proposal["cut"], cost=proposal["cut_cost"])
            if read_flags(self.file)[0] != before["flags"]:
                raise PlanConflict("stale_model")
            write_flags(self.file, flags)
            try:
                # Read the saved file again. Record a decision only after verification.
                after = self.snapshot("apply-plan", "button", decision)
            except (OSError, ValueError, sqlite3.Error, PlanConflict):
                self.error = True
                # Do not overwrite a newer change made outside this instance.
                if read_flags(self.file)[0] == flags:
                    write_flags(self.file, before["flags"])
                self.snapshot()
                raise
            return {"before": before, "after": after,
                    "verified": True, "applied": after["history"][0]["decision"]}

    async def watch(self):
        while True:
            await asyncio.sleep(self.interval)
            try:
                await asyncio.to_thread(self.snapshot, "external", "background")
            except (ValueError, OSError, sqlite3.Error):
                # Следующий цикл автоматически повторит проверку.
                continue
