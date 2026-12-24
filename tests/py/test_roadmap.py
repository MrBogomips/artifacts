"""The roadmap's validator on the parity cases, its page and read_back.py on a board's answer."""
import json
import pathlib
import subprocess
import sys
import tempfile
import unittest

ROOT = pathlib.Path(__file__).resolve().parents[2]
PLUGIN = ROOT / "plugins/artifacts"
sys.path.insert(0, str(PLUGIN / "skills/roadmap/scripts"))
import roadmap_model  # noqa: E402

SAMPLE = ROOT / "evals/roadmap/sample/online-shop.roadmap.json"
PARITY = sorted((ROOT / "tests/fixtures/roadmap/parity").glob("*.json"))


def run(script, *args):
    return subprocess.run([sys.executable, str(PLUGIN / "shared/scripts" / script), *args], capture_output=True, text=True)


class Findings(unittest.TestCase):
    def test_parity_cases(self):
        self.assertTrue(PARITY)
        for path in PARITY:
            case = json.loads(path.read_text(encoding="utf-8"))
            with self.subTest(path.name):
                self.assertEqual(roadmap_model.validate(case["model"]), [])
                self.assertEqual(roadmap_model.findings(case["model"]), case["expected"]["findings"])

    def test_warnings_name_the_initiative(self):
        sample = json.loads(SAMPLE.read_text(encoding="utf-8"))
        self.assertEqual(roadmap_model.validate(sample), [])
        self.assertIn("Warehouse orders (R-08) should have started before today and is still planned",
                      roadmap_model.warnings(sample))


class Page(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.dir = pathlib.Path(self.tmp.name)
        self.model = self.dir / "plan.roadmap.json"
        self.model.write_text(SAMPLE.read_text(encoding="utf-8"), encoding="utf-8")

    def answer(self, edits):
        path = self.dir / "answer.json"
        path.write_text(json.dumps({"edits": edits, "comments": []}), encoding="utf-8")
        return run("read_back.py", str(path), str(self.model))

    def items(self):
        return {i["id"]: i for i in json.loads(self.model.read_text(encoding="utf-8"))["items"]}

    def test_the_page_is_written(self):
        out = self.dir / "page.html"
        done = run("artifact_page.py", str(self.model), "--theme", "default", "--out", str(out))
        self.assertEqual(done.returncode, 0, done.stderr)
        self.assertIn("rm-chart", out.read_text(encoding="utf-8"))

    def test_read_back_writes_only_what_changed(self):
        before = self.items()
        done = self.answer({"item:R-07": {"lane": "ops", "start": "2027-04-12", "end": "2027-06-06"}})
        self.assertEqual(done.returncode, 0, done.stderr)
        after = self.items()
        self.assertEqual(after.pop("R-07"), dict(before.pop("R-07"), lane="ops", start="2027-04-12", end="2027-06-06"))
        self.assertEqual(after, before)

    def test_read_back_refuses_what_the_validator_refuses(self):
        was = self.model.read_text(encoding="utf-8")
        for edits in ({"item:R-07": {"end": "2020-01-01"}}, {"item:R-07": {"lane": "nowhere"}}):
            with self.subTest(edits):
                self.assertEqual(self.answer(edits).returncode, 1)
                self.assertEqual(self.model.read_text(encoding="utf-8"), was)


if __name__ == "__main__":
    unittest.main()
