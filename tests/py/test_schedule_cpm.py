"""The shared parity cases on the validator's side: every date, float, chain and finding as written by hand
in tests/fixtures/schedule/parity/. tests/js/test-schedule.mjs runs the same cases on the page's module."""
import glob
import json
import os
import sys
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
PLUGIN = os.path.join(ROOT, "plugins", "artifacts")
sys.path.insert(0, os.path.join(PLUGIN, "skills", "schedule", "scripts"))

import schedule_cpm as cpm  # noqa: E402
import schedule_model as sm  # noqa: E402

CASES = sorted(glob.glob(os.path.join(ROOT, "tests", "fixtures", "schedule", "parity", "*.schedule.json")))


class Parity(unittest.TestCase):
    def test_every_case(self):
        self.assertTrue(CASES)
        for path in CASES:
            with open(path, encoding="utf-8") as fh:
                case = json.load(fh)
            model, want = case["model"], case["expected"]
            with self.subTest(case=os.path.basename(path)):
                self.assertEqual(sm.validate(model), [])
                run = cpm.schedule(model)
                got = {i: [r["es"], r["ef"], r["ls"], r["lf"], r["float"]] for i, r in run["rows"].items()}
                self.assertEqual(got, want["activities"])
                self.assertEqual(run["finish"], want["finish"])
                self.assertEqual(run["paths"], want["paths"])
                self.assertEqual(sm.findings(model), want["findings"])
                if "variance" in want:
                    self.assertEqual(cpm.variance(run, model["baselines"][-1]), want["variance"])


if __name__ == "__main__":
    unittest.main()
