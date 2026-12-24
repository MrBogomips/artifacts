"""Tests of the agile board's page and of read_back.py: the page assembled from the sample carries its
views, editing and Save code and the right language; a diagram page carries none of it; what a person
changed comes back into the model as differences, and a bad answer changes nothing.

Run by tests/test-agile-board.sh, or: python3 -I -m unittest discover -s tests/py -p "test_agile*.py"
"""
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
SAMPLE = os.path.join(ROOT, "evals", "agile-board", "sample", "booking.board.json")
ERD = os.path.join(ROOT, "tests", "fixtures", "erd", "valid", "small.erd.json")
sys.path.insert(0, os.path.join(PLUGIN, "shared", "scripts"))

import artifact_page  # noqa: E402
import read_back  # noqa: E402

with open(SAMPLE, encoding="utf-8") as fh:
    BASE = json.load(fh)
EDIT_CODE = ("A.views.register", "window.claude.use", "A.edit = ", 'id="shell"', 'id="type-meta"')


def assemble_file(path, theme="default"):
    out = os.path.join(tempfile.mkdtemp(), "page.html")
    with contextlib.redirect_stdout(io.StringIO()):
        code = artifact_page.main([path, "--theme", theme, "--out", out])
    if code:
        raise AssertionError("assembly failed for %s" % path)
    with open(out, encoding="utf-8") as fh:
        return fh.read()


class Pages(unittest.TestCase):
    def test_board_page_carries_its_code_and_language(self):
        page = assemble_file(SAMPLE)
        self.assertIn('<html lang="it">', page)
        self.assertIn("<title>Prenotazione Sale</title>", page)
        for needle in EDIT_CODE:
            self.assertIn(needle, page)

    def test_english_model_makes_an_english_page(self):
        d = tempfile.mkdtemp()
        m = json.loads(json.dumps(BASE))
        m["meta"]["lang"] = "en"
        path = os.path.join(d, "x.board.json")
        with open(path, "w", encoding="utf-8") as fh:
            json.dump(m, fh)
        self.assertIn('<html lang="en">', assemble_file(path))

    def test_a_diagram_page_carries_no_editing_views_or_save_code(self):
        page = assemble_file(ERD)
        for needle in EDIT_CODE + ("views-body", "save-page", "edit-bar"):
            self.assertNotIn(needle, page)


class ReadBack(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.mkdtemp()
        self.model = os.path.join(self.dir, "plan.board.json")
        shutil.copy(SAMPLE, self.model)

    def tearDown(self):
        shutil.rmtree(self.dir, ignore_errors=True)

    def text(self):
        with open(self.model, encoding="utf-8") as fh:
            return fh.read()

    def answer(self, value):
        path = os.path.join(self.dir, "answer.json")
        with open(path, "w", encoding="utf-8") as fh:
            json.dump(value, fh)
        return path

    def run_back(self, source):
        return read_back.read_back(PLUGIN, source, self.model, None)

    def test_answer_is_applied_as_differences(self):
        new, report = self.run_back(self.answer({
            "decision": "changes",
            "edits": {"item:1.1": {"assignee": "gr", "estimate": None}, "rule:story": {"value": 0.8}},
            "comments": [{"key": "item:2.1", "element": "2.1", "text": "why"}]}))
        item = next(i for i in new["items"] if i["id"] == "1.1")
        self.assertEqual(item["assignee"], "gr")
        self.assertNotIn("estimate", item)
        self.assertEqual(new["estimation"]["rules"][0]["value"], 0.8)
        self.assertIn("decision: changes", report)
        self.assertIn("comment item:2.1 (2.1): why", report)
        self.assertTrue(any(line.startswith("item:1.1 assignee: lf -> gr") for line in report))

    def test_saved_page_replaces_the_model(self):
        edited = json.loads(json.dumps(BASE))
        edited["items"][0]["status"] = "risk"
        path = os.path.join(self.dir, "edited.board.json")
        with open(path, "w", encoding="utf-8") as fh:
            json.dump(edited, fh)
        page = os.path.join(self.dir, "saved.html")
        with open(page, "w", encoding="utf-8") as fh:
            fh.write(assemble_file(path))
        new, report = self.run_back(page)
        self.assertEqual(new["items"][0]["status"], "risk")
        self.assertEqual(report, ["item:%s status: %s -> risk" % (BASE["items"][0]["id"], BASE["items"][0].get("status"))])

    def test_bad_answers_change_nothing(self):
        before = self.text()
        for bad in ({"edits": {"item:nope": {"status": "done"}}},
                    {"edits": {"item:1.1": {"title": "other"}}},
                    {"edits": {"item:1.1": {"status": "finished"}}},
                    {"edits": {"person:lf": {"name": "x"}}},
                    {"decision": "maybe", "edits": {}},
                    {"edits": []}):
            with self.assertRaises(read_back.ReadBackError, msg=str(bad)):
                self.run_back(self.answer(bad))
        self.assertEqual(self.text(), before)

    def test_not_a_page(self):
        page = os.path.join(self.dir, "other.html")
        with open(page, "w", encoding="utf-8") as fh:
            fh.write("<html></html>")
        with self.assertRaises(read_back.ReadBackError):
            self.run_back(page)

    def test_a_type_without_edits_is_refused(self):
        path = os.path.join(self.dir, "a.erd.json")
        shutil.copy(ERD, path)
        with self.assertRaises(read_back.ReadBackError):
            read_back.read_back(PLUGIN, self.answer({"edits": {}}), path, None)


if __name__ == "__main__":
    unittest.main()


def run_cli(module_file, args, stdin=None, env=None):
    """A script of the plugin as a command: (exit status, stdout, stderr)."""
    import subprocess
    done = subprocess.run([sys.executable, "-I", module_file] + args, input=stdin, capture_output=True, text=True,
                          env=dict(os.environ, **(env or {})), encoding="utf-8", errors="backslashreplace")
    return done.returncode, done.stdout, done.stderr


ASM = os.path.join(PLUGIN, "shared", "scripts", "artifact_page.py")
RB = os.path.join(PLUGIN, "shared", "scripts", "read_back.py")


class Writes(unittest.TestCase):
    """A file is replaced whole or not at all: nothing is opened for writing before the text is encoded."""

    def setUp(self):
        self.dir = tempfile.mkdtemp()

    def tearDown(self):
        shutil.rmtree(self.dir, ignore_errors=True)

    def path(self, name, text="old"):
        p = os.path.join(self.dir, name)
        with open(p, "w", encoding="utf-8") as fh:
            fh.write(text)
        return p

    def text(self, p):
        with open(p, encoding="utf-8") as fh:
            return fh.read()

    def test_a_page_that_cannot_be_encoded_leaves_the_file_as_it_was(self):
        out = self.path("page.html")
        with self.assertRaises(artifact_page.AssemblyError):
            artifact_page.write_page(out, "a\ud800b")
        self.assertEqual(self.text(out), "old")
        self.assertEqual(os.listdir(self.dir), ["page.html"])

    def test_a_model_with_a_lone_surrogate_is_refused_and_nothing_is_written(self):
        model = self.path("x.board.json", json.dumps(BASE).replace('"Prenotazione Sale"', '"a\\ud800b"'))
        out = self.path("page.html")
        code, _, err = run_cli(ASM, [model, "--theme", "default", "--out", out])
        self.assertEqual(code, 1, err)
        self.assertNotIn("Traceback", err)
        self.assertEqual(self.text(out), "old")

    def test_read_back_refuses_a_surrogate_and_keeps_the_model(self):
        model = self.path("x.board.json", json.dumps(BASE))
        for answer in ({"decision": "changes", "comments": [{"key": "item:1.1", "element": "e", "text": "a\ud800"}], "edits": {}},
                       {"edits": {"item:1.1": {"assignee": "\udc00"}}}):
            ans = self.path("a.json", json.dumps(answer).replace("\\ud800", "\\ud800"))
            code, _, err = run_cli(RB, [ans, model])
            self.assertEqual(code, 1, err)
            self.assertNotIn("Traceback", err)
            self.assertEqual(self.text(model), json.dumps(BASE))

    def test_reports_print_whatever_the_terminal_encoding(self):
        model = self.path("x.board.json", json.dumps(BASE))
        ans = self.path("a.json", json.dumps({"decision": "changes", "comments": [{"key": "item:1.1", "element": "e", "text": "caff\u00e8"}], "edits": {}}))
        code, out, err = run_cli(RB, [ans, model], env={"PYTHONIOENCODING": "ascii"})
        self.assertEqual(code, 0, err)
        self.assertIn("caff", out)

    def test_read_back_writes_through_a_temporary_file(self):
        model = self.path("x.board.json", json.dumps(BASE))
        ans = self.path("a.json", json.dumps({"edits": {"item:1.1": {"assignee": "gr"}}}))
        code, _, err = run_cli(RB, [ans, model])
        self.assertEqual(code, 0, err)
        self.assertEqual(sorted(os.listdir(self.dir)), ["a.json", "x.board.json"])
        self.assertEqual(json.loads(self.text(model))["items"][0]["assignee"], "gr")


class NotFinite(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.mkdtemp()

    def tearDown(self):
        shutil.rmtree(self.dir, ignore_errors=True)

    def write(self, name, text):
        p = os.path.join(self.dir, name)
        with open(p, "w", encoding="utf-8") as fh:
            fh.write(text)
        return p

    def test_the_assembler_refuses_nan_and_infinity(self):
        text = json.dumps(BASE)
        for token in ("NaN", "Infinity", "-Infinity", "1e999"):
            model = self.write("x.board.json", text.replace('"estimate": 5', '"estimate": ' + token, 1))
            self.assertIn(token, open(model, encoding="utf-8").read())
            code, _, err = run_cli(ASM, [model, "--theme", "default", "--out", os.path.join(self.dir, "p.html")])
            self.assertEqual(code, 1, token)
            self.assertNotIn("Traceback", err)
            self.assertFalse(os.path.exists(os.path.join(self.dir, "p.html")))

    def test_the_validator_command_refuses_them(self):
        model = self.write("x.board.json", json.dumps(BASE).replace('"estimate": 5', '"estimate": NaN', 1))
        code, _, err = run_cli(os.path.join(PLUGIN, "skills", "agile-board", "scripts", "agile_board_model.py"), [model])
        self.assertEqual(code, 1, err)
        self.assertNotIn("Traceback", err)

    def test_read_back_refuses_them_in_an_answer_and_in_the_model(self):
        model = self.write("x.board.json", json.dumps(BASE))
        for token in ("NaN", "Infinity", "1e999"):
            ans = self.write("a.json", '{"edits": {"item:1.1": {"estimate": %s}}}' % token)
            code, _, err = run_cli(RB, [ans, model])
            self.assertEqual(code, 1, token)
            self.assertNotIn("Traceback", err)
            self.assertEqual(open(model, encoding="utf-8").read(), json.dumps(BASE))
        bad = self.write("y.board.json", json.dumps(BASE).replace('"estimate": 5', '"estimate": NaN', 1))
        ans = self.write("a.json", '{"edits": {"item:1.1": {"assignee": "gr"}}}')
        code, _, err = run_cli(RB, [ans, bad])
        self.assertEqual(code, 1, err)
        self.assertNotIn("Traceback", err)


class AnswerShapes(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.mkdtemp()
        self.model = os.path.join(self.dir, "plan.board.json")
        shutil.copy(SAMPLE, self.model)

    def tearDown(self):
        shutil.rmtree(self.dir, ignore_errors=True)

    def back(self, answer):
        path = os.path.join(self.dir, "answer.json")
        with open(path, "w", encoding="utf-8") as fh:
            json.dump(answer, fh)
        return read_back.read_back(PLUGIN, path, self.model, None)

    def test_a_wrapped_answer_is_unwrapped(self):
        inner = {"decision": "changes", "comments": [], "edits": {"item:1.1": {"assignee": "gr"}}}
        new, report = self.back({"value": inner, "summary": "Changes requested, 1 edit, 0 comments", "sent": True})
        self.assertEqual(new["items"][0]["assignee"], "gr")
        self.assertIn("decision: changes", report)

    def test_an_answer_that_says_nothing_or_too_much_is_refused(self):
        for bad in ({}, {"summary": "x"}, {"decision": "approve", "foo": 1}, {"value": 5}, {"value": []},
                    {"value": {"decision": "approve", "foo": 1}}, {"comments": "x"}, {"decision": None}):
            with self.assertRaises(read_back.ReadBackError, msg=str(bad)):
                self.back(bad)

    def test_a_bare_decision_or_comments_alone_are_answers(self):
        new, report = self.back({"decision": "approve"})
        self.assertEqual(report, ["no changes", "decision: approve"])
        self.assertEqual(new["items"], BASE["items"])


class AssemblerNeverFails(unittest.TestCase):
    """A JSON model of any shape ends in a list of problems, never in a traceback."""

    SHAPES = [[], None, 5, "x", True, {}, {"meta": 5}, {"meta": {"title": 5}}, {"meta": {"title": "T"}, "description": 5},
              {"meta": {"title": "T"}, "sprints": 5, "epics": "x", "items": {}}, {"meta": {"title": "T"}, "sprints": [5], "epics": [None], "items": [[]]},
              {"meta": {"title": "T", "lang": []}, "sprints": [], "epics": [], "items": []},
              {"meta": {"title": "T"}, "sprints": [{"id": "S", "name": "S", "start": "2026-01-05", "end": "2026-01-09"}],
               "epics": [{"id": "E", "title": "E"}], "items": [{"id": "1", "epic": "E", "title": "x", "deps": 5, "estimate": "a"}],
               "people": [{"id": "p", "name": "P", "sprintCapacity": 5}], "estimation": {"rules": 5}},
              {"meta": {"title": "T"}, "sprints": [{"id": "S", "name": "S", "start": "2026-01-05", "end": "2026-01-09"}],
               "epics": [{"id": "E", "title": "E"}], "items": [{"id": "1", "epic": "E", "title": "x"}], "releases": {"a": 1}, "areas": 3}]

    def test_every_shape(self):
        d = tempfile.mkdtemp()
        try:
            for i, shape in enumerate(self.SHAPES):
                path = os.path.join(d, "s%d.board.json" % i)
                with open(path, "w", encoding="utf-8") as fh:
                    json.dump(shape, fh)
                code, _, err = run_cli(ASM, [path, "--theme", "default", "--out", os.path.join(d, "p%d.html" % i)])
                self.assertNotIn("Traceback", err, "shape %d: %r" % (i, shape))
                self.assertIn(code, (0, 1), "shape %d: %r" % (i, shape))
        finally:
            shutil.rmtree(d, ignore_errors=True)

    def test_an_unreadable_or_non_json_file(self):
        d = tempfile.mkdtemp()
        try:
            path = os.path.join(d, "x.board.json")
            with open(path, "wb") as fh:
                fh.write(b"\xff\xfe not utf-8")
            code, _, err = run_cli(ASM, [path, "--theme", "default", "--out", os.path.join(d, "p.html")])
            self.assertEqual(code, 1)
            self.assertNotIn("Traceback", err)
        finally:
            shutil.rmtree(d, ignore_errors=True)


class ExternalScripts(unittest.TestCase):
    def test_a_saving_page_records_its_external_scripts_in_a_block(self):
        page = assemble_file(SAMPLE)
        self.assertIn('id="externals"', page)
