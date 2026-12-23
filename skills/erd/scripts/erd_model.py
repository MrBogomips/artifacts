#!/usr/bin/env python3
"""Validation of an ERD model (python3, standard library only).

    validate(model) -> list[str]     every problem found, empty when the model is valid
    python3 erd_model.py <model.json>   print the problems, exit 1 when there are any

The model format is described in ../references/model.md.
"""
import os
import re
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.realpath(__file__)), "..", "..", "..", "shared", "scripts"))

import model_checks as mc  # noqa: E402
from model_checks import check_fields, nonempty, q  # noqa: E402

CARDINALITIES = ("1", "0..1", "1..*", "0..*")
KINDS = ("owned", "referenced")
DEFAULT_KIND = "referenced"
MAX_GROUPS = 16

MODEL_FIELDS = ("title", "description", "groups", "entities", "relationships")
GROUP_FIELDS = ("id", "label")
ENTITY_FIELDS = ("name", "group", "columns")
COLUMN_FIELDS = ("name", "type", "pk", "fk", "uk", "nullable")
FLAGS = ("pk", "fk", "uk", "nullable")  # optional booleans of a column
RELATIONSHIP_FIELDS = ("from", "to", "fromCard", "toCard", "kind", "columns", "label")

MARKUP = re.compile(r"<\s*[/!]?[A-Za-z]")


def _validate_groups(model, errors):
    """Return the set of valid group ids."""
    return mc.check_groups(model, "groups", GROUP_FIELDS,
                           "groups: %%d groups, at most %d are allowed (the five group colors cycle, and every zone is "
                           "labelled); merge groups or split the diagram" % MAX_GROUPS, errors)


def _validate_columns(entity, ename, errors):
    cols = entity.get("columns")
    names = set()
    if not isinstance(cols, list) or not cols:
        errors.append("entity %s: needs at least one column" % q(ename))
        return names
    for j, c in enumerate(cols):
        where = "entity %s, columns[%d]" % (q(ename), j)
        if not isinstance(c, dict):
            errors.append("%s: must be an object with name and type" % where)
            continue
        check_fields(c, COLUMN_FIELDS, where, errors)
        cname = c.get("name")
        if not nonempty(cname):
            errors.append("%s: name is required (a non-empty string)" % where)
            continue
        if cname in names:
            errors.append("entity %s: duplicate column %s" % (q(ename), q(cname)))
        names.add(cname)
        if not nonempty(c.get("type")):
            errors.append("entity %s, column %s: type is required (a non-empty string)"
                          % (q(ename), q(cname)))
        for flag in FLAGS:
            if flag in c and not isinstance(c[flag], bool):
                errors.append("entity %s, column %s: %s must be true or false"
                              % (q(ename), q(cname), flag))
    return names


def _validate_entities(model, group_ids, errors):
    """Return {entity name: set of column names}."""
    result = {}
    entities = model.get("entities")
    if not isinstance(entities, list) or not entities:
        errors.append("entities: at least one entity is required")
        return result
    for i, e in enumerate(entities):
        where = "entities[%d]" % i
        if not isinstance(e, dict):
            errors.append("%s: must be an object with name and columns" % where)
            continue
        check_fields(e, ENTITY_FIELDS, where, errors)
        name = e.get("name")
        if not nonempty(name):
            errors.append("%s: name is required (a non-empty string)" % where)
            continue
        if name in result:
            errors.append("%s: duplicate entity name %s" % (where, q(name)))
        group = e.get("group")
        if group is not None and group not in group_ids:
            known = ", ".join(sorted(group_ids)) if group_ids else "none defined"
            errors.append("entity %s: unknown group %s (known groups: %s)" % (q(name), q(group), known))
        cols = _validate_columns(e, name, errors)
        result.setdefault(name, cols)
    return result


def _validate_relationships(model, entities, errors):
    rels = model.get("relationships", [])
    if not isinstance(rels, list):
        errors.append("relationships: must be a list")
        return
    for i, r in enumerate(rels):
        if not isinstance(r, dict):
            errors.append("relationships[%d]: must be an object" % i)
            continue
        label = "relationships[%d] (%s -> %s)" % (i, r.get("from"), r.get("to"))
        check_fields(r, RELATIONSHIP_FIELDS, label, errors)
        for end in ("from", "to"):
            v = r.get(end)
            if not nonempty(v):
                errors.append("%s: %s is required (an entity name)" % (label, q(end)))
            elif v not in entities:
                errors.append("%s: unknown entity %s in %s" % (label, q(v), q(end)))
        for card in ("fromCard", "toCard"):
            v = r.get(card)
            if v not in CARDINALITIES:
                errors.append("%s: %s %s is not allowed; use one of: %s"
                              % (label, card, q(v) if v is not None else "missing", ", ".join(CARDINALITIES)))
        if "kind" in r and r["kind"] not in KINDS:
            errors.append("%s: kind %s is not allowed; use one of: %s (default %s)"
                          % (label, q(r["kind"]), ", ".join(KINDS), DEFAULT_KIND))
        if "label" in r and not isinstance(r["label"], str):
            errors.append("%s: label must be text" % label)
        cols = r.get("columns")
        if cols is not None:
            if not (isinstance(cols, list) and len(cols) == 2 and all(isinstance(c, str) for c in cols)):
                errors.append("%s: columns must be [column of from, column of to]" % label)
            else:
                for end, cname in zip(("from", "to"), cols):
                    ent = r.get(end)
                    if ent in entities and cname not in entities[ent]:
                        errors.append("%s: unknown column %s in entity %s"
                                      % (label, q(cname), q(ent)))


def validate(model):
    """Return the list of problems found in an ERD model; an empty list means valid."""

    def body(errors):
        group_ids = _validate_groups(model, errors)
        entities = _validate_entities(model, group_ids, errors)
        _validate_relationships(model, entities, errors)

    return mc.validate_document(model, MODEL_FIELDS, body, pattern=MARKUP)


if __name__ == "__main__":
    sys.exit(mc.main(sys.argv, "erd_model.py", validate))
