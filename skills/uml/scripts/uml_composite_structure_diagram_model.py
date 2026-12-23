#!/usr/bin/env python3
"""Validation of a UML composite structure diagram model (python3, standard library only).

    validate(model) -> list[str]                                  every problem found, empty when the model is valid
    python3 uml_composite_structure_diagram_model.py <model.json>  print the problems, exit 1 when there are any

The model format is described in ../references/composite-structure-diagram.md.
"""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.realpath(__file__)), "..", "..", "..", "shared", "scripts"))

import model_checks as mc  # noqa: E402
from model_checks import MULTIPLICITY_FORMS, bad_multiplicity, check_fields, nonempty, q, string_list  # noqa: E402

MAX_CONTAINERS = 16
CONNECTOR_KINDS = ("connector", "assembly", "delegation")
SELF = "self"

MODEL_FIELDS = ("title", "description", "classifier", "interfaces", "parts", "connectors", "collaborations")
CLASSIFIER_FIELDS = ("name", "stereotypes", "ports")
PART_FIELDS = ("id", "name", "type", "multiplicity", "parent", "stereotypes", "provides", "requires", "ports")
PORT_FIELDS = ("id", "name", "provides", "requires")
INTERFACE_FIELDS = ("id", "name")
CONNECTOR_FIELDS = ("kind", "from", "to", "interface", "label", "fromMultiplicity", "toMultiplicity")
COLLABORATION_FIELDS = ("id", "name", "type", "bindings")
BINDING_FIELDS = ("role", "part")


def _validate_interfaces(model, errors):
    ids = set()
    items = model.get("interfaces", [])
    if not isinstance(items, list):
        errors.append("interfaces: must be a list")
        return ids
    for i, it in enumerate(items):
        where = "interfaces[%d]" % i
        if not isinstance(it, dict):
            errors.append("%s: must be an object with an id and a name" % where)
            continue
        check_fields(it, INTERFACE_FIELDS, where, errors)
        iid = it.get("id")
        if not nonempty(iid):
            errors.append("%s: id is required (a non-empty string)" % where)
            continue
        if iid in ids:
            errors.append("%s: duplicate interface id %s" % (where, q(iid)))
        ids.add(iid)
        if not nonempty(it.get("name")):
            errors.append("interface %s: name is required (a non-empty string)" % q(iid))
    return ids


def _interface_list(item, field, where, interfaces, errors):
    out = []
    if field not in item or not string_list(item[field], "%s: %s" % (where, field), errors):
        return out
    for v in item[field]:
        if v not in interfaces:
            known = ", ".join(sorted(interfaces)) if interfaces else "none defined"
            errors.append("%s: unknown interface %s in %s (known interfaces: %s)" % (where, q(v), field, known))
        elif v in out:
            errors.append("%s: %s lists %s twice" % (where, field, q(v)))
        else:
            out.append(v)
    return out


def _validate_ports(owner, where, interfaces, errors):
    """Return {port id: (provides, requires)}."""
    ports = {}
    items = owner.get("ports", [])
    if not isinstance(items, list):
        errors.append("%s: ports must be a list" % where)
        return ports
    for j, p in enumerate(items):
        pw = "%s, ports[%d]" % (where, j)
        if not isinstance(p, dict):
            errors.append("%s: must be an object with an id" % pw)
            continue
        check_fields(p, PORT_FIELDS, pw, errors)
        pid = p.get("id")
        if not nonempty(pid):
            errors.append("%s: id is required (a non-empty string)" % pw)
            continue
        pw = "%s, port %s" % (where, q(pid))
        if "." in pid:
            errors.append("%s: id must not contain a dot (a dot separates a part from its port in a connector)" % pw)
        if pid in ports:
            errors.append("%s: duplicate port id" % pw)
        if "name" in p and not nonempty(p["name"]):
            errors.append("%s: name must be a non-empty string" % pw)
        prov = _interface_list(p, "provides", pw, interfaces, errors)
        req = _interface_list(p, "requires", pw, interfaces, errors)
        if len(prov) + len(req) > 1:
            errors.append("%s: a port carries one interface; give each interface its own port" % pw)
        ports[pid] = (prov, req)
    return ports


def _validate_classifier(model, interfaces, errors):
    c = model.get("classifier")
    if not isinstance(c, dict):
        errors.append("classifier: required, an object with a name (the classifier whose structure the diagram shows)")
        return {"parent": None, "provides": [], "requires": [], "ports": {}}
    check_fields(c, CLASSIFIER_FIELDS, "classifier", errors)
    if not nonempty(c.get("name")):
        errors.append("classifier: name is required (a non-empty string)")
    if "stereotypes" in c:
        mc.check_stereotypes(c, "classifier", errors)
    return {"parent": None, "provides": [], "requires": [], "ports": _validate_ports(c, "classifier", interfaces, errors)}


def _validate_parts(model, interfaces, errors):
    parts = {SELF: {"parent": None, "provides": [], "requires": [], "ports": {}}}
    items = model.get("parts")
    if not isinstance(items, list) or not items:
        errors.append("parts: at least one part is required")
        return parts
    for i, c in enumerate(items):
        where = "parts[%d]" % i
        if not isinstance(c, dict):
            errors.append("%s: must be an object with an id and a name" % where)
            continue
        cid = c.get("id")
        if not nonempty(cid):
            errors.append("%s: id is required (a non-empty string)" % where)
            continue
        cw = "part %s" % q(cid)
        check_fields(c, PART_FIELDS, cw, errors)
        if "." in cid:
            errors.append("%s: id must not contain a dot (a dot separates a part from its port in a connector)" % cw)
        if cid == SELF:
            errors.append("%s: the id \"self\" names the classifier in a connector; choose another" % cw)
            continue
        if cid in parts:
            errors.append("%s: duplicate part id %s" % (where, q(cid)))
            continue
        if not nonempty(c.get("name")):
            errors.append("%s: name is required (a non-empty string)" % cw)
        for field in ("type",):
            if field in c and not nonempty(c[field]):
                errors.append("%s: %s must be a non-empty string" % (cw, field))
        if "multiplicity" in c and bad_multiplicity(c["multiplicity"]):
            errors.append("%s: multiplicity %s is not allowed; use %s" % (cw, q(c["multiplicity"]), MULTIPLICITY_FORMS))
        if "parent" in c and not nonempty(c["parent"]):
            errors.append("%s: parent must be a part id" % cw)
        if "stereotypes" in c:
            mc.check_stereotypes(c, cw, errors)
        parts[cid] = {
            "parent": c.get("parent") if nonempty(c.get("parent")) else None,
            "provides": _interface_list(c, "provides", cw, interfaces, errors),
            "requires": _interface_list(c, "requires", cw, interfaces, errors),
            "ports": _validate_ports(c, cw, interfaces, errors),
        }
    names = [k for k in parts if k != SELF]
    for cid in names:
        parent = parts[cid]["parent"]
        if parent is not None and parent not in parts:
            errors.append("part %s: unknown parent %s (known parts: %s)" % (q(cid), q(parent), ", ".join(sorted(names))))
            parts[cid]["parent"] = None
        elif parent == SELF:
            parts[cid]["parent"] = None
    cycle = _cycle({k: parts[k]["parent"] for k in names if parts[k]["parent"] is not None})
    if cycle:
        errors.append("parts: nesting cycle %s" % " -> ".join(cycle))
        for cid in cycle:
            parts[cid]["parent"] = None
    holders = {parts[k]["parent"] for k in names if parts[k]["parent"] is not None}
    if len(holders) > MAX_CONTAINERS:
        errors.append("parts: %d parts hold other parts, at most %d are allowed (the five group colors cycle, and "
                      "every container is named); merge parts or split the diagram" % (len(holders), MAX_CONTAINERS))
    return parts


def _cycle(parents):
    for start in parents:
        chain, node = [], start
        while node in parents and node not in chain:
            chain.append(node)
            node = parents[node]
        if node in chain:
            return chain[chain.index(node):] + [node]
    return None


def _ancestors(cid, parts):
    """The parts that hold cid, nearest first, ending with the classifier."""
    out, node = [], parts[cid]["parent"] if cid != SELF else None
    while node is not None and node not in out:
        out.append(node)
        node = parts[node]["parent"]
    if cid != SELF:
        out.append(SELF)
    return out


def _resolve(ref, parts):
    """(owner id, port id or None, problem or None) of a connector end."""
    if not nonempty(ref):
        return None, None, "is required (a part id, part.port for a port, self.port for a port of the classifier)"
    cid, _, pid = ref.partition(".")
    if cid not in parts:
        return None, None, "names the unknown part %s" % q(cid)
    if "." in ref and pid not in parts[cid]["ports"]:
        have = ", ".join(sorted(parts[cid]["ports"])) if parts[cid]["ports"] else "none"
        return None, None, "names the unknown port %s (%s has: %s)" % (q(pid), q(cid), have)
    if cid == SELF and "." not in ref:
        return None, None, "names the classifier itself; a connector ends at a part or at a port of the classifier (self.port)"
    return cid, (pid if "." in ref else None), None


def _provides_requires(parts, cid, pid):
    c = parts[cid]
    return c["ports"][pid] if pid is not None else (c["provides"], c["requires"])


def _validate_connectors(model, parts, interfaces, errors):
    items = model.get("connectors", [])
    if not isinstance(items, list):
        errors.append("connectors: must be a list")
        return
    for i, r in enumerate(items):
        if not isinstance(r, dict):
            errors.append("connectors[%d]: must be an object" % i)
            continue
        label = "connectors[%d] (%s -> %s)" % (i, r.get("from"), r.get("to"))
        check_fields(r, CONNECTOR_FIELDS, label, errors)
        kind = r.get("kind", "connector")
        if kind not in CONNECTOR_KINDS:
            errors.append("%s: kind %s is not allowed; use one of: %s" % (label, q(kind), ", ".join(CONNECTOR_KINDS)))
        if "label" in r and not nonempty(r["label"]):
            errors.append("%s: label must be a non-empty string" % label)
        if "interface" in r and kind != "assembly":
            errors.append("%s: interface is allowed only on an assembly" % label)
        for field in ("fromMultiplicity", "toMultiplicity"):
            if field in r and kind != "connector":
                errors.append("%s: %s is allowed only on a plain connector" % (label, field))
            elif field in r and bad_multiplicity(r[field]):
                errors.append("%s: %s %s is not allowed; use %s" % (label, field, q(r[field]), MULTIPLICITY_FORMS))
        ends, known = {}, True
        for end in ("from", "to"):
            cid, pid, problem = _resolve(r.get(end), parts)
            if problem:
                errors.append("%s: %s %s" % (label, q(end), problem))
                known = False
            ends[end] = (cid, pid)
        if not known:
            continue
        (fc, fp), (tc, tp) = ends["from"], ends["to"]
        if fc == tc:
            errors.append("%s: a part cannot be joined to itself" % label)
            continue
        if kind == "connector" and SELF in (fc, tc):
            errors.append("%s: a plain connector joins parts; a port of the classifier is joined to a part by a delegation" % label)
        elif kind == "assembly":
            iface = r.get("interface")
            if not nonempty(iface):
                errors.append("%s: an assembly names the interface it joins (interface)" % label)
            elif iface not in interfaces:
                errors.append("%s: unknown interface %s" % (label, q(iface)))
            else:
                if iface not in _provides_requires(parts, fc, fp)[1]:
                    errors.append("%s: %s does not require %s; the end it requires it at is \"from\"" % (label, q(r["from"]), q(iface)))
                if iface not in _provides_requires(parts, tc, tp)[0]:
                    errors.append("%s: %s does not provide %s; the end it provides it at is \"to\"" % (label, q(r["to"]), q(iface)))
        elif kind == "delegation":
            inner_first = fc in _ancestors(tc, parts) and fp is not None
            inner_second = tc in _ancestors(fc, parts) and tp is not None
            if not (inner_first or inner_second):
                errors.append("%s: a delegation joins a port of the classifier (or of a part that holds parts) and a part inside it" % label)
            else:
                prov, req = _provides_requires(parts, *((fc, fp) if inner_first else (tc, tp)))
                if inner_first and req:
                    errors.append("%s: the port requires an interface, so the delegation runs outward, from the part to the port" % label)
                if inner_second and prov:
                    errors.append("%s: the port provides an interface, so the delegation runs inward, from the port to the part" % label)


def _validate_collaborations(model, parts, errors):
    items = model.get("collaborations", [])
    if not isinstance(items, list):
        errors.append("collaborations: must be a list")
        return
    seen = set()
    for i, c in enumerate(items):
        where = "collaborations[%d]" % i
        if not isinstance(c, dict):
            errors.append("%s: must be an object with an id, a name and bindings" % where)
            continue
        check_fields(c, COLLABORATION_FIELDS, where, errors)
        cid = c.get("id")
        if not nonempty(cid):
            errors.append("%s: id is required (a non-empty string)" % where)
            continue
        cw = "collaboration %s" % q(cid)
        if cid in seen or cid in parts:
            errors.append("%s: duplicate id %s (parts and collaborations share one namespace)" % (where, q(cid)))
            continue
        seen.add(cid)
        if not nonempty(c.get("name")):
            errors.append("%s: name is required (a non-empty string)" % cw)
        if "type" in c and not nonempty(c["type"]):
            errors.append("%s: type must be a non-empty string" % cw)
        binds = c.get("bindings")
        if not isinstance(binds, list) or not binds:
            errors.append("%s: bindings is required (at least one role bound to a part)" % cw)
            continue
        pairs = set()
        for j, b in enumerate(binds):
            bw = "%s, bindings[%d]" % (cw, j)
            if not isinstance(b, dict):
                errors.append("%s: must be an object with a role and a part" % bw)
                continue
            check_fields(b, BINDING_FIELDS, bw, errors)
            if not nonempty(b.get("role")):
                errors.append("%s: role is required (a non-empty string, the role the part plays)" % bw)
            part = b.get("part")
            if not isinstance(part, str) or part not in parts or part == SELF:
                errors.append("%s: unknown part %s" % (bw, q(part) if part is not None else "missing"))
            elif isinstance(b.get("role"), str) and (b.get("role"), part) in pairs:
                errors.append("%s: part %s is bound to role %s twice" % (cw, q(part), q(b.get("role"))))
            elif isinstance(b.get("role"), str):
                pairs.add((b.get("role"), part))


def validate(model):
    """Return the list of problems found in a UML composite structure diagram model; an empty list means valid."""

    def body(errors):
        interfaces = _validate_interfaces(model, errors)
        classifier = _validate_classifier(model, interfaces, errors)
        parts = _validate_parts(model, interfaces, errors)
        parts[SELF] = classifier
        _validate_connectors(model, parts, interfaces, errors)
        _validate_collaborations(model, parts, errors)

    return mc.validate_document(model, MODEL_FIELDS, body)


if __name__ == "__main__":
    sys.exit(mc.main(sys.argv, "uml_composite_structure_diagram_model.py", validate))
