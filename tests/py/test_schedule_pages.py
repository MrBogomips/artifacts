"""The schedule's page and read_back.py: the page assembled from the sample carries its code and language;
what a person changed comes back into the model and nothing computed with it."""
import contextlib
import io
import json
import os
import shutil
import sys
import tempfile
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
PLUGIN = os.path.join(ROOT, "plugins", "artifacts")
SAMPLE = os.path.join(ROOT, "evals", "schedule", "sample", "online-shop.schedule.json")
sys.path.insert(0, os.path.join(PLUGIN, "shared", "scripts"))

import artifact_page  # noqa: E402
import read_back  # noqa: E402


class Page(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.mkdtemp()
        self.model = os.path.join(self.dir, "plan.schedule.json")
        shutil.copy(SAMPLE, self.model)

    def tearDown(self):
        shutil.rmtree(self.dir, ignore_errors=True)

    def test_the_page_carries_its_code_and_language(self):
        out = os.path.join(self.dir, "page.html")
        with contextlib.redirect_stdout(io.StringIO()):
            self.assertEqual(artifact_page.main([self.model, "--theme", "default", "--out", out]), 0)
        with open(out, encoding="utf-8") as fh:
            page = fh.read()
        for needle in ('<html lang="en">', "A.views.register", "SCH.route", 'id="shell"', 'id="type-meta"'):
            self.assertIn(needle, page)

    def read_back(self, edits):
        answer = os.path.join(self.dir, "answer.json")
        with open(answer, "w", encoding="utf-8") as fh:
            json.dump({"decision": "approve", "edits": edits}, fh)
        with contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()):
            return read_back.main([answer, self.model])

    def activity(self, ident):
        with open(self.model, encoding="utf-8") as fh:
            return next(a for a in json.load(fh)["activities"] if a["id"] == ident)

    def test_a_duration_comes_back_and_nothing_computed(self):
        before = self.activity("A11")
        self.assertEqual(self.read_back({"activity:A11": {"duration": 18}}), 0)
        self.assertEqual(self.activity("A11"), dict(before, duration=18))

    def test_a_progress_with_the_dates_it_took(self):
        self.assertEqual(self.read_back({"activity:A10": {"progress": 100, "start": "2026-12-21", "finish": "2027-01-12"}}), 0)
        self.assertEqual(self.activity("A10")["finish"], "2027-01-12")

    def test_an_edit_that_breaks_the_plan_changes_nothing(self):
        with open(self.model, encoding="utf-8") as fh:
            before = fh.read()
        self.assertEqual(self.read_back({"activity:A10": {"progress": 100}}), 1)
        self.assertEqual(self.read_back({"activity:A10": {"name": "other"}}), 1)
        with open(self.model, encoding="utf-8") as fh:
            self.assertEqual(fh.read(), before)


if __name__ == "__main__":
    unittest.main()
