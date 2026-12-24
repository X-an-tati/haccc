"""Self-contained checks for the QALQAN training model. No live inventory."""
import asyncio
import itertools
import json
import sqlite3
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import httpx

from backend import database
from backend.config import EDGES, INITIAL
from backend.core.defense_engine import PlanConflict, analyze
from backend.core.graph_engine import routes
from backend.core.risk_engine import measure_cost
from backend.main import create_app
from backend.services.inventory import write_flags
from backend.services.monitoring import Lab


class ChoiceTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        app = create_app(self.root, self.root / "signals", interval=60)
        self.lab = app.state.lab
        self.api = httpx.AsyncClient(transport=httpx.ASGITransport(app=app),
                                     base_url="http://127.0.0.1")
        self.addAsyncCleanup(self.api.aclose)
        self.base = self.lab.snapshot()
        self.request = dict(event_id=self.base["history"][0]["id"],
                            preserve=["E5"], expected_cut=["E1","E2"], expected_cost=4)

    async def send(self, **overrides):
        return await self.api.post("/api/plans/apply", json={**self.request, **overrides})

    def check_initial(self):
        self.assertEqual(json.loads(self.lab.file.read_text(encoding="utf-8")), INITIAL)
        self.assertEqual(self.lab.snapshot()["history"], self.base["history"])

    async def test_choice_verified_persisted_and_reversible(self):
        r = await self.send()
        self.assertEqual(r.status_code, 200, r.text)
        result = r.json()
        self.assertTrue(result["verified"])
        self.assertEqual(result["before"]["path_count"], 2)
        self.assertEqual(result["after"]["path_count"], 0)
        self.assertEqual(result["after"]["flags"], dict(INITIAL, E1=False, E2=False))
        expected = {"cost":4,"cut":["E1","E2"],"preserve":["E5"]}
        self.assertEqual(result["applied"], expected)
        h = (await self.api.get("/api/history")).json()[0]
        self.assertEqual(h["kind"], "apply-plan")
        self.assertEqual((h["old_count"], h["new_count"]), (2,0))
        self.assertEqual((await self.api.get("/api/report")).json()["history"][0]["decision"], expected)
        restored = Lab(self.root).snapshot()
        self.assertEqual(restored["history"][0]["decision"], expected)
        self.assertEqual(restored["path_count"], 0)
        reset = (await self.api.post("/api/demo/reset")).json()["after"]
        self.assertEqual(reset["flags"], INITIAL)
        self.assertEqual(reset["history"][1]["decision"], expected)

    async def test_conflicting_links_do_not_change_flags(self):
        response = await self.send(preserve=["E1","E3","E5"])
        self.assertEqual(response.status_code,409)
        self.assertEqual(response.json()["detail"], "unavoidable_path")
        self.check_initial()

    async def test_constraints_and_price_checked_by_server(self):
        for changes in ({"expected_cost":3}, {"expected_cut":["E5"]},
                        {"preserve":["E5","E5"]}, {"preserve":["E6"]},
                        {"expected_cut":["E3","E4"]}):
            self.assertEqual((await self.send(**changes)).status_code,409)
        for changes in ({"expected_cost":True}, {"preserve":["E7"]}, {"extra":1},
                        {"expected_cut":[]}, {"event_id":"1"}):
            self.assertEqual((await self.send(**changes)).status_code,422)
        r = await self.api.post("/api/plans/apply", json=self.request,
                                headers={"Origin":"https://example.org"})
        self.assertEqual(r.status_code,403)
        self.check_initial()

    async def test_outdated_view_refused(self):
        changed = dict(INITIAL, E6=True)
        write_flags(self.lab.file, changed)
        r = await self.send()
        self.assertEqual(r.status_code,409)
        self.assertEqual(r.json()["detail"],"stale_model")
        self.assertEqual(self.lab.snapshot()["flags"],changed)
        self.assertEqual(self.lab.status()["history"][0]["kind"],"external")

    async def test_concurrent_duplicate_rejected(self):
        a,b = await asyncio.gather(self.send(),self.send())
        self.assertEqual(sorted([a.status_code,b.status_code]),[200,409])
        self.assertEqual(len(self.lab.snapshot()["history"]),2)

    async def test_mismatched_readback_does_not_record_success(self):
        with patch("backend.services.monitoring.write_flags",return_value=None):
            r = await self.send()
        self.assertEqual(r.status_code,409)
        self.assertEqual(r.json()["detail"],"verification_failed")
        self.check_initial()

    async def test_record_failure_restores_original_model(self):
        record = database.record
        def fail_on_decision(*args, **kwargs):
            if kwargs.get("decision"):
                raise sqlite3.OperationalError("test storage failure")
            return record(*args, **kwargs)
        with patch("backend.database.record",side_effect=fail_on_decision):
            r = await self.send()
        self.assertEqual(r.status_code,503)
        self.check_initial()


class ExhaustiveChoices(unittest.TestCase):
    def test_all_states_and_kept_sets(self):
        choices = [[k for k,b in zip(EDGES,bits) if b]
                   for bits in itertools.product((False,True),repeat=6)]
        for enabled in choices:
            flags = {k:k in enabled for k in EDGES}
            candidates = [(measure_cost(cut),len(cut),"E6" not in cut,cut) for cut in choices
                          if not routes({k:flags[k] and k not in cut for k in EDGES})]
            for keep in choices:
                valid = [item for item in candidates if set(item[3]).isdisjoint(keep)]
                if not valid:
                    with self.assertRaises(PlanConflict):
                        analyze(flags,keep)
                    continue
                best = min(valid)
                got = analyze(flags,keep)
                self.assertEqual((got["cut_cost"],got["cut"],got["forecast"]),
                                 (best[0],best[3],0))
