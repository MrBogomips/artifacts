#!/usr/bin/env python3
"""Validation of a UML activity diagram model (python3, standard library only).

    validate(model) -> list[str]                            every problem found, empty when the model is valid
    python3 uml_activity_diagram_model.py <model.json>      print the problems, exit 1 when there are any

The model format is described in ../references/activity-diagram.md.
"""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.realpath(__file__)), "..", "..", "..", "shared", "scripts"))

sys.path.insert(0, os.path.dirname(os.path.realpath(__file__)))

import flow_checks  # noqa: E402
import model_checks as mc  # noqa: E402
from model_checks import check_fields, nonempty, q, string_list  # noqa: E402

CONTROL = flow_checks.CONTROL
STEPS = ("action", "call", "send", "accept", "time", "object")
KINDS = STEPS + CONTROL
WITH_PINS = ("action", "call", "send")
FLOW_KINDS = ("control", "object")
MAX_PARTITIONS = 16

MODEL_FIELDS = ("title", "description", "partitions", "nodes", "flows", "regions")
PARTITION_FIELDS = ("id", "name")
NODE_FIELDS = ("id", "kind", "name", "partition", "stereotypes", "inputs", "outputs", "state")
FLOW_FIELDS = ("id", "from", "to", "kind", "guard", "weight", "interrupting", "fromPin", "toPin")
REGION_FIELDS = ("id", "name", "nodes")


def _partition_name(item, where, pid, errors):
    if not nonempty(item.get("name")):
        errors.append("partition %s: name is required (a non-empty string)" % q(pid))


def _validate_partitions(model, errors):
    return mc.check_groups(model, "partitions", PARTITION_FIELDS,
                           "partitions: %%d partitions, at most %d are allowed (the five group colors cycle, and "
                           "every lane is a column); merge partitions or split the diagram" % MAX_PARTITIONS,
                           errors, extra=_partition_name, caption="name")


def _validate_pins(node, nw, field, errors):
    if field not in node:
        return []
    if node.get("kind", "action") not in WITH_PINS:
        errors.append("%s: %s are allowed only on an action, a call or a send (not on a %s)"
                      % (nw, field, node.get("kind", "action")))
        return []
    if not mc.string_list(node[field], "%s: %s" % (nw, field), errors):
        return []
    seen = []
    for name in node[field]:
        if name in seen:
            errors.append("%s: duplicate pin %s in %s" % (nw, q(name), field))
        seen.append(name)
    return seen


def _validate_nodes(model, partition_ids, errors):
    """Return {id: node info}."""
    nodes = model.get("nodes")
    info = {}
    if not isinstance(nodes, list) or not nodes:
        errors.append("nodes: at least one node is required")
        return info
    for i, n in enumerate(nodes):
        where = "nodes[%d]" % i
        if not isinstance(n, dict):
            errors.append("%s: must be an object with an id" % where)
            continue
        nid = n.get("id")
        if not nonempty(nid):
            errors.append("%s: id is required (a non-empty string)" % where)
            continue
        nw = "node %s" % q(nid)
        check_fields(n, NODE_FIELDS, nw, errors)
        if nid in info:
            errors.append("%s: duplicate id %s" % (where, q(nid)))
        kind = n.get("kind", "action")
        if kind not in KINDS:
            errors.append("%s: kind %s is not allowed; use one of: %s" % (nw, q(kind), ", ".join(KINDS)))
            kind = "action"
        if kind in STEPS and not nonempty(n.get("name")):
            errors.append("%s: name is required for %s (a non-empty string)" % (nw, "an " + kind if kind in ("action", "accept", "object") else "a " + kind))
        elif "name" in n and not nonempty(n["name"]):
            errors.append("%s: name must be a non-empty string" % nw)
        if "stereotypes" in n:
            string_list(n["stereotypes"], "%s: stereotypes" % nw, errors)
        if "state" in n:
            if kind != "object":
                errors.append("%s: state is allowed only on an object node" % nw)
            elif not nonempty(n["state"]):
                errors.append("%s: state must be a non-empty string" % nw)
        partition = n.get("partition")
        if "partition" in n and not (isinstance(partition, str) and partition in partition_ids):
            known = ", ".join(sorted(partition_ids)) if partition_ids else "none defined"
            errors.append("%s: unknown partition %s (known partitions: %s)" % (nw, q(partition), known))
            partition = None
        elif partition_ids and "partition" not in n:
            errors.append("%s: the model has partitions, so every node names its partition" % nw)
        inputs = _validate_pins(n, nw, "inputs", errors)
        outputs = _validate_pins(n, nw, "outputs", errors)
        info.setdefault(nid, {"kind": kind, "partition": partition, "inputs": inputs, "outputs": outputs})
    return info


def _validate_regions(model, info, errors):
    """Return {node id: region id}."""
    regions = model.get("regions", [])
    owner = {}
    if not isinstance(regions, list):
        errors.append("regions: must be a list")
        return owner
    seen = set()
    for i, r in enumerate(regions):
        where = "regions[%d]" % i
        if not isinstance(r, dict):
            errors.append("%s: must be an object with an id and nodes" % where)
            continue
        rid = r.get("id")
        if not nonempty(rid):
            errors.append("%s: id is required (a non-empty string)" % where)
            continue
        rw = "region %s" % q(rid)
        check_fields(r, REGION_FIELDS, rw, errors)
        if rid in seen:
            errors.append("%s: duplicate id %s" % (where, q(rid)))
        seen.add(rid)
        if "name" in r and not nonempty(r["name"]):
            errors.append("%s: name must be a non-empty string" % rw)
        members = r.get("nodes")
        if not isinstance(members, list) or not members or not all(nonempty(m) for m in members):
            errors.append("%s: nodes is required (a non-empty list of node ids)" % rw)
            continue
        lanes = set()
        for m in members:
            if m not in info:
                errors.append("%s: unknown node %s" % (rw, q(m)))
                continue
            if m in owner:
                errors.append("%s: the node %s is already in the region %s; regions do not overlap"
                              % (rw, q(m), q(owner[m])))
            owner[m] = rid
            lanes.add(info[m]["partition"])
        if len(lanes) > 1:
            errors.append("%s: it crosses partitions (%s); an interruptible region lies within one partition"
                          % (rw, ", ".join(q(l) for l in sorted(l for l in lanes if l))))
    return owner


def _validate_flows(model, info, owner, errors):
    flows = model.get("flows", [])
    if not isinstance(flows, list):
        errors.append("flows: must be a list")
        return
    ins, outs, ids = {}, {}, set()
    checked = []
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
        known = True
        for end in ("from", "to"):
            v = f.get(end)
            if not nonempty(v):
                errors.append("%s: %s is required (a node id)" % (label, q(end)))
                known = False
            elif v not in info:
                errors.append("%s: unknown node %s in %s" % (label, q(v), q(end)))
                known = False
        if "kind" in f and f["kind"] not in FLOW_KINDS:
            errors.append("%s: kind %s is not allowed; use one of: %s" % (label, q(f["kind"]), ", ".join(FLOW_KINDS)))
        if "guard" in f and not nonempty(f["guard"]):
            errors.append("%s: guard must be a non-empty string" % label)
        if "weight" in f and (isinstance(f["weight"], bool) or not isinstance(f["weight"], int) or f["weight"] < 1):
            errors.append("%s: weight must be a whole number of at least 1" % label)
        mc.bool_fields(f, ("interrupting",), label, errors)
        if not known:
            continue
        src, dst = f["from"], f["to"]
        if src == dst:
            errors.append("%s: a flow cannot join a node to itself" % label)
            continue
        for field, node, pins in (("fromPin", src, "outputs"), ("toPin", dst, "inputs")):
            if field in f and f[field] not in info[node][pins]:
                have = ", ".join(info[node][pins]) if info[node][pins] else "none"
                errors.append("%s: unknown pin %s (the node %s lists %s: %s)" % (label, q(f[field]), q(node), pins, have))
        if f.get("interrupting") is True and not (src in owner and owner.get(dst) != owner[src]):
            errors.append("%s: an interrupting flow leaves an interruptible region: its source is in a region and its "
                          "target outside it" % label)
        outs.setdefault(src, []).append(f)
        ins.setdefault(dst, []).append(f)
        checked.append((label, f, src, dst))
    for label, f, src, dst in checked:
        flow_checks.check_ends(label, info[src]["kind"], info[dst]["kind"], errors)
    flow_checks.check_degrees({nid: node["kind"] for nid, node in info.items()}, ins, outs, errors)


def validate(model):
    """Return the list of problems found in a UML activity diagram model; an empty list means valid."""

    def body(errors):
        partition_ids = _validate_partitions(model, errors)
        info = _validate_nodes(model, partition_ids, errors)
        owner = _validate_regions(model, info, errors)
        _validate_flows(model, info, owner, errors)

    return mc.validate_document(model, MODEL_FIELDS, body)


if __name__ == "__main__":
    sys.exit(mc.main(sys.argv, "uml_activity_diagram_model.py", validate))
