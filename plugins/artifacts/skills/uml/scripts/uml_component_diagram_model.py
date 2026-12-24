#!/usr/bin/env python3
"""Validation of a UML component diagram model (python3, standard library only).

    validate(model) -> list[str]                          every problem found, empty when the model is valid
    python3 uml_component_diagram_model.py <model.json>   print the problems, exit 1 when there are any

The model format is described in ../references/component-diagram.md.
"""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.realpath(__file__)), "..", "..", "..", "shared", "scripts"))

import model_checks as mc  # noqa: E402
from model_checks import check_fields, nonempty, q, string_list  # noqa: E402

MAX_CONTAINERS = 16
CONNECTOR_KINDS = ("assembly", "delegation", "dependency", "realization")

MODEL_FIELDS = ("title", "description", "components", "interfaces", "connectors")
COMPONENT_FIELDS = ("id", "name", "parent", "stereotypes", "provides", "requires", "ports", "artifacts")
PORT_FIELDS = ("id", "name", "provides", "requires")
INTERFACE_FIELDS = ("id", "name")
CONNECTOR_FIELDS = ("kind", "from", "to", "interface", "label")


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
    """The interface ids of provides or requires, checked."""
    out = []
    if field not in item:
        return out
    if not string_list(item[field], "%s: %s" % (where, field), errors):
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


def _validate_ports(c, cid, interfaces, errors):
    """Return {port id: (provides, requires)}."""
    ports = {}
    items = c.get("ports", [])
    if not isinstance(items, list):
        errors.append("component %s: ports must be a list" % q(cid))
        return ports
    for j, p in enumerate(items):
        where = "component %s, ports[%d]" % (q(cid), j)
        if not isinstance(p, dict):
            errors.append("%s: must be an object with an id" % where)
            continue
        check_fields(p, PORT_FIELDS, where, errors)
        pid = p.get("id")
        if not nonempty(pid):
            errors.append("%s: id is required (a non-empty string)" % where)
            continue
        pw = "component %s, port %s" % (q(cid), q(pid))
        if "." in pid:
            errors.append("%s: id must not contain a dot (a dot separates a component from its port in a connector)" % pw)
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


def _validate_components(model, interfaces, errors):
    """Return (components {id: {parent, provides, requires, ports}}, parents)."""
    comps, parents = {}, {}
    items = model.get("components")
    if not isinstance(items, list) or not items:
        errors.append("components: at least one component is required")
        return comps
    for i, c in enumerate(items):
        where = "components[%d]" % i
        if not isinstance(c, dict):
            errors.append("%s: must be an object with an id and a name" % where)
            continue
        cid = c.get("id")
        if not nonempty(cid):
            errors.append("%s: id is required (a non-empty string)" % where)
            continue
        cw = "component %s" % q(cid)
        check_fields(c, COMPONENT_FIELDS, cw, errors)
        if "." in cid:
            errors.append("%s: id must not contain a dot (a dot separates a component from its port in a connector)" % cw)
        if cid in comps:
            errors.append("%s: duplicate component id %s" % (where, q(cid)))
            continue
        if not nonempty(c.get("name")):
            errors.append("%s: name is required (a non-empty string)" % cw)
        if "parent" in c and not nonempty(c["parent"]):
            errors.append("%s: parent must be a component id" % cw)
        if "stereotypes" in c:
            mc.check_stereotypes(c, cw, errors)
        if "artifacts" in c and string_list(c["artifacts"], "%s: artifacts" % cw, errors):
            seen = set()
            for a in c["artifacts"]:
                if a in seen:
                    errors.append("%s: duplicate artifact %s" % (cw, q(a)))
                seen.add(a)
        comps[cid] = {
            "parent": c.get("parent") if nonempty(c.get("parent")) else None,
            "provides": _interface_list(c, "provides", cw, interfaces, errors),
            "requires": _interface_list(c, "requires", cw, interfaces, errors),
            "ports": _validate_ports(c, cid, interfaces, errors),
        }
    for cid, c in comps.items():
        parent = c["parent"]
        if parent is not None and parent not in comps:
            errors.append("component %s: unknown parent %s (known components: %s)" % (q(cid), q(parent), ", ".join(sorted(comps))))
            c["parent"] = None
        parents[cid] = c["parent"]
    cycle = _cycle({k: v for k, v in parents.items() if v is not None})
    if cycle:
        errors.append("components: nesting cycle %s" % " -> ".join(cycle))
        for cid in cycle:
            comps[cid]["parent"] = None
    containers = {c["parent"] for c in comps.values() if c["parent"] is not None}
    if len(containers) > MAX_CONTAINERS:
        errors.append("components: %d components hold other components, at most %d are allowed (the five group colors "
                      "cycle, and every container is named); merge containers or split the diagram"
                      % (len(containers), MAX_CONTAINERS))
    return comps


def _cycle(parents):
    for start in parents:
        chain, node = [], start
        while node in parents and node not in chain:
            chain.append(node)
            node = parents[node]
        if node in chain:
            return chain[chain.index(node):] + [node]
    return None


def _ancestors(cid, comps):
    out, node = set(), comps[cid]["parent"]
    while node is not None and node not in out:
        out.add(node)
        node = comps[node]["parent"]
    return out


def _resolve(ref, comps):
    """(component id, port id or None, problem or None) of a connector end."""
    if not nonempty(ref):
        return None, None, "is required (a component id, or component.port for a port)"
    cid, _, pid = ref.partition(".")
    if cid not in comps:
        return None, None, "names the unknown component %s" % q(cid)
    if "." in ref and pid not in comps[cid]["ports"]:
        have = ", ".join(sorted(comps[cid]["ports"])) if comps[cid]["ports"] else "none"
        return None, None, "names the unknown port %s (component %s has: %s)" % (q(pid), q(cid), have)
    return cid, (pid if "." in ref else None), None


def _provides_requires(comps, cid, pid):
    c = comps[cid]
    if pid is not None:
        return c["ports"][pid]
    return c["provides"], c["requires"]


def _validate_connectors(model, comps, interfaces, errors):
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
        kind = r.get("kind")
        if kind not in CONNECTOR_KINDS:
            errors.append("%s: kind %s is not allowed; use one of: %s"
                          % (label, q(kind) if kind is not None else "missing", ", ".join(CONNECTOR_KINDS)))
        if "label" in r and not nonempty(r["label"]):
            errors.append("%s: label must be a non-empty string" % label)
        if "interface" in r and kind != "assembly":
            errors.append("%s: interface is allowed only on an assembly" % label)
        ends, known = {}, True
        for end in ("from", "to"):
            cid, pid, problem = _resolve(r.get(end), comps)
            if problem:
                errors.append("%s: %s %s" % (label, q(end), problem))
                known = False
            ends[end] = (cid, pid)
        if not known:
            continue
        (fc, fp), (tc, tp) = ends["from"], ends["to"]
        if fc == tc:
            errors.append("%s: a component cannot be joined to itself" % label)
            continue
        if kind in ("dependency", "realization") and (fp or tp):
            errors.append("%s: a %s joins components, not ports" % (label, kind))
        elif kind == "assembly":
            iface = r.get("interface")
            if not nonempty(iface):
                errors.append("%s: an assembly names the interface it joins (interface)" % label)
            elif iface not in interfaces:
                errors.append("%s: unknown interface %s" % (label, q(iface)))
            else:
                if iface not in _provides_requires(comps, fc, fp)[1]:
                    errors.append("%s: %s does not require %s; the end it requires it at is \"from\""
                                  % (label, q(r["from"]), q(iface)))
                if iface not in _provides_requires(comps, tc, tp)[0]:
                    errors.append("%s: %s does not provide %s; the end it provides it at is \"to\""
                                  % (label, q(r["to"]), q(iface)))
        elif kind == "delegation":
            inner_first = fc in _ancestors(tc, comps) and fp is not None and tc != fc
            inner_second = tc in _ancestors(fc, comps) and tp is not None and tc != fc
            if not (inner_first or inner_second):
                errors.append("%s: a delegation joins a port of a container and a part inside it" % label)
            else:
                prov, req = _provides_requires(comps, *((fc, fp) if inner_first else (tc, tp)))
                if inner_first and req:
                    errors.append("%s: the port requires an interface, so the delegation runs outward, from the part to the port" % label)
                if inner_second and prov:
                    errors.append("%s: the port provides an interface, so the delegation runs inward, from the port to the part" % label)


def validate(model):
    """Return the list of problems found in a UML component diagram model; an empty list means valid."""

    def body(errors):
        interfaces = _validate_interfaces(model, errors)
        comps = _validate_components(model, interfaces, errors)
        _validate_connectors(model, comps, interfaces, errors)

    return mc.validate_document(model, MODEL_FIELDS, body)


if __name__ == "__main__":
    sys.exit(mc.main(sys.argv, "uml_component_diagram_model.py", validate))
