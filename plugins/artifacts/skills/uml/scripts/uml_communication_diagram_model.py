#!/usr/bin/env python3
"""Validation of a UML communication diagram model (python3, standard library only).

    validate(model) -> list[str]                             every problem found, empty when the model is valid
    python3 uml_communication_diagram_model.py <model.json>  print the problems, exit 1 when there are any

The model format is described in ../references/communication-diagram.md. Every problem names the element by its path
(messages[0].steps[1]) and, once it is a message, by its sequence number and label
(message 1.2a "charge(total)"), the numbers the page derives from order and nesting.
"""
import os
import string
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.realpath(__file__)), "..", "..", "..", "shared", "scripts"))

import model_checks as mc  # noqa: E402
from model_checks import nonempty, q  # noqa: E402

MAX_BOXES = 16
MAX_BRANCHES = 26
LIFELINE_KINDS = ("lifeline", "actor")
MESSAGE_KINDS = ("sync", "async")

MODEL_FIELDS = ("title", "description", "boxes", "lifelines", "links", "messages")
BOX_FIELDS = ("id", "label")
LIFELINE_FIELDS = ("name", "kind", "type", "box", "stereotypes")
LINK_FIELDS = ("from", "to")
MESSAGE_FIELDS = ("message", "kind", "from", "to", "guard", "iteration", "reply", "steps")
CONCURRENT_FIELDS = ("concurrent",)


def _check_fields(obj, allowed, where, errors):
    rest = [k for k in obj if k not in allowed]
    for key in rest:
        if key == "number":
            errors.append("%s: unknown field \"number\"; message numbers are derived from order and nesting, "
                          "never written in a model" % where)
        else:
            mc.check_fields([key], allowed, where, errors, "styles, scripts, positions or numbers")


def _lifeline(names, value, where, field, errors):
    """Check that `value` names a lifeline of the model."""
    if not nonempty(value):
        errors.append("%s: %s must name a lifeline" % (where, field))
    elif value not in names:
        errors.append("%s: %s names %s, which is not a lifeline of the model" % (where, field, q(value)))


def _check_message(step, where, number, names, errors):
    path = where
    label = step.get("message")
    if nonempty(label):
        where = "%s (message %s %s)" % (where, number, q(label))   # a problem names the message
    else:
        where = "%s (message %s)" % (where, number)
        errors.append("%s: message must be a non-empty label" % where)
    _check_fields(step, MESSAGE_FIELDS, where, errors)
    kind = step.get("kind")
    if kind not in MESSAGE_KINDS:
        errors.append("%s: kind %s is not allowed; use one of: %s" % (
            where, q(kind) if kind is not None else "(missing)", ", ".join(MESSAGE_KINDS)))
    for field in ("from", "to"):
        if field not in step:
            errors.append("%s: %s must name a lifeline" % (where, field))
        else:
            _lifeline(names, step[field], where, field, errors)
    if "guard" in step and "iteration" in step:
        errors.append("%s: a message has a guard or an iteration, not both" % where)
    if "guard" in step and not nonempty(step["guard"]):
        errors.append("%s: guard must be a non-empty text when present" % where)
    if "iteration" in step and not isinstance(step["iteration"], str):
        errors.append("%s: iteration must be a text (empty for a bare *) when present" % where)
    if "reply" in step:
        if kind != "sync":
            errors.append("%s: only a sync message has a reply, not %s" % (where, q(kind)))
        elif not (step["reply"] is True or nonempty(step["reply"])):
            errors.append("%s: reply must be a label or true" % where)
    if "steps" in step:
        _check_steps(step["steps"], path + ".steps", number, names, errors)


def _check_concurrent(step, where, number, names, errors):
    _check_fields(step, CONCURRENT_FIELDS, where, errors)
    branches = step.get("concurrent")
    if not isinstance(branches, list):
        errors.append("%s: concurrent must be a list of two to %d messages" % (where, MAX_BRANCHES))
        return
    if len(branches) < 2:
        errors.append("%s: a concurrent step needs at least two branches, found %d" % (where, len(branches)))
    if len(branches) > MAX_BRANCHES:
        errors.append("%s: a concurrent step has at most %d branches, found %d" % (where, MAX_BRANCHES, len(branches)))
    for j, branch in enumerate(branches[:MAX_BRANCHES]):
        here = "%s.concurrent[%d]" % (where, j)
        if not isinstance(branch, dict) or "message" not in branch:
            errors.append("%s: a branch is exactly one message" % here)
            continue
        _check_message(branch, here, number + string.ascii_lowercase[j], names, errors)


def _check_steps(steps, where, prefix, names, errors):
    if not isinstance(steps, list):
        errors.append("%s: must be a list of steps" % where)
        return
    for i, step in enumerate(steps):
        here = "%s[%d]" % (where, i)
        number = "%s%d" % (prefix + "." if prefix else "", i + 1)
        if not isinstance(step, dict):
            errors.append("%s: a step must be an object" % here)
        elif "concurrent" in step:
            _check_concurrent(step, here, number, names, errors)
        elif "message" in step:
            _check_message(step, here, number, names, errors)
        else:
            errors.append("%s: a step is a message or a concurrent step" % here)
            _check_fields(step, MESSAGE_FIELDS + CONCURRENT_FIELDS, here, errors)


def _validate_lifelines(model, box_ids, errors):
    names = []
    items = model.get("lifelines")
    if not isinstance(items, list) or not items:
        errors.append("lifelines: required (a non-empty list)")
        return names
    seen = set()
    for i, p in enumerate(items):
        where = "lifelines[%d]" % i
        if not isinstance(p, dict):
            errors.append("%s: must be an object" % where)
            continue
        _check_fields(p, LIFELINE_FIELDS, where, errors)
        name = p.get("name")
        if not nonempty(name):
            errors.append("%s: name required (a non-empty string)" % where)
        elif name in seen:
            errors.append("%s: duplicate lifeline %s" % (where, q(name)))
        else:
            seen.add(name)
            names.append(name)
        if "kind" in p and p["kind"] not in LIFELINE_KINDS:
            errors.append("%s: kind %s is not allowed; use one of: %s" % (where, q(p["kind"]), ", ".join(LIFELINE_KINDS)))
        if "type" in p and not nonempty(p["type"]):
            errors.append("%s: type must be a non-empty text when present" % where)
        if "box" in p and p["box"] not in box_ids:
            errors.append("%s: lifeline %s names the box %s, which the model does not define" % (where, q(name), q(p["box"])))
        mc.check_stereotypes(p, where, errors)
    if len(items) < 2:
        errors.append("lifelines: a communication diagram needs at least two lifelines, found %d" % len(items))
    return names


def _validate_links(model, names, errors):
    links = model.get("links", [])
    if not isinstance(links, list):
        errors.append("links: must be a list")
        return
    seen = {}
    for i, l in enumerate(links):
        where = "links[%d]" % i
        if not isinstance(l, dict):
            errors.append("%s: must be an object with from and to" % where)
            continue
        _check_fields(l, LINK_FIELDS, where, errors)
        for field in ("from", "to"):
            _lifeline(names, l.get(field), where, field, errors)
        if nonempty(l.get("from")) and nonempty(l.get("to")):
            pair = frozenset((l["from"], l["to"]))
            if pair in seen:
                errors.append("%s: duplicate link between %s and %s (declared at links[%d]); a pair is declared once, "
                              "whichever way round" % (where, q(l["from"]), q(l["to"]), seen[pair]))
            else:
                seen[pair] = i


def validate(model):
    """Return the list of problems found in a UML communication diagram model; an empty list means valid."""

    def body(errors):
        box_ids = mc.check_boxes(model, BOX_FIELDS, errors, _check_fields, MAX_BOXES)
        names = _validate_lifelines(model, box_ids, errors)
        _validate_links(model, names, errors)
        steps = model.get("messages")
        if not isinstance(steps, list) or not steps:
            errors.append("messages: required, at least one message (a non-empty list of steps)")
        else:
            _check_steps(steps, "messages", "", set(names), errors)

    return mc.validate_document(model, MODEL_FIELDS, body, _check_fields)


if __name__ == "__main__":
    sys.exit(mc.main(sys.argv, "uml_communication_diagram_model.py", validate))
