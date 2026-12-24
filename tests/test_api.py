import json
import tempfile
import unittest
from pathlib import Path

import httpx

from backend.config import ROOT
from backend.main import create_app


class ApiTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        self.app = create_app(self.root, self.root / "signals", interval=30)
        ctx = self.app.router.lifespan_context(self.app)
        await ctx.__aenter__()
        self.addAsyncCleanup(ctx.__aexit__, None, None, None)
        transport = httpx.ASGITransport(app=self.app)
        self.client = httpx.AsyncClient(transport=transport, base_url="http://127.0.0.1")
        self.addAsyncCleanup(self.client.aclose)

    async def test_pages(self):
        for path in ("/", "/static/css/style.css", "/static/js/translations.js",
                     "/static/js/graph.js", "/static/js/app.js", "/health"):
            res = await self.client.get(path)
            self.assertEqual(res.status_code, 200, path)
            self.assertTrue(res.text)

    async def test_demo(self):
        plan = (ROOT / "lab" / "scenarios" / "demo.json").read_text(encoding="utf-8-sig")
        for item in json.loads(plan)["steps"]:
            response = await self.client.post("/api/demo/" + item["action"])
            after = response.json()["after"]
            self.assertEqual(after["path_count"], item["paths"])
            self.assertEqual(after["cut"], item["cut"])
            self.assertEqual(after["cut_cost"], item["cost"])
        res = (await self.client.get("/api/history?limit=2")).json()
        self.assertEqual([e["new_count"] for e in res], [0, 1])
        report = (await self.client.get("/api/report")).json()
        self.assertTrue(report["model_only"])
        self.assertEqual(report["path_count"], 0)

    async def test_status_is_passive(self):
        (self.root / "model.json").write_text("{}", encoding="utf-8")
        self.assertEqual((await self.client.get("/api/status")).json()["path_count"], 2)
        self.assertEqual((await self.client.get("/api/scan")).status_code, 503)
        self.assertEqual((await self.client.get("/api/status")).status_code, 503)

    async def test_invalid_requests(self):
        self.assertEqual((await self.client.post("/api/demo/other")).status_code, 404)
        req = await self.client.post("/api/demo/reset", headers={"Origin": "https://example.org"})
        self.assertEqual(req.status_code, 403)
        self.assertEqual((await self.client.get("/api/history?limit=9999")).status_code, 422)
