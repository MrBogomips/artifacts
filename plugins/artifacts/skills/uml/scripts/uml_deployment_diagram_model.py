#!/usr/bin/env python3
"""Validation of a UML deployment diagram model (python3, standard library only).

    validate(model) -> list[str]                           every problem found, empty when the model is valid
    python3 uml_deployment_diagram_model.py <model.json>   print the problems, exit 1 when there are any

The model format is described in ../references/deployment-diagram.md.
"""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.realpath(__file__)), "..", "..", "..", "shared", "scripts"))

import model_checks as mc  # noqa: E402
from model_checks import MULTIPLICITY_FORMS, bad_multiplicity, check_fields, nonempty, q, string_list  # noqa: E402

MAX_CONTAINERS = 16
NODE_KINDS = ("node", "device", "environment")

MODEL_FIELDS = ("title", "description", "nodes", "artifacts", "components", "paths", "dependencies", "specifications")
NODE_FIELDS = ("id", "name", "kind", "parent", "stereotypes")
ARTIFACT_FIELDS = ("id", "name", "node", "manifests", "stereotypes")
COMPONENT_FIELDS = ("id", "name")
PATH_FIELDS = ("from", "to", "protocol", "label", "fromMultiplicity", "toMultiplicity")
DEPENDENCY_FIELDS = ("from", "to", "label")
SPECIFICATION_FIELDS = ("id", "artifact", "name", "properties")
PROPERTY_FIELDS = ("name", "value")


def _items(model, key, errors):
    items = model.get(key, [])
    if not isinstance(items, list):
        errors.append("%s: must be a list" % key)
        return []
    return items


def _claim(ids, kind, eid, where, errors):
    """One namespace for nodes, artifacts, components and specifications."""
    if eid in ids:
        errors.append("%s: duplicate id %s (nodes, artifacts, components and specifications share one namespace)"
                      % (where, q(eid)))
        return False
    ids[eid] = kind
    return True


def _validate_nodes(model, ids, errors):
    """Return {node id: parent id or None}."""
    parents = {}
    items = model.get("nodes")
    if not isinstance(items, list) or not items:
        errors.append("nodes: at least one node is required")
        return parents
    for i, n in enumerate(items):
        where = "nodes[%d]" % i
        if not isinstance(n, dict):
            errors.append("%s: must be an object with an id and a name" % where)
            continue
        nid = n.get("id")
        if not nonempty(nid):
            errors.append("%s: id is required (a non-empty string)" % where)
            continue
        nw = "node %s" % q(nid)
        check_fields(n, NODE_FIELDS, nw, errors)
        if not _claim(ids, "node", nid, where, errors):
            continue
        if not nonempty(n.get("name")):
            errors.append("%s: name is required (a non-empty string)" % nw)
        if "kind" in n and n["kind"] not in NODE_KINDS:
            errors.append("%s: kind %s is not allowed; use one of: %s" % (nw, q(n["kind"]), ", ".join(NODE_KINDS)))
        if "parent" in n and not nonempty(n["parent"]):
            errors.append("%s: parent must be a node id" % nw)
        if "stereotypes" in n:
            mc.check_stereotypes(n, nw, errors)
        parents[nid] = n.get("parent") if nonempty(n.get("parent")) else None
    for nid, parent in list(parents.items()):
        if parent is not None and parent not in parents:
            errors.append("node %s: unknown parent %s (known nodes: %s)" % (q(nid), q(parent), ", ".join(sorted(parents))))
            parents[nid] = None
    cycle = _cycle({k: v for k, v in parents.items() if v is not None})
    if cycle:
        errors.append("nodes: nesting cycle %s" % " -> ".join(cycle))
        for nid in cycle:
            parents[nid] = None
    return parents


def _cycle(parents):
    for start in parents:
        chain, node = [], start
        while node in parents and node not in chain:
            chain.append(node)
            node = parents[node]
        if node in chain:
            return chain[chain.index(node):] + [node]
    return None


def _validate_components(model, ids, errors):
    for i, c in enumerate(_items(model, "components", errors)):
        where = "components[%d]" % i
        if not isinstance(c, dict):
            errors.append("%s: must be an object with an id and a name" % where)
            continue
        cid = c.get("id")
        if not nonempty(cid):
            errors.append("%s: id is required (a non-empty string)" % where)
            continue
        check_fields(c, COMPONENT_FIELDS, "component %s" % q(cid), errors)
        if _claim(ids, "component", cid, where, errors) and not nonempty(c.get("name")):
            errors.append("component %s: name is required (a non-empty string)" % q(cid))


def _validate_artifacts(model, ids, nodes, errors):
    hosts = set()
    for i, a in enumerate(_items(model, "artifacts", errors)):
        where = "artifacts[%d]" % i
        if not isinstance(a, dict):
            errors.append("%s: must be an object with an id, a name and a node" % where)
            continue
        aid = a.get("id")
        if not nonempty(aid):
            errors.append("%s: id is required (a non-empty string)" % where)
            continue
        aw = "artifact %s" % q(aid)
        check_fields(a, ARTIFACT_FIELDS, aw, errors)
        _claim(ids, "artifact", aid, where, errors)
        if not nonempty(a.get("name")):
            errors.append("%s: name is required (a non-empty string)" % aw)
        node = a.get("node")
        if not isinstance(node, str) or node not in nodes:
            known = ", ".join(sorted(nodes)) if nodes else "none defined"
            errors.append("%s: unknown node %s (an artifact is deployed on a node; known nodes: %s)"
                          % (aw, q(node) if node is not None else "missing", known))
        else:
            hosts.add(node)
        if "stereotypes" in a:
            mc.check_stereotypes(a, aw, errors)
        if "manifests" in a and string_list(a["manifests"], "%s: manifests" % aw, errors):
            for c in a["manifests"]:
                if ids.get(c) != "component":
                    errors.append("%s: unknown component %s in manifests (list it under components)" % (aw, q(c)))
    return hosts


def _validate_paths(model, nodes, errors):
    for i, r in enumerate(_items(model, "paths", errors)):
        if not isinstance(r, dict):
            errors.append("paths[%d]: must be an object" % i)
            continue
        label = "paths[%d] (%s -> %s)" % (i, r.get("from"), r.get("to"))
        check_fields(r, PATH_FIELDS, label, errors)
        known = True
        for end in ("from", "to"):
            v = r.get(end)
            if not nonempty(v):
                errors.append("%s: %s is required (a node id)" % (label, q(end)))
                known = False
            elif v not in nodes:
                errors.append("%s: unknown node %s in %s (a communication path joins nodes)" % (label, q(v), q(end)))
                known = False
        for field in ("protocol", "label"):
            if field in r and not nonempty(r[field]):
                errors.append("%s: %s must be a non-empty string" % (label, field))
        for field in ("fromMultiplicity", "toMultiplicity"):
            if field in r and bad_multiplicity(r[field]):
                errors.append("%s: %s %s is not allowed; use %s" % (label, field, q(r[field]), MULTIPLICITY_FORMS))
        if known and r["from"] == r["to"]:
            errors.append("%s: a node cannot be joined to itself" % label)


def _validate_dependencies(model, ids, errors):
    for i, r in enumerate(_items(model, "dependencies", errors)):
        if not isinstance(r, dict):
            errors.append("dependencies[%d]: must be an object" % i)
            continue
        label = "dependencies[%d] (%s -> %s)" % (i, r.get("from"), r.get("to"))
        check_fields(r, DEPENDENCY_FIELDS, label, errors)
        known = True
        for end in ("from", "to"):
            v = r.get(end)
            if not nonempty(v):
                errors.append("%s: %s is required (a node, artifact or component id)" % (label, q(end)))
                known = False
            elif v not in ids:
                errors.append("%s: unknown element %s in %s" % (label, q(v), q(end)))
                known = False
            elif ids[v] == "specification":
                errors.append("%s: a dependency does not join a specification" % label)
                known = False
        if "label" in r and not nonempty(r["label"]):
            errors.append("%s: label must be a non-empty string" % label)
        if known and r["from"] == r["to"]:
            errors.append("%s: an element cannot be joined to itself" % label)


def _validate_specifications(model, ids, errors):
    for i, s in enumerate(_items(model, "specifications", errors)):
        where = "specifications[%d]" % i
        if not isinstance(s, dict):
            errors.append("%s: must be an object with an id, an artifact and properties" % where)
            continue
        sid = s.get("id")
        if not nonempty(sid):
            errors.append("%s: id is required (a non-empty string)" % where)
            continue
        sw = "specification %s" % q(sid)
        check_fields(s, SPECIFICATION_FIELDS, sw, errors)
        _claim(ids, "specification", sid, where, errors)
        art = s.get("artifact")
        if not isinstance(art, str) or ids.get(art) != "artifact":
            errors.append("%s: unknown artifact %s (a specification belongs to an artifact)" % (sw, q(art) if art is not None else "missing"))
        if "name" in s and not nonempty(s["name"]):
            errors.append("%s: name must be a non-empty string" % sw)
        props = s.get("properties")
        if not isinstance(props, list) or not props:
            errors.append("%s: properties is required (at least one name and value)" % sw)
            continue
        seen = set()
        for j, p in enumerate(props):
            pw = "%s, properties[%d]" % (sw, j)
            if not isinstance(p, dict):
                errors.append("%s: must be an object with a name and a value" % pw)
                continue
            check_fields(p, PROPERTY_FIELDS, pw, errors)
            if not nonempty(p.get("name")):
                errors.append("%s: name is required (a non-empty string)" % pw)
            elif p["name"] in seen:
                errors.append("%s: duplicate property %s" % (sw, q(p["name"])))
            else:
                seen.add(p["name"])
            if not isinstance(p.get("value"), str):
                errors.append("%s: value is required (text)" % pw)


def _containers(parents, hosts):
    return set(v for v in parents.values() if v is not None) | hosts


def validate(model):
    """Return the list of problems found in a UML deployment diagram model; an empty list means valid."""

    def body(errors):
        ids = {}
        parents = _validate_nodes(model, ids, errors)
        _validate_components(model, ids, errors)
        hosts = _validate_artifacts(model, ids, parents, errors)
        _validate_paths(model, parents, errors)
        _validate_dependencies(model, ids, errors)
        _validate_specifications(model, ids, errors)
        containers = _containers(parents, hosts)
        if len(containers) > MAX_CONTAINERS:
            errors.append("nodes: %d nodes hold nodes or artifacts, at most %d are allowed (the five group colors cycle, "
                          "and every container is named); merge nodes or split the diagram" % (len(containers), MAX_CONTAINERS))

    return mc.validate_document(model, MODEL_FIELDS, body)


if __name__ == "__main__":
    sys.exit(mc.main(sys.argv, "uml_deployment_diagram_model.py", validate))
