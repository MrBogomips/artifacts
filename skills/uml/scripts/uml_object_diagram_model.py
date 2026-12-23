#!/usr/bin/env python3
"""Validation of a UML object diagram model (python3, standard library only).

    validate(model) -> list[str]                    every problem found, empty when the model is valid
    python3 uml_object_diagram_model.py <model.json>   print the problems, exit 1 when there are any

The model format is described in ../references/object-diagram.md.
"""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.realpath(__file__)), "..", "..", "..", "shared", "scripts"))

import model_checks as mc  # noqa: E402
from model_checks import check_fields, nonempty, q, string_list  # noqa: E402

MAX_PACKAGES = 16

MODEL_FIELDS = ("title", "description", "packages", "objects", "links")
PACKAGE_FIELDS = ("id", "label")
OBJECT_FIELDS = ("id", "class", "name", "package", "stereotypes", "slots", "literal")
SLOT_FIELDS = ("name", "type", "value")
LINK_FIELDS = ("from", "to", "name", "fromEnd", "toEnd")
END_FIELDS = ("role", "navigable")


def _validate_packages(model, errors):
    return mc.check_groups(model, "packages", PACKAGE_FIELDS,
                           "packages: %%d packages, at most %d are allowed (the five group colors cycle, and every "
                           "zone is labelled); merge packages or split the diagram" % MAX_PACKAGES, errors)


def _validate_slot(s, oid, j, errors):
    where = "object %s, slots[%d]" % (q(oid), j)
    if not isinstance(s, dict):
        errors.append("%s: must be an object with a name and a value" % where)
        return None
    check_fields(s, SLOT_FIELDS, where, errors)
    name = s.get("name")
    if not nonempty(name):
        errors.append("%s: name is required (a non-empty string)" % where)
        return None
    where = "object %s, slot %s" % (q(oid), q(name))
    if "value" not in s:
        errors.append("%s: value is required (text, as it is to be shown)" % where)
    elif not isinstance(s["value"], str):
        errors.append("%s: value must be text" % where)
    if "type" in s and not nonempty(s["type"]):
        errors.append("%s: type must be a non-empty string" % where)
    return name


def _validate_object(o, i, package_ids, errors):
    """Return the id of an object, or None when it has no usable id."""
    where = "objects[%d]" % i
    if not isinstance(o, dict):
        errors.append("%s: must be an object with an id and a class" % where)
        return None
    oid = o.get("id")
    if not nonempty(oid):
        errors.append("%s: id is required (a non-empty string)" % where)
        return None
    ow = "object %s" % q(oid)
    check_fields(o, OBJECT_FIELDS, ow, errors)
    if not nonempty(o.get("class")):
        errors.append("%s: class is required (the name of the instance's classifier)" % ow)
    if "name" in o and not nonempty(o["name"]):
        errors.append("%s: name must be a non-empty string (leave it out for an anonymous instance)" % ow)
    pkg = o.get("package")
    if pkg is not None and pkg not in package_ids:
        known = ", ".join(sorted(package_ids)) if package_ids else "none defined"
        errors.append("%s: unknown package %s (known packages: %s)" % (ow, q(pkg), known))
    if "stereotypes" in o:
        string_list(o["stereotypes"], "%s: stereotypes" % ow, errors)
    literal = "literal" in o
    if literal:
        if not nonempty(o["literal"]):
            errors.append("%s: literal must be a non-empty string" % ow)
        if "name" in o:
            errors.append("%s: an enumeration literal takes its title from the literal; drop the name" % ow)
    slots = o.get("slots", [])
    if not isinstance(slots, list):
        errors.append("%s: slots must be a list" % ow)
    else:
        if literal and slots:
            errors.append("%s: an enumeration literal has no slots" % ow)
        seen = set()
        for j, s in enumerate(slots):
            name = _validate_slot(s, oid, j, errors)
            if name is not None:
                if name in seen:
                    errors.append("%s: duplicate slot %s" % (ow, q(name)))
                seen.add(name)
    return oid


def _validate_objects(model, package_ids, errors):
    ids = set()
    objects = model.get("objects")
    if not isinstance(objects, list) or not objects:
        errors.append("objects: at least one object is required")
        return ids
    for i, o in enumerate(objects):
        oid = _validate_object(o, i, package_ids, errors)
        if oid is None:
            continue
        if oid in ids:
            errors.append("objects[%d]: duplicate object id %s" % (i, q(oid)))
        ids.add(oid)
    return ids


def _validate_end(link, end, label, errors):
    value = link[end]
    if not isinstance(value, dict):
        errors.append("%s: %s must be an object (role, navigable)" % (label, end))
        return
    if "multiplicity" in value:
        errors.append("%s: %s carries a multiplicity, but a link joins exactly two instances; "
                      "multiplicities belong to the class diagram" % (label, end))
    check_fields({k: v for k, v in value.items() if k != "multiplicity"}, END_FIELDS, "%s, %s" % (label, end), errors)
    if "role" in value and not nonempty(value["role"]):
        errors.append("%s: %s role must be a non-empty string" % (label, end))
    if "navigable" in value and not isinstance(value["navigable"], bool):
        errors.append("%s: %s navigable must be true or false" % (label, end))


def _validate_links(model, object_ids, errors):
    links = model.get("links", [])
    if not isinstance(links, list):
        errors.append("links: must be a list")
        return
    for i, l in enumerate(links):
        if not isinstance(l, dict):
            errors.append("links[%d]: must be an object" % i)
            continue
        label = "links[%d] (%s -> %s)" % (i, l.get("from"), l.get("to"))
        check_fields(l, LINK_FIELDS, label, errors)
        for end in ("from", "to"):
            v = l.get(end)
            if not nonempty(v):
                errors.append("%s: %s is required (an object id)" % (label, q(end)))
            elif v not in object_ids:
                errors.append("%s: unknown object %s in %s" % (label, q(v), q(end)))
        if "name" in l and not nonempty(l["name"]):
            errors.append("%s: name must be a non-empty string" % label)
        for end in ("fromEnd", "toEnd"):
            if end in l:
                _validate_end(l, end, label, errors)


def validate(model):
    """Return the list of problems found in a UML object diagram model; an empty list means valid."""

    def body(errors):
        package_ids = _validate_packages(model, errors)
        object_ids = _validate_objects(model, package_ids, errors)
        _validate_links(model, object_ids, errors)

    return mc.validate_document(model, MODEL_FIELDS, body)


if __name__ == "__main__":
    sys.exit(mc.main(sys.argv, "uml_object_diagram_model.py", validate))
