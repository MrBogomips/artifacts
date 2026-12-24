"""read_back.py on elements added, removed and changed: the cases tests/js/test-edit.mjs runs on the page."""
import json
import pathlib
import sys
import unittest

ROOT = pathlib.Path(__file__).resolve().parents[2]
PLUGIN = ROOT / "plugins/artifacts"
sys.path.insert(0, str(PLUGIN / "shared/scripts"))
import artifact_types  # noqa: E402
import read_back  # noqa: E402

SHARED = json.loads((ROOT / "tests/fixtures/edits/cases.json").read_text(encoding="utf-8"))


class Cases(unittest.TestCase):
    def test_what_the_page_hands_over_gives_the_same_model(self):
        for case in SHARED["cases"]:
            with self.subTest(case["name"]):
                self.assertEqual(read_back.apply_edits(SHARED["base"], case["edits"], SHARED["kinds"]), case["model"])

    def test_hostile_answers_are_refused_and_named(self):
        hostile = [c for c in SHARED["cases"] if "held" in c]
        self.assertTrue(hostile)
        for case in hostile:
            with self.subTest(case["name"]):
                with self.assertRaises(read_back.ReadBackError) as caught:
                    read_back.apply_edits(SHARED["base"], case["held"], SHARED["kinds"])
                self.assertIn(case["refused"], " ".join(caught.exception.problems))

    def test_a_type_that_declares_neither_takes_neither(self):
        kinds = {"item": {"list": "items", "fields": ["name"]}}
        for edits in ({"item:R-01": None}, {"item:R-09": {"+": True, "name": "N"}}):
            with self.subTest(edits), self.assertRaises(read_back.ReadBackError):
                read_back.apply_edits(SHARED["base"], edits, kinds)

    def test_the_report_names_what_was_added_and_removed(self):
        case = next(c for c in SHARED["cases"] if c["name"].startswith("an addition, a removal"))
        report = read_back.differences(SHARED["base"], case["model"], SHARED["kinds"])
        self.assertIn("+ item:R-04 (New)", report)
        self.assertIn("- item:R-01 (One)", report)


class Metadata(unittest.TestCase):
    def check(self, kind):
        problems = []
        out = artifact_types.page_meta({"edits": {"item": kind}, "shared": ["page/edit.js"]}, "t", problems)
        return problems, out

    def test_add_and_remove_are_true_or_false(self):
        kind = {"list": "items", "fields": ["name"], "add": True, "remove": False}
        self.assertEqual(self.check(kind), ([], {"edits": {"item": kind}}))
        for bad in ({"add": "yes"}, {"remove": 1}, {"add": None}):
            with self.subTest(bad):
                self.assertTrue(self.check(dict(kind, **bad))[0])



class NullList(unittest.TestCase):
    def test_a_list_written_null_takes_an_addition(self):
        base = dict(SHARED["base"], milestones=None)
        edit = {"milestone:M1": {"+": True, "name": "M", "date": "2026-03-01"}}
        self.assertEqual(read_back.apply_edits(base, edit, SHARED["kinds"])["milestones"], [{"id": "M1", "name": "M", "date": "2026-03-01"}])

if __name__ == "__main__":
    unittest.main()
