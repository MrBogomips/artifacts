#!/usr/bin/env python3
"""Validation of a UML timing diagram model (python3, standard library only).

    validate(model) -> list[str]                      every problem found, empty when the model is valid
    python3 uml_timing_diagram_model.py <model.json>  print the problems, exit 1 when there are any

The model format is described in ../references/timing-diagram.md. Every problem names the element by its path
(lifelines[1].timeline[2], messages[0]) and the field.

Time is either to scale (every `at` is a number) or by order (every `at` names an instant declared in `instants`);
a model never mixes the two.
"""
import math
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.realpath(__file__)), "..", "..", "..", "shared", "scripts"))

import model_checks as mc  # noqa: E402
from model_checks import nonempty, q  # noqa: E402

MAX_GROUPS = 16
LIFELINE_KINDS = ("state", "value")
MESSAGE_KINDS = ("sync", "async", "reply")
CONSTRAINT_KINDS = ("duration", "time")
MAX_ABS = 1e15

MODEL_FIELDS = ("title", "description", "unit", "start", "end", "instants", "groups", "lifelines", "messages", "constraints")
GROUP_FIELDS = ("id", "label")
LIFELINE_FIELDS = ("name", "kind", "type", "group", "stereotypes", "states", "timeline")
STATE_ENTRY_FIELDS = ("at", "state")
VALUE_ENTRY_FIELDS = ("at", "value")
MESSAGE_FIELDS = ("message", "kind", "from", "to", "at", "toAt")
CONSTRAINT_FIELDS = ("kind", "lifeline", "label", "from", "to", "at", "violated")


def is_number(value):
    return (isinstance(value, (int, float)) and not isinstance(value, bool)
            and math.isfinite(value) and abs(value) <= MAX_ABS)


class _Time:
    """How the model tells time: to scale (numbers) or by order (instant names). `position` turns a value
    into a number that can be compared, or None, adding the problem when the value does not fit the mode."""

    def __init__(self, model, errors):
        self.instants = {}
        raw = model.get("instants")
        self.by_order = raw is not None
        if self.by_order:
            if not isinstance(raw, list) or len(raw) < 2 or not all(nonempty(i) for i in raw):
                errors.append("instants: must be a list of at least two non-empty instant names")
            else:
                for i, name in enumerate(raw):
                    if name in self.instants:
                        errors.append("instants[%d]: duplicate instant %s" % (i, q(name)))
                    else:
                        self.instants[name] = i
            for field in ("unit", "start", "end"):
                if field in model:
                    errors.append("%s: only a model to scale has %s; a model by order names its instants" % (field, field))
        else:
            if "unit" in model and not nonempty(model["unit"]):
                errors.append("unit: must be a non-empty text when present")
            for field in ("start", "end"):
                if field in model and not is_number(model[field]):
                    errors.append("%s: must be a finite number" % field)
        self.last = len(self.instants) - 1

    def position(self, value, where, field, errors):
        if self.by_order:
            if not nonempty(value):
                errors.append("%s: %s must name an instant of the model" % (where, field))
                return None
            if value not in self.instants:
                errors.append("%s: %s names the instant %s, which the model does not declare in instants" % (where, field, q(value)))
                return None
            return self.instants[value]
        if not is_number(value):
            errors.append("%s: %s must be a finite number (time to scale); to give instants by name, declare them in instants"
                          % (where, field))
            return None
        return value


def _as_list(x):
    return x if isinstance(x, list) else []


def _lifeline_info(model, group_ids, errors):
    """The lifelines by name, each as {kind, first, states}: `first` is the time of its first entry."""
    out = {}
    lifelines = model.get("lifelines")
    if not isinstance(lifelines, list) or not lifelines:
        errors.append("lifelines: required (a non-empty list)")
        return out
    for i, ll in enumerate(lifelines):
        where = "lifelines[%d]" % i
        if not isinstance(ll, dict):
            errors.append("%s: must be an object" % where)
            continue
        mc.check_fields(ll, LIFELINE_FIELDS, where, errors)
        name = ll.get("name")
        if not nonempty(name):
            errors.append("%s: name required (a non-empty string)" % where)
        elif not isinstance(name, str):
            errors.append("%s: name must be a string" % where)
        elif name in out:
            errors.append("%s: duplicate lifeline %s" % (where, q(name)))
        kind = ll.get("kind")
        if kind not in LIFELINE_KINDS:
            errors.append("%s: kind %s is not allowed; use one of: %s"
                          % (where, q(kind) if "kind" in ll else "(missing)", ", ".join(LIFELINE_KINDS)))
        if "type" in ll and not nonempty(ll["type"]):
            errors.append("%s: type must be a non-empty text when present" % where)
        if "group" in ll and (not isinstance(ll["group"], str) or ll["group"] not in group_ids):
            errors.append("%s: lifeline %s names the group %s, which the model does not define" % (where, q(name), q(ll["group"])))
        mc.check_stereotypes(ll, where, errors)
        states = ll.get("states")
        if kind == "state":
            if not isinstance(states, list) or not states or not all(nonempty(s) for s in states):
                errors.append("%s: a state lifeline needs states (a non-empty list of state names, first one at the top)" % where)
                states = []
            elif len(set(states)) != len(states):
                errors.append("%s: states must be distinct" % where)
        elif "states" in ll:
            errors.append("%s: only a state lifeline has states" % where)
            states = []
        if nonempty(name) and isinstance(name, str) and name not in out:
            out[name] = {"kind": kind, "first": None, "states": states or [], "index": i}
    return out


def _check_timelines(model, info, clock, errors):
    lifelines = model.get("lifelines")
    if not isinstance(lifelines, list):
        return
    for i, ll in enumerate(lifelines):
        if not isinstance(ll, dict):
            continue
        where = "lifelines[%d]" % i
        entries = ll.get("timeline")
        if not isinstance(entries, list) or not entries:
            errors.append("%s: timeline required (a non-empty list of changes)" % where)
            continue
        kind = ll.get("kind")
        field = "value" if kind == "value" else "state"
        allowed = VALUE_ENTRY_FIELDS if kind == "value" else STATE_ENTRY_FIELDS
        states = info.get(ll["name"], {}).get("states", []) if isinstance(ll.get("name"), str) else []
        previous = None
        for j, e in enumerate(entries):
            ew = "%s.timeline[%d]" % (where, j)
            if not isinstance(e, dict):
                errors.append("%s: must be an object with at and %s" % (ew, field))
                continue
            mc.check_fields(e, allowed, ew, errors)
            at = clock.position(e.get("at"), ew, "at", errors) if "at" in e else None
            if "at" not in e:
                errors.append("%s: at is required" % ew)
            if at is not None:
                if previous is not None and at <= previous:
                    errors.append("%s: at %s is not after the previous change; the changes of a timeline run forward in time" % (ew, q(e.get("at"))))
                previous = at
                if clock.by_order and at == clock.last:
                    errors.append("%s: at names the last instant, where the diagram ends; add a later instant or move the change earlier" % ew)
                name = ll.get("name")
                if isinstance(name, str) and name in info and info[name]["first"] is None:
                    info[name]["first"] = at
            value = e.get(field)
            if not nonempty(value):
                errors.append("%s: %s must be a non-empty text" % (ew, field))
            elif kind == "state" and states and value not in states:
                errors.append("%s: state %s is not one of the states of lifeline %s (%s)"
                              % (ew, q(value), q(ll.get("name")), ", ".join(states)))


def _lifeline(value, where, field, info, at, clock, errors):
    """Check that `value` names a lifeline that has a state at `at`; returns the name or None."""
    if not nonempty(value):
        errors.append("%s: %s must name a lifeline" % (where, field))
        return None
    if not isinstance(value, str) or value not in info:
        errors.append("%s: %s names %s, which is not a lifeline of the model" % (where, field, q(value)))
        return None
    first = info[value]["first"]
    if at is not None and first is not None and at < first:
        errors.append("%s: %s has no state yet at that time; its timeline starts later" % (where, q(value)))
    return value


def _check_messages(model, info, clock, errors):
    messages = model.get("messages", [])
    if not isinstance(messages, list):
        errors.append("messages: must be a list")
        return
    for i, m in enumerate(messages):
        where = "messages[%d]" % i
        if not isinstance(m, dict):
            errors.append("%s: must be an object" % where)
            continue
        mc.check_fields(m, MESSAGE_FIELDS, where, errors)
        if nonempty(m.get("message")):
            where = "%s (message %s)" % (where, q(m["message"]))
        else:
            errors.append("%s: message must be a non-empty label" % where)
        if m.get("kind") not in MESSAGE_KINDS:
            errors.append("%s: kind %s is not allowed; use one of: %s"
                          % (where, q(m.get("kind")) if "kind" in m else "(missing)", ", ".join(MESSAGE_KINDS)))
        at = clock.position(m.get("at"), where, "at", errors) if "at" in m else None
        if "at" not in m:
            errors.append("%s: at is required (when the message leaves)" % where)
        to_at = at
        if "toAt" in m:
            to_at = clock.position(m["toAt"], where, "toAt", errors)
            if at is not None and to_at is not None and to_at < at:
                errors.append("%s: toAt is before at; a message cannot arrive before it leaves" % where)
        a = _lifeline(m.get("from"), where, "from", info, at, clock, errors)
        b = _lifeline(m.get("to"), where, "to", info, to_at, clock, errors)
        if a is not None and a == b:
            errors.append("%s: a message joins two different lifelines" % where)


def _check_constraints(model, info, clock, errors):
    constraints = model.get("constraints", [])
    if not isinstance(constraints, list):
        errors.append("constraints: must be a list")
        return
    for i, c in enumerate(constraints):
        where = "constraints[%d]" % i
        if not isinstance(c, dict):
            errors.append("%s: must be an object" % where)
            continue
        mc.check_fields(c, CONSTRAINT_FIELDS, where, errors)
        if nonempty(c.get("label")):
            where = "%s (constraint %s)" % (where, q(c["label"]))
        else:
            errors.append("%s: label must be a non-empty text, such as {<= 200 ms}" % where)
        kind = c.get("kind")
        if kind not in CONSTRAINT_KINDS:
            errors.append("%s: kind %s is not allowed; use one of: %s"
                          % (where, q(kind) if "kind" in c else "(missing)", ", ".join(CONSTRAINT_KINDS)))
        mc.bool_fields(c, ("violated",), where, errors)
        start = c.get("from") if kind == "duration" else c.get("at")
        if kind == "duration":
            if "at" in c:
                errors.append("%s: a duration constraint has from and to, not at" % where)
            lo = clock.position(c.get("from"), where, "from", errors) if "from" in c else None
            hi = clock.position(c.get("to"), where, "to", errors) if "to" in c else None
            for f in ("from", "to"):
                if f not in c:
                    errors.append("%s: a duration constraint needs %s" % (where, f))
            if lo is not None and hi is not None and not lo < hi:
                errors.append("%s: from must be before to" % where)
            at = lo
        elif kind == "time":
            for f in ("from", "to"):
                if f in c:
                    errors.append("%s: a time constraint has at, not %s" % (where, f))
            at = clock.position(c.get("at"), where, "at", errors) if "at" in c else None
            if "at" not in c:
                errors.append("%s: a time constraint needs at" % where)
        else:
            at = None
        _lifeline(c.get("lifeline"), where, "lifeline", info, at, clock, errors)


def _check_range(model, clock, errors):
    """start and end of a model to scale hold every time the model uses."""
    if clock.by_order:
        return
    times = []

    def take(x):
        if is_number(x):
            times.append(x)

    for ll in _as_list(model.get("lifelines")):
        for e in (ll.get("timeline") or []) if isinstance(ll, dict) and isinstance(ll.get("timeline"), list) else []:
            take(e.get("at") if isinstance(e, dict) else None)
    for key, fields in (("messages", ("at", "toAt")), ("constraints", ("at", "from", "to"))):
        for item in _as_list(model.get(key)):
            if isinstance(item, dict):
                for f in fields:
                    take(item.get(f))
    if not times:
        return
    if is_number(model.get("start")) and model["start"] > min(times):
        errors.append("start: %s is after the earliest time used (%s)" % (model["start"], min(times)))
    if is_number(model.get("end")) and model["end"] <= max(times):
        errors.append("end: %s is not after the latest time used (%s)" % (model["end"], max(times)))


def validate(model):
    """Return the list of problems found in a UML timing diagram model; an empty list means valid."""

    def body(errors):
        group_ids = mc.check_groups(model, "groups", GROUP_FIELDS,
                                    "groups: %d groups, at most 16 groups are allowed; merge groups or split the diagram",
                                    errors, noun="group", caption="label", maximum=MAX_GROUPS)
        clock = _Time(model, errors)
        info = _lifeline_info(model, group_ids, errors)
        _check_timelines(model, info, clock, errors)
        _check_messages(model, info, clock, errors)
        _check_constraints(model, info, clock, errors)
        _check_range(model, clock, errors)

    return mc.validate_document(model, MODEL_FIELDS, body)


if __name__ == "__main__":
    sys.exit(mc.main(sys.argv, "uml_timing_diagram_model.py", validate))
