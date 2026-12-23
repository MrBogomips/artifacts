#!/usr/bin/env python3
"""Bring what a person changed on a page back into the model (python3, standard library only).

    read_back.py <source> <model> [--type <type>]

<source> is one of:
- a saved page (.html): a page the person edited and saved, fetched to a file. Its model replaces the
  local one.
- an answer (.json, or - for standard input): what an AskStage board returned as the question's
  `value`, or what "Copy the changes" gave: {decision?, edits: {"item:1.2": {field: value}},
  comments?: [{key, element, text}]}. Only the differences are applied; a null value clears a field, a
  null element removes it and {"+": true, ...} adds one, where the type declares it.

The result is validated before it is written: on any problem the model file stays as it is and the
exit status is 1. Prints what changed, the decision and the comments, so neither the page's HTML nor
the whole model needs to be read.
"""
import argparse
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.realpath(__file__))
sys.path.insert(0, HERE)
import artifact_types  # noqa: E402
import model_checks  # noqa: E402
from page_errors import AssemblyError, atomic_write  # noqa: E402

MODEL_RE = re.compile(r'<script type="application/json" id="model">(.*?)</script>', re.S)
DECISIONS = ("approve", "changes")


class ReadBackError(Exception):
    """Carries every problem found; nothing is written."""

    def __init__(self, problems):
        super().__init__("; ".join(problems))
        self.problems = problems


def extract(page):
    """The model held by a page, or None."""
    m = MODEL_RE.search(page)
    try:
        model = model_checks.load_json(m.group(1)) if m else None
    except ValueError:
        return None
    return model if isinstance(model, dict) else None


def elements(model, path):
    """The list at a dotted path of the model ("estimation.rules"), or an empty one."""
    for key in path.split("."):
        model = model.get(key) if isinstance(model, dict) else None
    return [x for x in model if isinstance(x, dict)] if isinstance(model, list) else []


def list_at(model, path):
    """The list itself at a dotted path, made where the model has none; None where something else is there."""
    keys = path.split(".")
    for i, key in enumerate(keys):
        if not isinstance(model, dict):
            return None
        if model.get(key) is None:  # absent, or written null
            model[key] = [] if i == len(keys) - 1 else {}
        model = model[key]
    return model if isinstance(model, list) else None


def change_one(key, target, patch, fields, problems):
    for field, value in patch.items():
        if field not in fields:
            problems.append("edits: %s: \"%s\" cannot be changed on the page" % (key, field))
        elif value is None:
            target.pop(field, None)
        else:
            target[field] = value


def add_one(key, ident, patch, entry, taken, items, problems):
    """Append the element an answer adds; `taken` are the ids of the model as it was."""
    if patch["+"] is not True or not entry.get("add"):
        problems.append("edits: \"%s\" cannot be added on the page" % key)
    elif not model_checks.ELEMENT_ID.fullmatch(ident):
        problems.append("edits: \"%s\": \"%s\" is not an id the model can hold" % (key, ident))
    elif ident in taken:
        problems.append("edits: \"%s\" adds an element whose id is already in the model" % key)
    else:
        element = {"id": ident}
        change_one(key, element, {f: v for f, v in patch.items() if f != "+"}, entry["fields"], problems)
        items.append(element)


def apply_edits(model, edits, spec):
    """A new model with the edits applied: {field: value} changes, null removes, {"+": true, ...} adds.
    Raises on what the type does not declare."""
    if not isinstance(edits, dict):
        raise ReadBackError(["\"edits\" must be an object of {key: {field: value}}"])
    was = model
    model = json.loads(json.dumps(model))
    problems = []
    for key, patch in edits.items():
        kind, _, ident = key.partition(":")
        entry = spec.get(kind)
        adds = isinstance(patch, dict) and "+" in patch
        items = list_at(model, entry["list"]) if entry and (adds or elements(model, entry["list"])) else None
        target = next((x for x in items or [] if isinstance(x, dict) and x.get("id") == ident), None)
        if items is not None and adds:
            add_one(key, ident, patch, entry, {x.get("id") for x in elements(was, entry["list"])}, items, problems)
        elif target is None or not (patch is None or isinstance(patch, dict)):
            problems.append("edits: \"%s\" names nothing in the model that can be changed" % key)
        elif patch is not None:
            change_one(key, target, patch, entry["fields"], problems)
        elif entry.get("remove"):
            items.remove(target)
        else:
            problems.append("edits: \"%s\" cannot be removed on the page" % key)
    if problems:
        raise ReadBackError(problems)
    return model


def named(kind, ident, element):
    name = element.get("name") or element.get("title")
    return "%s:%s (%s)" % (kind, ident, name) if isinstance(name, str) else "%s:%s" % (kind, ident)


def differences(old, new, spec):
    """One line per changed field, added or removed element; other changed parts by name."""
    out, seen = [], set()
    for kind, entry in spec.items():
        seen.add(entry["list"].split(".")[0])
        before = {x.get("id"): x for x in elements(old, entry["list"])}
        after = {x.get("id"): x for x in elements(new, entry["list"])}
        for ident, x in after.items():
            if ident not in before:
                out.append("+ " + named(kind, ident, x))
                continue
            for field in sorted(set(before[ident]) | set(x)):
                if before[ident].get(field) != x.get(field):
                    out.append("%s:%s %s: %s -> %s" % (kind, ident, field, before[ident].get(field), x.get(field)))
        out.extend("- " + named(kind, i, x) for i, x in before.items() if i not in after)
    out.extend("%s changed" % k for k in sorted(set(old) | set(new)) if k not in seen and old.get(k) != new.get(k))
    return out


ANSWER_KEYS = ("decision", "comments", "edits")
HELD_KEYS = ("value", "summary", "sent", "question")   # what an AskStage board holds around a value


def check_answer(answer):
    """(answer, comments): the answer is the bare value, unwrapped when it came as the board holds it
    ({value, summary}). An answer says something (a decision, comments or edits) and nothing else."""
    if isinstance(answer, dict) and "value" in answer and set(answer) <= set(HELD_KEYS):
        answer = answer["value"]
    if not isinstance(answer, dict):
        raise ReadBackError(["the answer must be an object with a decision, comments or edits"])
    problems = []
    unknown = [k for k in answer if k not in ANSWER_KEYS]
    if unknown:
        problems.append("the answer has fields this page never hands over: %s (allowed: %s)" % (", ".join(unknown), ", ".join(ANSWER_KEYS)))
    if not any(k in answer for k in ANSWER_KEYS):
        problems.append("the answer holds nothing: it needs a decision, comments or edits")
    if "decision" in answer and answer["decision"] not in DECISIONS:
        problems.append("\"decision\" must be one of %s, got %r" % (", ".join(DECISIONS), answer["decision"]))
    comments = answer.get("comments", [])
    if not isinstance(comments, list) or not all(
            isinstance(c, dict) and all(isinstance(c.get(k), str) for k in ("key", "element", "text")) for c in comments):
        problems.append("\"comments\" must be a list of {key, element, text}")
    found = []
    model_checks.scan_values(answer, "answer", found)
    problems.extend(found)
    if problems:
        raise ReadBackError(problems)
    return answer, comments


def read_text(path):
    try:
        if path == "-":
            return sys.stdin.read()
        with open(path, encoding="utf-8") as fh:
            return fh.read()
    except (OSError, UnicodeDecodeError) as exc:
        raise ReadBackError(["cannot read %s: %s" % (path, exc)])


def read_json(path):
    try:
        return model_checks.load_json(read_text(path))
    except ValueError as exc:
        raise ReadBackError(["%s is not valid JSON: %s" % (path, exc)])


def read_back(root, source, model_path, art_type):
    """(new model, report lines); raises ReadBackError."""
    problems = []
    try:
        art_type = art_type or artifact_types.infer_type(root, model_path)
        type_dir = artifact_types.type_folder(root, art_type)
        manifest = artifact_types.read_manifest(type_dir, art_type, problems)
        validator = artifact_types.load_validator(type_dir, art_type, problems)
    except AssemblyError as exc:
        raise ReadBackError(exc.problems)
    spec = manifest.get("edits")
    if not spec and not problems:
        problems.append("the type %s declares nothing a viewer may change (no \"edits\" in its metadata)" % art_type)
    if problems:
        raise ReadBackError(problems)
    old, report = read_json(model_path), []
    found = []
    model_checks.scan_values(old, "model", found)
    if found:
        raise ReadBackError(["%s: %s" % (model_path, f) for f in found])
    if source.lower().endswith((".html", ".htm")):
        new = extract(read_text(source))
        if new is None:
            raise ReadBackError(["%s holds no model: is it a page of this plugin?" % source])
    else:
        answer, comments = check_answer(read_json(source))
        new = apply_edits(old, answer.get("edits", {}), spec)
        report = ["decision: %s" % answer["decision"]] if answer.get("decision") else []
        report += ["comment %s (%s): %s" % (c["key"], c["element"], c["text"]) for c in comments]
    problems = validator.validate(new)
    model_checks.scan_values(new, "model", problems)
    if problems:
        raise ReadBackError(problems)
    return new, (differences(old, new, spec) or ["no changes"]) + report


def printable():
    """Whatever the terminal's encoding, a report is printed (an escape in place of a character it lacks)."""
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            stream.reconfigure(errors="backslashreplace")


def main(argv):
    printable()
    p = argparse.ArgumentParser(description="Bring what a person changed on a page back into the model.")
    p.add_argument("source", help="the saved page (.html), or the answer (.json, - for standard input)")
    p.add_argument("model", help="the model file, rewritten in place")
    p.add_argument("--type", help="artifact type (default: from the model file's name)")
    args = p.parse_args(argv)
    try:
        model, report = read_back(os.path.dirname(os.path.dirname(HERE)), args.source, args.model, args.type)
        if report[0] != "no changes":
            try:
                text = json.dumps(model, ensure_ascii=False, indent=1, allow_nan=False) + "\n"
            except ValueError as exc:
                raise ReadBackError(["the model cannot be written: %s" % exc])
            atomic_write(args.model, text)
    except (ReadBackError, AssemblyError, OSError) as exc:
        for problem in getattr(exc, "problems", [str(exc)]):
            print("error: %s" % problem, file=sys.stderr)
        print("the model is unchanged", file=sys.stderr)
        return 1
    except Exception as exc:  # last resort: an answer or a model of an unforeseen shape ends in a message
        print("error: unexpected failure (%s: %s)" % (type(exc).__name__, exc), file=sys.stderr)
        print("the model is unchanged", file=sys.stderr)
        return 1
    print("\n".join(report))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
