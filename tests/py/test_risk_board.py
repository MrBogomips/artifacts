"""Tests of the risk board: the figures against the parity cases the page also runs, the sample, the page
assembled from it and what a person changed coming back into the model.

Run by tests/test-risk-board.sh, or: python3 -I -m unittest discover -s tests/py -p "test_risk_board*.py"
"""
import contextlib
import importlib.util
import io
import json
import os
import shutil
import sys
import tempfile
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
PLUGIN = os.path.join(ROOT, "plugins", "artifacts")
SAMPLE = os.path.join(ROOT, "evals", "risk-board", "sample", "shop.risks.json")
CASES = os.path.join(ROOT, "tests", "fixtures", "risk-board", "parity", "findings.json")
sys.path.insert(0, os.path.join(PLUGIN, "shared", "scripts"))

import artifact_page  # noqa: E402
import read_back  # noqa: E402

spec = importlib.util.spec_from_file_location("risk_board_model", os.path.join(PLUGIN, "skills", "risk-board", "scripts", "risk_board_model.py"))
V = importlib.util.module_from_spec(spec)
spec.loader.exec_module(V)


def load(path):
    with open(path, encoding="utf-8") as fh:
        return json.load(fh)


class Figures(unittest.TestCase):
    def test_parity_cases(self):
        for case in load(CASES)["cases"]:
            with self.subTest(case["name"]):
                m = case["model"]
                self.assertEqual(V.validate(m), [])
                self.assertEqual(V.levels(m), case["levels"])
                for r in m["risks"]:
                    self.assertEqual([V.score(r), V.level(m, V.score(r))], case["scores"][r["id"]])
                self.assertEqual([list(f) for f in V.findings(m)], case["findings"])

    def test_the_sample_is_valid_and_has_findings(self):
        m = load(SAMPLE)
        self.assertEqual(V.validate(m), [])
        self.assertEqual(V.findings(m), [("noowner", "R-004"), ("overdue", "R-001"), ("nostrategy", "R-012")])

    def test_every_shape_ends_in_errors(self):
        for shape in ([], None, 5, {}, {"meta": 5, "risks": 5}, {"meta": {"title": "T", "levels": 5, "scale": "x"}, "risks": [5]},
                      {"meta": {"title": "T"}, "categories": 5, "risks": [{"id": 5, "type": [], "probability": "1"}]}):
            self.assertTrue(V.validate(shape), shape)


class PageAndReadBack(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.mkdtemp()
        self.model = os.path.join(self.dir, "shop.risks.json")
        shutil.copy(SAMPLE, self.model)

    def tearDown(self):
        shutil.rmtree(self.dir, ignore_errors=True)

    def test_page_carries_its_code_and_language(self):
        out = os.path.join(self.dir, "p.html")
        with contextlib.redirect_stdout(io.StringIO()):
            self.assertEqual(artifact_page.main([self.model, "--theme", "default", "--out", out]), 0)
        with open(out, encoding="utf-8") as fh:
            page = fh.read()
        self.assertIn('<html lang="en">', page)
        for needle in ("A.views.register(\"risk-board\"", "A.edit = ", 'id="type-meta"'):
            self.assertIn(needle, page)

    def answer(self, edits):
        path = os.path.join(self.dir, "answer.json")
        with open(path, "w", encoding="utf-8") as fh:
            json.dump({"decision": "changes", "edits": edits}, fh)
        return path

    def test_edits_come_back(self):
        new, report = read_back.read_back(PLUGIN, self.answer({"risk:R-004": {"owner": "Bo", "impact": 4, "targetProbability": None}}), self.model, None)
        risk = next(r for r in new["risks"] if r["id"] == "R-004")
        self.assertEqual((risk["owner"], risk["impact"]), ("Bo", 4))
        self.assertNotIn("targetProbability", risk)
        self.assertIn("decision: changes", report)

    def test_a_bad_edit_changes_nothing(self):
        for bad in ({"risk:R-004": {"impact": 9}}, {"risk:R-004": {"strategy": "exploit"}}, {"risk:R-004": {"id": "x"}},
                    {"risk:R-004": {"status": None}}):
            with self.assertRaises(read_back.ReadBackError, msg=str(bad)):
                read_back.read_back(PLUGIN, self.answer(bad), self.model, None)


if __name__ == "__main__":
    unittest.main()
