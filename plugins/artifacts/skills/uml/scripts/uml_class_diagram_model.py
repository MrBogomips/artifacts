#!/usr/bin/env python3
"""Validation of a UML class diagram model (python3, standard library only).

    validate(model) -> list[str]                   every problem found, empty when the model is valid
    python3 uml_class_diagram_model.py <model.json>   print the problems, exit 1 when there are any

The model format is described in ../references/class-diagram.md.
"""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.realpath(__file__)), "..", "..", "..", "shared", "scripts"))

import model_checks as mc  # noqa: E402
from model_checks import MULTIPLICITY_FORMS, bad_multiplicity, bool_fields, check_fields, nonempty, q, string_list  # noqa: E402

KINDS = ("class", "interface", "enumeration")
RELATIONSHIP_KINDS = ("generalization", "realization", "composition", "aggregation", "association", "dependency")
END_KINDS = ("composition", "aggregation", "association")   # the kinds whose ends carry role and multiplicity
BINDING_KINDS = ("generalization", "realization")           # the kinds that can bind a generic target
VISIBILITIES = ("public", "protected", "private", "package")
MAX_PACKAGES = 16

MODEL_FIELDS = ("title", "description", "packages", "classifiers", "relationships")
PACKAGE_FIELDS = ("id", "label")
CLASSIFIER_FIELDS = ("name", "kind", "abstract", "package", "stereotypes", "typeParams",
                     "attributes", "operations", "literals")
ATTRIBUTE_FIELDS = ("name", "type", "visibility", "static", "readOnly", "multiplicity", "default")
OPERATION_FIELDS = ("name", "visibility", "returns", "params", "static", "abstract", "constructor")
PARAM_FIELDS = ("name", "type")
RELATIONSHIP_FIELDS = ("kind", "from", "to", "fromEnd", "toEnd", "bindings", "label")
END_FIELDS = ("role", "multiplicity", "navigable")


def _validate_packages(model, errors):
    return mc.check_groups(model, "packages", PACKAGE_FIELDS,
                           "packages: %%d packages, at most %d are allowed (the five group colors cycle, and every "
                           "zone is labelled); merge packages or split the diagram" % MAX_PACKAGES, errors)


def _validate_attribute(a, cname, j, errors):
    where = "classifier %s, attributes[%d]" % (q(cname), j)
    if not isinstance(a, dict):
        errors.append("%s: must be an object with a name" % where)
        return None
    check_fields(a, ATTRIBUTE_FIELDS, where, errors)
    name = a.get("name")
    if not nonempty(name):
        errors.append("%s: name is required (a non-empty string)" % where)
        return None
    where = "classifier %s, attribute %s" % (q(cname), q(name))
    for field in ("type", "default"):
        if field in a and not isinstance(a[field], str):
            errors.append("%s: %s must be text" % (where, field))
    if "visibility" in a and a["visibility"] not in VISIBILITIES:
        errors.append("%s: visibility %s is not allowed; use one of: %s"
                      % (where, q(a["visibility"]), ", ".join(VISIBILITIES)))
    if "multiplicity" in a and bad_multiplicity(a["multiplicity"]):
        errors.append("%s: multiplicity %s is not allowed; use %s"
                      % (where, q(a["multiplicity"]), MULTIPLICITY_FORMS))
    bool_fields(a, ("static", "readOnly"), where, errors)
    return name


def _validate_operation(o, cname, ckind, cabstract, j, errors):
    where = "classifier %s, operations[%d]" % (q(cname), j)
    if not isinstance(o, dict):
        errors.append("%s: must be an object with a name" % where)
        return
    check_fields(o, OPERATION_FIELDS, where, errors)
    name = o.get("name")
    if not nonempty(name):
        errors.append("%s: name is required (a non-empty string)" % where)
        return
    where = "classifier %s, operation %s" % (q(cname), q(name))
    if "returns" in o and not isinstance(o["returns"], str):
        errors.append("%s: returns must be text" % where)
    if "visibility" in o and o["visibility"] not in VISIBILITIES:
        errors.append("%s: visibility %s is not allowed; use one of: %s"
                      % (where, q(o["visibility"]), ", ".join(VISIBILITIES)))
    bool_fields(o, ("static", "abstract", "constructor"), where, errors)
    if o.get("abstract") is True and ckind == "class" and not cabstract:
        errors.append("%s: the operation is abstract but the class is not; mark the class abstract "
                      "or drop the operation's abstract flag" % where)
    params = o.get("params", [])
    if not isinstance(params, list):
        errors.append("%s: params must be a list" % where)
        return
    for k, p in enumerate(params):
        pwhere = "%s, params[%d]" % (where, k)
        if not isinstance(p, dict):
            errors.append("%s: must be an object with a name" % pwhere)
            continue
        check_fields(p, PARAM_FIELDS, pwhere, errors)
        if not nonempty(p.get("name")):
            errors.append("%s: name is required (a non-empty string)" % pwhere)
        if "type" in p and not isinstance(p["type"], str):
            errors.append("%s: type must be text" % pwhere)


def _validate_classifier(c, i, package_ids, errors):
    """Return (name, kind, typeParams) of a classifier, or None when it has no usable name."""
    where = "classifiers[%d]" % i
    if not isinstance(c, dict):
        errors.append("%s: must be an object with a name and a kind" % where)
        return None
    name = c.get("name")
    if not nonempty(name):
        errors.append("%s: name is required (a non-empty string)" % where)
        return None
    cw = "classifier %s" % q(name)
    check_fields(c, CLASSIFIER_FIELDS, cw, errors)
    kind = c.get("kind")
    if kind not in KINDS:
        errors.append("%s: kind %s is not allowed; use one of: %s"
                      % (cw, q(kind) if kind is not None else "missing", ", ".join(KINDS)))
    bool_fields(c, ("abstract",), cw, errors)
    if c.get("abstract") is True and kind in ("interface", "enumeration"):
        errors.append("%s: only a class can be abstract, not an %s" % (cw, kind))
    pkg = c.get("package")
    if pkg is not None and pkg not in package_ids:
        known = ", ".join(sorted(package_ids)) if package_ids else "none defined"
        errors.append("%s: unknown package %s (known packages: %s)" % (cw, q(pkg), known))
    if "stereotypes" in c:
        string_list(c["stereotypes"], "%s: stereotypes" % cw, errors)
    tparams = []
    if "typeParams" in c and string_list(c["typeParams"], "%s: typeParams" % cw, errors):
        tparams = list(c["typeParams"])
        if len(set(tparams)) != len(tparams):
            errors.append("%s: duplicate type parameter" % cw)
    attrs = c.get("attributes", [])
    seen = set()
    if not isinstance(attrs, list):
        errors.append("%s: attributes must be a list" % cw)
    else:
        for j, a in enumerate(attrs):
            aname = _validate_attribute(a, name, j, errors)
            if aname is not None:
                if aname in seen:
                    errors.append("%s: duplicate attribute %s" % (cw, q(aname)))
                seen.add(aname)
    ops = c.get("operations", [])
    if not isinstance(ops, list):
        errors.append("%s: operations must be a list" % cw)
    else:
        if kind == "enumeration" and ops:
            errors.append("%s: an enumeration has no operations" % cw)
        for j, o in enumerate(ops):
            _validate_operation(o, name, kind, c.get("abstract") is True, j, errors)
    lits = c.get("literals", [])
    if "literals" in c:
        if kind != "enumeration":
            errors.append("%s: only an enumeration has literals" % cw)
        else:
            string_list(lits, "%s: literals" % cw, errors)
    if kind == "enumeration" and not (isinstance(lits, list) and lits):
        errors.append("%s: an enumeration needs at least one literal" % cw)
    return name, kind, tparams


def _validate_classifiers(model, package_ids, errors):
    """Return {name: (kind, typeParams)}."""
    result = {}
    classifiers = model.get("classifiers")
    if not isinstance(classifiers, list) or not classifiers:
        errors.append("classifiers: at least one classifier is required")
        return result
    for i, c in enumerate(classifiers):
        got = _validate_classifier(c, i, package_ids, errors)
        if got is None:
            continue
        name, kind, tparams = got
        if name in result:
            errors.append("classifiers[%d]: duplicate classifier name %s" % (i, q(name)))
        else:
            result[name] = (kind, tparams)
    return result


def _validate_end(r, end, label, errors):
    value = r[end]
    if r.get("kind") not in END_KINDS:
        errors.append("%s: %s is allowed only on %s" % (label, end, ", ".join(END_KINDS)))
        return
    if not isinstance(value, dict):
        errors.append("%s: %s must be an object (role, multiplicity, navigable)" % (label, end))
        return
    check_fields(value, END_FIELDS, "%s, %s" % (label, end), errors)
    if "role" in value and not nonempty(value["role"]):
        errors.append("%s: %s role must be a non-empty string" % (label, end))
    if "navigable" in value and not isinstance(value["navigable"], bool):
        errors.append("%s: %s navigable must be true or false" % (label, end))
    m = value.get("multiplicity")
    if m is None:
        errors.append("%s: %s needs a multiplicity; use %s" % (label, end, MULTIPLICITY_FORMS))
    elif bad_multiplicity(m):
        errors.append("%s: %s multiplicity %s is not allowed; use %s" % (label, end, q(m), MULTIPLICITY_FORMS))


def _validate_bindings(r, label, target_params, target, errors):
    b = r["bindings"]
    if r.get("kind") not in BINDING_KINDS:
        errors.append("%s: bindings are allowed only on %s" % (label, ", ".join(BINDING_KINDS)))
        return
    if not isinstance(b, dict):
        errors.append("%s: bindings must map a type parameter of the target to a type" % label)
        return
    for k, v in b.items():
        if k not in target_params:
            have = ", ".join(target_params) if target_params else "none"
            errors.append("%s: bindings name %s, which is not a type parameter of %s (it has: %s)"
                          % (label, q(k), q(target), have))
        if not nonempty(v):
            errors.append("%s: the binding of %s must be a non-empty type" % (label, q(k)))


def _validate_relationships(model, classifiers, errors):
    rels = model.get("relationships", [])
    if not isinstance(rels, list):
        errors.append("relationships: must be a list")
        return
    gen_edges = []
    for i, r in enumerate(rels):
        if not isinstance(r, dict):
            errors.append("relationships[%d]: must be an object" % i)
            continue
        label = "relationships[%d] (%s -> %s)" % (i, r.get("from"), r.get("to"))
        check_fields(r, RELATIONSHIP_FIELDS, label, errors)
        kind = r.get("kind")
        if kind not in RELATIONSHIP_KINDS:
            errors.append("%s: kind %s is not allowed; use one of: %s"
                          % (label, q(kind) if kind is not None else "missing", ", ".join(RELATIONSHIP_KINDS)))
        known = True
        for end in ("from", "to"):
            v = r.get(end)
            if not nonempty(v):
                errors.append("%s: %s is required (a classifier name)" % (label, q(end)))
                known = False
            elif v not in classifiers:
                errors.append("%s: unknown classifier %s in %s" % (label, q(v), q(end)))
                known = False
        if "label" in r and not isinstance(r["label"], str):
            errors.append("%s: label must be text" % label)
        for end in ("fromEnd", "toEnd"):
            if end in r:
                _validate_end(r, end, label, errors)
            elif kind in END_KINDS:
                errors.append("%s: %s is required for a %s (it carries the multiplicity)" % (label, end, kind))
        if not known:
            continue
        src, dst = r["from"], r["to"]
        if kind == "realization" and classifiers[dst][0] != "interface":
            errors.append("%s: a realization must point to an interface, and %s is a %s"
                          % (label, q(dst), classifiers[dst][0]))
        if kind == "generalization":
            gen_edges.append((src, dst))
        if "bindings" in r:
            _validate_bindings(r, label, classifiers[dst][1], dst, errors)
    cycle = mc.find_cycle(gen_edges)
    if cycle:
        errors.append("relationships: generalization cycle %s" % " -> ".join(cycle))


def validate(model):
    """Return the list of problems found in a UML class diagram model; an empty list means valid."""

    def body(errors):
        package_ids = _validate_packages(model, errors)
        classifiers = _validate_classifiers(model, package_ids, errors)
        _validate_relationships(model, classifiers, errors)

    return mc.validate_document(model, MODEL_FIELDS, body)


if __name__ == "__main__":
    sys.exit(mc.main(sys.argv, "uml_class_diagram_model.py", validate))
