#!/usr/bin/env python3
"""Validation of a UML state machine diagram model (python3, standard library only).

    validate(model) -> list[str]                             every problem found, empty when the model is valid
    python3 uml_state_machine_diagram_model.py <model.json>  print the problems, exit 1 when there are any

The model format is described in ../references/state-machine-diagram.md.
"""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.realpath(__file__)), "..", "..", "..", "shared", "scripts"))

import model_checks as mc  # noqa: E402
from model_checks import check_fields, nonempty, q, string_list  # noqa: E402

PSEUDOSTATES = ("initial", "final", "choice", "junction", "fork", "join", "shallowHistory", "deepHistory",
                "entryPoint", "exitPoint", "terminate")
KINDS = ("state",) + PSEUDOSTATES
# the pseudostates a transition may not leave, may not enter, and may not leave with a trigger
NO_OUT = ("final", "terminate")
NO_IN = ("initial",)
NO_TRIGGER = ("initial", "choice", "junction", "fork", "shallowHistory", "deepHistory")
HISTORY = ("shallowHistory", "deepHistory")
BORDER = ("entryPoint", "exitPoint")

MODEL_FIELDS = ("title", "description", "states", "transitions")
STATE_FIELDS = ("id", "name", "kind", "parent", "region", "entry", "do", "exit", "internal", "stereotypes", "submachine")
TRANSITION_FIELDS = ("id", "from", "to", "trigger", "guard", "effect")
ACTIVITY_FIELDS = ("entry", "do", "exit", "internal", "stereotypes", "submachine")


def _validate_states(model, errors):
    """Return ({id: state}, {id: kind})."""
    states = model.get("states")
    by_id, kinds = {}, {}
    if not isinstance(states, list) or not states:
        errors.append("states: at least one state is required")
        return by_id, kinds
    for i, s in enumerate(states):
        where = "states[%d]" % i
        if not isinstance(s, dict):
            errors.append("%s: must be an object with an id" % where)
            continue
        sid = s.get("id")
        if not nonempty(sid):
            errors.append("%s: id is required (a non-empty string)" % where)
            continue
        sw = "state %s" % q(sid)
        check_fields(s, STATE_FIELDS, sw, errors)
        if sid in by_id:
            errors.append("%s: duplicate id %s" % (where, q(sid)))
        kind = s.get("kind", "state")
        if kind not in KINDS:
            errors.append("%s: kind %s is not allowed; use one of: %s" % (sw, q(kind), ", ".join(KINDS)))
            kind = "state"
        s = dict(s)   # a copy without the fields of the wrong type: what the later checks read is always a string
        for field in ("name", "entry", "do", "exit", "submachine", "region", "parent"):
            if field in s and not nonempty(s[field]):
                errors.append("%s: %s must be a non-empty string" % (sw, field))
                del s[field]
        if "internal" in s:
            string_list(s["internal"], "%s: internal" % sw, errors)
        if "stereotypes" in s:
            string_list(s["stereotypes"], "%s: stereotypes" % sw, errors)
        if kind in PSEUDOSTATES:
            for field in ACTIVITY_FIELDS:
                if field in s:
                    errors.append("%s: a %s is a pseudostate and has no %s" % (sw, kind, field))
        by_id.setdefault(sid, s)
        kinds.setdefault(sid, kind)
    return by_id, kinds


def _validate_nesting(by_id, kinds, errors):
    """Return {composite id: [children ids]}."""
    kids = {}
    for sid, s in by_id.items():
        if "parent" not in s:
            if "region" in s:
                errors.append("state %s: region is allowed only in a composite state (give it a parent)" % q(sid))
            if kinds[sid] in BORDER:
                errors.append("state %s: an %s sits on the border of a composite state; give it a parent"
                              % (q(sid), kinds[sid]))
            continue
        parent = s["parent"]
        if parent not in by_id:
            errors.append("state %s: unknown parent %s" % (q(sid), q(parent)))
            continue
        if kinds[parent] != "state":
            errors.append("state %s: the parent %s is a pseudostate, and only a state holds states" % (q(sid), q(parent)))
            continue
        if by_id[parent].get("submachine"):
            errors.append("state %s: the parent %s is a submachine state; its states live in the machine it stands for"
                          % (q(sid), q(parent)))
            continue
        if kinds[sid] in BORDER and "region" in s:
            errors.append("state %s: an %s belongs to the composite state, not to one of its regions; drop region"
                          % (q(sid), kinds[sid]))
        kids.setdefault(parent, []).append(sid)
    cycle = mc.find_cycle([(sid, s["parent"]) for sid, s in by_id.items() if s.get("parent") in by_id])
    if cycle:
        errors.append("states: parent cycle %s" % " -> ".join(cycle))
    for pid, children in kids.items():
        inner = [c for c in children if kinds[c] not in BORDER]
        names = [by_id[c].get("region") for c in inner]
        if len({n for n in names if n}) >= 2 and not all(names):
            missing = [c for c in inner if not by_id[c].get("region")]
            errors.append("state %s: it has regions, so every state in it names its region (without a region: %s)"
                          % (q(pid), ", ".join(q(m) for m in missing)))
        scopes = {}
        for c in inner:
            if kinds[c] == "initial":
                scopes.setdefault(("initial", by_id[c].get("region")), []).append(c)
            elif kinds[c] in HISTORY:
                scopes.setdefault(("history", by_id[c].get("region")), []).append(c)
        for (what, _), ids in scopes.items():
            if len(ids) > 1:
                errors.append("state %s: more than one %s state in the same region (%s)"
                              % (q(pid), what, ", ".join(q(i) for i in ids)))
    return kids


def _ancestors(sid, by_id):
    out, cur = [], by_id.get(sid, {}).get("parent")
    while cur in by_id and cur not in out:
        out.append(cur)
        cur = by_id[cur].get("parent")
    return out


def _validate_transitions(model, by_id, kinds, kids, errors):
    transitions = model.get("transitions", [])
    if not isinstance(transitions, list):
        errors.append("transitions: must be a list")
        return
    ins, outs, ids = {}, {}, set()
    for i, t in enumerate(transitions):
        if not isinstance(t, dict):
            errors.append("transitions[%d]: must be an object" % i)
            continue
        label = "transitions[%d] (%s -> %s)" % (i, t.get("from"), t.get("to"))
        check_fields(t, TRANSITION_FIELDS, label, errors)
        if "id" in t:
            if not nonempty(t["id"]):
                errors.append("%s: id must be a non-empty string" % label)
            elif t["id"] in ids:
                errors.append("%s: duplicate id %s" % (label, q(t["id"])))
            else:
                ids.add(t["id"])
        for field in ("trigger", "guard", "effect"):
            if field in t and not nonempty(t[field]):
                errors.append("%s: %s must be a non-empty string" % (label, field))
        known = True
        for end in ("from", "to"):
            v = t.get(end)
            if not nonempty(v):
                errors.append("%s: %s is required (a state id)" % (label, q(end)))
                known = False
            elif v not in by_id:
                errors.append("%s: unknown state %s in %s" % (label, q(v), q(end)))
                known = False
        if not known:
            continue
        src, dst = t["from"], t["to"]
        outs.setdefault(src, []).append(t)
        ins.setdefault(dst, []).append(t)
        if kinds[src] in NO_OUT:
            errors.append("%s: nothing leaves a %s" % (label, kinds[src]))
        if kinds[dst] in NO_IN:
            errors.append("%s: nothing enters an %s" % (label, kinds[dst]))
        if kinds[src] in NO_TRIGGER and "trigger" in t:
            errors.append("%s: a transition out of a %s has no trigger" % (label, kinds[src]))
        if src == dst:
            if src in kids or kinds[src] != "state":
                errors.append("%s: only a simple state has a transition to itself" % label)
        elif src in _ancestors(dst, by_id) or dst in _ancestors(src, by_id):
            errors.append("%s: a composite state and a state inside it are not joined by a transition; join the "
                          "states inside it, or use an entry or exit point" % label)
    for sid, kind in kinds.items():
        if kind == "fork" and (len(ins.get(sid, [])) != 1 or len(outs.get(sid, [])) < 2):
            errors.append("state %s: a fork has one incoming transition and at least two outgoing ones" % q(sid))
        elif kind == "join" and (len(ins.get(sid, [])) < 2 or len(outs.get(sid, [])) != 1):
            errors.append("state %s: a join has at least two incoming transitions and one outgoing one" % q(sid))
        elif kind == "initial" and len(outs.get(sid, [])) != 1:
            errors.append("state %s: an initial has one outgoing transition" % q(sid))
        elif kind == "choice" and any("guard" not in t for t in model.get("transitions", [])
                                      if isinstance(t, dict) and t.get("from") == sid):
            errors.append("state %s: each transition out of a choice has a guard" % q(sid))


def validate(model):
    """Return the list of problems found in a UML state machine diagram model; an empty list means valid."""

    def body(errors):
        by_id, kinds = _validate_states(model, errors)
        kids = _validate_nesting(by_id, kinds, errors)
        _validate_transitions(model, by_id, kinds, kids, errors)

    return mc.validate_document(model, MODEL_FIELDS, body)


if __name__ == "__main__":
    sys.exit(mc.main(sys.argv, "uml_state_machine_diagram_model.py", validate))
