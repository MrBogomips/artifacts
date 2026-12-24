#!/usr/bin/env python3
"""Validation of a UML package diagram model (python3, standard library only).

    validate(model) -> list[str]                     every problem found, empty when the model is valid
    python3 uml_package_diagram_model.py <model.json>   print the problems, exit 1 when there are any

The model format is described in ../references/package-diagram.md.
"""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.realpath(__file__)), "..", "..", "..", "shared", "scripts"))

import model_checks as mc  # noqa: E402
from model_checks import check_fields, nonempty, q  # noqa: E402

MAX_PACKAGES = 16
MEMBER_KINDS = ("class", "interface", "enumeration")
DEPENDENCY_KINDS = ("import", "access", "merge", "dependency")

MODEL_FIELDS = ("title", "description", "packages", "dependencies")
PACKAGE_FIELDS = ("id", "name", "parent", "stereotypes", "members")
MEMBER_FIELDS = ("name", "kind")
DEPENDENCY_FIELDS = ("from", "to", "kind", "label")


def _validate_member(m, pid, j, errors):
    where = "package %s, members[%d]" % (q(pid), j)
    if not isinstance(m, dict):
        errors.append("%s: must be an object with a name" % where)
        return None
    check_fields(m, MEMBER_FIELDS, where, errors)
    name = m.get("name")
    if not nonempty(name):
        errors.append("%s: name is required (a non-empty string)" % where)
        return None
    if "kind" in m and m["kind"] not in MEMBER_KINDS:
        errors.append("package %s, member %s: kind %s is not allowed; use one of: %s"
                      % (q(pid), q(name), q(m["kind"]), ", ".join(MEMBER_KINDS)))
    return name


def _validate_package(p, i, errors):
    """Return the id of a package, or None when it has no usable id."""
    where = "packages[%d]" % i
    if not isinstance(p, dict):
        errors.append("%s: must be an object with an id and a name" % where)
        return None
    pid = p.get("id")
    if not nonempty(pid):
        errors.append("%s: id is required (a non-empty string)" % where)
        return None
    pw = "package %s" % q(pid)
    check_fields(p, PACKAGE_FIELDS, pw, errors)
    if not nonempty(p.get("name")):
        errors.append("%s: name is required (a non-empty string)" % pw)
    if "parent" in p and not nonempty(p["parent"]):
        errors.append("%s: parent must be a package id" % pw)
    if "stereotypes" in p:
        st = p["stereotypes"]
        if not isinstance(st, list) or not all(nonempty(v) for v in st):
            errors.append("%s: stereotypes must be a list of non-empty text values" % pw)
    members = p.get("members", [])
    if not isinstance(members, list):
        errors.append("%s: members must be a list" % pw)
    else:
        seen = set()
        for j, m in enumerate(members):
            name = _validate_member(m, pid, j, errors)
            if name is not None:
                if name in seen:
                    errors.append("%s: duplicate member %s" % (pw, q(name)))
                seen.add(name)
    return pid


def _nesting_cycle(parents):
    """The first cycle of the parent links as a list of ids closed on its start, or None."""
    for start in parents:
        chain, node = [], start
        while node in parents and node not in chain:
            chain.append(node)
            node = parents[node]
        if node in chain:
            return chain[chain.index(node):] + [node]
    return None


def _validate_packages(model, errors):
    """Return ({id: parent id or None}, ids)."""
    parents, ids = {}, set()
    packages = model.get("packages")
    if not isinstance(packages, list) or not packages:
        errors.append("packages: at least one package is required")
        return parents
    if len(packages) > MAX_PACKAGES:
        errors.append("packages: %d packages, at most %d are allowed (the five group colors cycle, and every "
                      "package is named); merge packages or split the diagram" % (len(packages), MAX_PACKAGES))
    for i, p in enumerate(packages):
        pid = _validate_package(p, i, errors)
        if pid is None:
            continue
        if pid in ids:
            errors.append("packages[%d]: duplicate package id %s" % (i, q(pid)))
            continue
        ids.add(pid)
        parents[pid] = p.get("parent") if nonempty(p.get("parent")) else None
    for pid, parent in list(parents.items()):
        if parent is not None and parent not in ids:
            errors.append("package %s: unknown parent %s (known packages: %s)" % (q(pid), q(parent), ", ".join(sorted(ids))))
            parents[pid] = None
    cycle = _nesting_cycle({k: v for k, v in parents.items() if v is not None})
    if cycle:
        errors.append("packages: nesting cycle %s" % " -> ".join(cycle))
        for pid in cycle:
            parents[pid] = None
    return parents


def _ancestors(pid, parents):
    out, node = set(), parents.get(pid)
    while node is not None and node not in out:
        out.add(node)
        node = parents.get(node)
    return out


def _validate_dependencies(model, parents, errors):
    deps = model.get("dependencies", [])
    if not isinstance(deps, list):
        errors.append("dependencies: must be a list")
        return
    for i, d in enumerate(deps):
        if not isinstance(d, dict):
            errors.append("dependencies[%d]: must be an object" % i)
            continue
        label = "dependencies[%d] (%s -> %s)" % (i, d.get("from"), d.get("to"))
        check_fields(d, DEPENDENCY_FIELDS, label, errors)
        kind = d.get("kind")
        if kind not in DEPENDENCY_KINDS:
            errors.append("%s: kind %s is not allowed; use one of: %s"
                          % (label, q(kind) if kind is not None else "missing", ", ".join(DEPENDENCY_KINDS)))
        known = True
        for end in ("from", "to"):
            v = d.get(end)
            if not nonempty(v):
                errors.append("%s: %s is required (a package id)" % (label, q(end)))
                known = False
            elif v not in parents:
                errors.append("%s: unknown package %s in %s" % (label, q(v), q(end)))
                known = False
        if "label" in d and not nonempty(d["label"]):
            errors.append("%s: label must be a non-empty string" % label)
        if not known:
            continue
        a, b = d["from"], d["to"]
        if a == b:
            errors.append("%s: a package cannot depend on itself" % label)
        elif b in _ancestors(a, parents) or a in _ancestors(b, parents):
            errors.append("%s: a package cannot depend on a package that contains it or that it contains; "
                          "nesting already says so" % label)


def validate(model):
    """Return the list of problems found in a UML package diagram model; an empty list means valid."""

    def body(errors):
        parents = _validate_packages(model, errors)
        _validate_dependencies(model, parents, errors)

    return mc.validate_document(model, MODEL_FIELDS, body)


if __name__ == "__main__":
    sys.exit(mc.main(sys.argv, "uml_package_diagram_model.py", validate))
