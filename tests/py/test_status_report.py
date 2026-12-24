"""Tests of the status report: the findings against the parity cases (the page runs the same ones), and the
page assembled from the sample, which carries no editing and no saving code.

Run by tests/test-status-report.sh, or: python3 -I -m unittest discover -s tests/py -p "test_status_report*.py"
"""
import contextlib
import glob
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
SAMPLE = os.path.join(ROOT, "evals", "status-report", "sample", "online-shop.status.json")
PARITY = sorted(glob.glob(os.path.join(ROOT, "tests", "fixtures", "status-report", "parity", "*.json")))
sys.path.insert(0, os.path.join(PLUGIN, "shared", "scripts"))

import artifact_page  # noqa: E402
import read_back  # noqa: E402

spec = importlib.util.spec_from_file_location(
    "status_report_model", os.path.join(PLUGIN, "skills", "status-report", "scripts", "status_report_model.py"))
V = importlib.util.module_from_spec(spec)
spec.loader.exec_module(V)


def load(path):
    with open(path, encoding="utf-8") as fh:
        return json.load(fh)


class Findings(unittest.TestCase):
    def test_parity_cases(self):
        self.assertTrue(PARITY)
        for path in PARITY:
            case = load(path)
            self.assertEqual(V.validate(case["model"]), [], path)
            self.assertEqual([[code, key] for code, key, _ in V.findings(case["model"])], case["findings"], path)

    def test_warnings_name_the_milestone(self):
        case = load(os.path.join(ROOT, "tests", "fixtures", "status-report", "parity", "late-milestone.json"))
        self.assertIn("milestone \"Beta\"", V.warnings(case["model"])[0])

    def test_the_sample_is_valid_and_has_a_finding(self):
        self.assertEqual(V.validate(load(SAMPLE)), [])
        self.assertTrue(V.warnings(load(SAMPLE)))

    def test_shapes_end_in_errors_not_in_a_crash(self):
        for shape in ({}, {"meta": 5, "overall": []}, {"meta": {}, "dimensions": 3, "summary": "x", "budget": 1, "sources": [2]},
                      {"meta": {"title": "T", "period": []}, "milestones": [{"id": 4}]}):
            self.assertTrue(V.validate(shape), shape)


class Page(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, self.dir, True)

    def test_page_carries_no_editing_or_saving_code(self):
        out = os.path.join(self.dir, "page.html")
        with contextlib.redirect_stdout(io.StringIO()):
            self.assertEqual(artifact_page.main([SAMPLE, "--theme", "default", "--out", out]), 0)
        with open(out, encoding="utf-8") as fh:
            page = fh.read()
        self.assertIn('<html lang="en">', page)
        self.assertIn("A.views.register", page)
        for marker in ("A.edit = ", "window.claude.use", 'id="shell"', 'id="externals"'):
            self.assertNotIn(marker, page)

    def test_italian_when_the_model_says_nothing(self):
        model = os.path.join(ROOT, "tests", "fixtures", "status-report", "valid", "italian.status.json")
        out = os.path.join(self.dir, "it.html")
        with contextlib.redirect_stdout(io.StringIO()):
            self.assertEqual(artifact_page.main([model, "--theme", "default", "--out", out]), 0)
        with open(out, encoding="utf-8") as fh:
            self.assertIn('<html lang="it">', fh.read())

    def test_read_back_is_refused(self):
        model, answer = os.path.join(self.dir, "a.status.json"), os.path.join(self.dir, "answer.json")
        shutil.copy(SAMPLE, model)
        with open(answer, "w", encoding="utf-8") as fh:
            json.dump({"decision": "approve", "edits": {}}, fh)
        with self.assertRaises(read_back.ReadBackError):
            read_back.read_back(PLUGIN, answer, model, None)


if __name__ == "__main__":
    unittest.main()
