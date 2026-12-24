#!/usr/bin/env python3
"""Validation of a UML interaction overview diagram model (python3, standard library only).

    validate(model) -> list[str]                                      every problem found, empty when valid
    python3 uml_interaction_overview_diagram_model.py <model.json>    print the problems, exit 1 when there are any

The model format is described in ../references/interaction-overview-diagram.md.
"""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.realpath(__file__)), "..", "..", "..", "shared", "scripts"))
sys.path.insert(0, os.path.dirname(os.path.realpath(__file__)))

import flow_checks  # noqa: E402
import model_checks as mc  # noqa: E402
from model_checks import check_fields, nonempty, q  # noqa: E402

FRAMES = ("ref", "interaction")
KINDS = FRAMES + flow_checks.CONTROL
MESSAGE_KINDS = ("sync", "async", "reply")
MAX_MESSAGES = 8
MAX_PARTICIPANTS = 6

MODEL_FIELDS = ("title", "description", "nodes", "flows")
NODE_FIELDS = ("id", "kind", "name", "participants", "messages")
PARTICIPANT_FIELDS = ("id", "name")
MESSAGE_FIELDS = ("from", "to", "label", "kind")
FLOW_FIELDS = ("id", "from", "to", "guard")


def _validate_participants(n, nw, errors):
    parts = n.get("participants")
    ids = []
    if not isinstance(parts, list) or not parts:
        errors.append("%s: participants is required for an interaction (a non-empty list)" % nw)
        return ids
    if len(parts) > MAX_PARTICIPANTS:
        errors.append("%s: %d participants, at most %d are drawn in place; split the interaction, or refer to it "
                      "with a ref node" % (nw, len(parts), MAX_PARTICIPANTS))
    for i, pt in enumerate(parts):
        where = "%s: participants[%d]" % (nw, i)
        if not isinstance(pt, dict):
            errors.append("%s must be an object with an id and a name" % where)
            continue
        check_fields(pt, PARTICIPANT_FIELDS, where, errors)
        pid = pt.get("id")
        if not nonempty(pid):
            errors.append("%s: id is required (a non-empty string)" % where)
            continue
        if pid in ids:
            errors.append("%s: duplicate participant %s" % (where, q(pid)))
        ids.append(pid)
        if not nonempty(pt.get("name")):
            errors.append("%s: name is required (a non-empty string)" % where)
    return ids


def _validate_messages(n, nw, ids, errors):
    msgs = n.get("messages")
    if not isinstance(msgs, list) or not msgs:
        errors.append("%s: messages is required for an interaction (a non-empty list)" % nw)
        return
    if len(msgs) > MAX_MESSAGES:
        errors.append("%s: %d messages, at most %d are drawn in place; give the interaction its own sequence diagram "
                      "and refer to it with a ref node" % (nw, len(msgs), MAX_MESSAGES))
    for i, m in enumerate(msgs):
        where = "%s: messages[%d]" % (nw, i)
        if not isinstance(m, dict):
            errors.append("%s must be an object with from, to and label" % where)
            continue
        check_fields(m, MESSAGE_FIELDS, where, errors)
        for end in ("from", "to"):
            if m.get(end) not in ids:
                errors.append("%s: unknown participant %s in %s" % (where, q(m.get(end)), q(end)))
        if m.get("from") == m.get("to") and m.get("from") in ids:
            errors.append("%s: a message joins two participants (a self message is not drawn in place)" % where)
        if not nonempty(m.get("label")):
            errors.append("%s: label is required (a non-empty string)" % where)
        if "kind" in m and m["kind"] not in MESSAGE_KINDS:
            errors.append("%s: kind %s is not allowed; use one of: %s" % (where, q(m["kind"]), ", ".join(MESSAGE_KINDS)))


def _validate_nodes(model, errors):
    """Return {id: kind}."""
    nodes = model.get("nodes")
    kinds = {}
    if not isinstance(nodes, list) or not nodes:
        errors.append("nodes: at least one node is required")
        return kinds
    for i, n in enumerate(nodes):
        where = "nodes[%d]" % i
        if not isinstance(n, dict):
            errors.append("%s: must be an object with an id and a kind" % where)
            continue
        nid = n.get("id")
        if not nonempty(nid):
            errors.append("%s: id is required (a non-empty string)" % where)
            continue
        nw = "node %s" % q(nid)
        check_fields(n, NODE_FIELDS, nw, errors)
        if nid in kinds:
            errors.append("%s: duplicate id %s" % (where, q(nid)))
        kind = n.get("kind")
        if kind not in KINDS:
            errors.append("%s: kind %s is not allowed; use one of: %s"
                          % (nw, q(kind) if kind is not None else "missing", ", ".join(KINDS)))
            kind = "ref"
        if kind in FRAMES and not nonempty(n.get("name")):
            errors.append("%s: name is required for %s (a non-empty string)" % (nw, "a " + kind if kind == "ref" else "an interaction"))
        elif "name" in n and not nonempty(n["name"]):
            errors.append("%s: name must be a non-empty string" % nw)
        if kind == "interaction":
            ids = _validate_participants(n, nw, errors)
            _validate_messages(n, nw, ids, errors)
        else:
            for field in ("participants", "messages"):
                if field in n:
                    errors.append("%s: %s is allowed only on an interaction (not on a %s)" % (nw, field, kind))
        kinds.setdefault(nid, kind)
    return kinds


def _validate_flows(model, kinds, errors):
    flows = model.get("flows", [])
    if not isinstance(flows, list):
        errors.append("flows: must be a list")
        return
    ins, outs, ids, checked = {}, {}, set(), []
    for i, f in enumerate(flows):
        if not isinstance(f, dict):
            errors.append("flows[%d]: must be an object" % i)
            continue
        label = "flows[%d] (%s -> %s)" % (i, f.get("from"), f.get("to"))
        check_fields(f, FLOW_FIELDS, label, errors)
        if "id" in f:
            if not nonempty(f["id"]):
                errors.append("%s: id must be a non-empty string" % label)
            elif f["id"] in ids:
                errors.append("%s: duplicate id %s" % (label, q(f["id"])))
            else:
                ids.add(f["id"])
        if "guard" in f and not nonempty(f["guard"]):
            errors.append("%s: guard must be a non-empty string" % label)
        known = True
        for end in ("from", "to"):
            v = f.get(end)
            if not nonempty(v):
                errors.append("%s: %s is required (a node id)" % (label, q(end)))
                known = False
            elif v not in kinds:
                errors.append("%s: unknown node %s in %s" % (label, q(v), q(end)))
                known = False
        if not known:
            continue
        if f["from"] == f["to"]:
            errors.append("%s: a flow cannot join a node to itself" % label)
            continue
        outs.setdefault(f["from"], []).append(f)
        ins.setdefault(f["to"], []).append(f)
        checked.append((label, f))
    for label, f in checked:
        flow_checks.check_ends(label, kinds[f["from"]], kinds[f["to"]], errors)
    flow_checks.check_degrees({k: v for k, v in kinds.items() if v in flow_checks.CONTROL}, ins, outs, errors)


def validate(model):
    """Return the list of problems found in a UML interaction overview diagram model; empty means valid."""

    def body(errors):
        kinds = _validate_nodes(model, errors)
        _validate_flows(model, kinds, errors)

    return mc.validate_document(model, MODEL_FIELDS, body)


if __name__ == "__main__":
    sys.exit(mc.main(sys.argv, "uml_interaction_overview_diagram_model.py", validate))
