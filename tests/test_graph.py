import itertools
import unittest

from backend.config import EDGES, INITIAL
from backend.core.defense_engine import analyze
from backend.core.graph_engine import routes


class GraphTests(unittest.TestCase):
    def test_start(self):
        r = analyze(INITIAL)
        self.assertEqual([p["difficulty"] for p in r["paths"]], [8, 10])
        self.assertEqual((r["cut"], r["cut_cost"]), (["E5"], 3))

    def test_tie_prefers_e6(self):
        r = analyze(dict(INITIAL, E5=False, E6=True))
        self.assertEqual((r["cut"], r["cut_cost"]), (["E6"], 2))

    def test_all_64_states(self):
        trials = [dict(zip(EDGES, bits)) for bits in itertools.product((False, True), repeat=6)]
        for flags in trials:
            r = analyze(flags)
            after = {k: on and k not in r["cut"] for k, on in flags.items()}
            self.assertEqual(routes(after), [])
            self.assertEqual(r["forecast"], 0)
            self.assertEqual(sum(EDGES[k][3] for k in r["cut"]), r["cut_cost"])
            for trial in trials:
                cost = sum(EDGES[k][3] for k in flags if flags[k] and not trial[k])
                if cost < r["cut_cost"]:
                    self.assertTrue(routes({k: flags[k] and trial[k] for k in flags}))
