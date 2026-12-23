#!/usr/bin/env python3
"""Validation of a UML use case diagram model (python3, standard library only).

    validate(model) -> list[str]                        every problem found, empty when the model is valid
    python3 uml_use_case_diagram_model.py <model.json>  print the problems, exit 1 when there are any

The model format is described in ../references/use-case-diagram.md.
"""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.realpath(__file__)), "..", "..", "..", "shared", "scripts"))

import model_checks as mc  # noqa: E402
from model_checks import MULTIPLICITY_FORMS, bad_multiplicity, check_fields, nonempty, q, string_list  # noqa: E402

NOTATIONS = ("figure", "box")
RELATIONSHIP_KINDS = ("association", "include", "extend", "generalization")
MAX_SUBJECTS = 16

MODEL_FIELDS = ("title", "description", "actors", "useCases", "subjects", "relationships")
ACTOR_FIELDS = ("id", "name", "notation", "abstract", "stereotypes")
USE_CASE_FIELDS = ("id", "name", "subject", "abstract", "stereotypes", "extensionPoints")
SUBJECT_FIELDS = ("id", "name")
RELATIONSHIP_FIELDS = ("kind", "from", "to", "fromMultiplicity", "toMultiplicity", "condition",
                       "extensionPoint", "label")


def _abstract_flag(obj, where, errors):
    if "abstract" in obj and not isinstance(obj["abstract"], bool):
        errors.append("%s: abstract must be true or false" % where)


def _subject_name(subject, where, sid, errors):
    if not nonempty(subject.get("name")):
        errors.append("subject %s: name is required (a non-empty string)" % q(sid))


def _validate_subjects(model, errors):
    return mc.check_groups(model, "subjects", SUBJECT_FIELDS,
                           "subjects: %%d subjects, at most %d are allowed (the five group colors cycle, and every "
                           "zone is labelled); merge subjects or split the diagram" % MAX_SUBJECTS, errors,
                           extra=_subject_name, caption="name")


def _validate_actors(model, errors):
    """Return {id: notation}."""
    result = {}
    actors = model.get("actors")
    if not isinstance(actors, list) or not actors:
        errors.append("actors: at least one actor is required")
        return result
    for i, a in enumerate(actors):
        where = "actors[%d]" % i
        if not isinstance(a, dict):
            errors.append("%s: must be an object with an id and a name" % where)
            continue
        aid = a.get("id")
        if not nonempty(aid):
            errors.append("%s: id is required (a non-empty string)" % where)
            continue
        aw = "actor %s" % q(aid)
        if "subject" in a:
            errors.append("%s: an actor stands outside every subject; drop the subject field" % aw)
        check_fields({k: v for k, v in a.items() if k != "subject"}, ACTOR_FIELDS, aw, errors)
        if aid in result:
            errors.append("%s: duplicate id %s" % (where, q(aid)))
        if not nonempty(a.get("name")):
            errors.append("%s: name is required (a non-empty string)" % aw)
        notation = a.get("notation", "figure")
        if notation not in NOTATIONS:
            errors.append("%s: notation %s is not allowed; use one of: %s" % (aw, q(notation), ", ".join(NOTATIONS)))
        _abstract_flag(a, aw, errors)
        if "stereotypes" in a:
            string_list(a["stereotypes"], "%s: stereotypes" % aw, errors)
        result[aid] = notation
    return result


def _validate_use_cases(model, subject_ids, actor_ids, errors):
    """Return {id: [extension points]}."""
    result = {}
    use_cases = model.get("useCases")
    if not isinstance(use_cases, list) or not use_cases:
        errors.append("useCases: at least one use case is required")
        return result
    for i, u in enumerate(use_cases):
        where = "useCases[%d]" % i
        if not isinstance(u, dict):
            errors.append("%s: must be an object with an id and a name" % where)
            continue
        uid = u.get("id")
        if not nonempty(uid):
            errors.append("%s: id is required (a non-empty string)" % where)
            continue
        uw = "use case %s" % q(uid)
        check_fields(u, USE_CASE_FIELDS, uw, errors)
        if uid in result:
            errors.append("%s: duplicate id %s" % (where, q(uid)))
        elif uid in actor_ids:
            errors.append("%s: duplicate id %s (an actor and a use case share it; ids are one namespace)"
                          % (where, q(uid)))
        if not nonempty(u.get("name")):
            errors.append("%s: name is required (a non-empty string)" % uw)
        subject = u.get("subject")
        if "subject" in u and subject not in subject_ids:
            known = ", ".join(sorted(subject_ids)) if subject_ids else "none defined"
            errors.append("%s: unknown subject %s (known subjects: %s)" % (uw, q(subject), known))
        _abstract_flag(u, uw, errors)
        if "stereotypes" in u:
            string_list(u["stereotypes"], "%s: stereotypes" % uw, errors)
        points = []
        if "extensionPoints" in u and string_list(u["extensionPoints"], "%s: extensionPoints" % uw, errors):
            for p in u["extensionPoints"]:
                if p in points:
                    errors.append("%s: duplicate extension point %s" % (uw, q(p)))
                points.append(p)
        result.setdefault(uid, points)
    return result


def _validate_ends(r, label, errors):
    kind = r.get("kind")
    for field in ("fromMultiplicity", "toMultiplicity"):
        if field not in r:
            continue
        if kind != "association":
            errors.append("%s: %s is allowed only on an association" % (label, field))
        elif bad_multiplicity(r[field]):
            errors.append("%s: %s %s is not allowed; use %s" % (label, field, q(r[field]), MULTIPLICITY_FORMS))
    for field in ("condition", "extensionPoint"):
        if field in r:
            if kind != "extend":
                errors.append("%s: %s is allowed only on an extend" % (label, field))
            elif not nonempty(r[field]):
                errors.append("%s: %s must be a non-empty string" % (label, field))
    if "label" in r and not isinstance(r["label"], str):
        errors.append("%s: label must be text" % label)


def _validate_relationships(model, actors, use_cases, errors):
    rels = model.get("relationships", [])
    if not isinstance(rels, list):
        errors.append("relationships: must be a list")
        return
    includes, generalizations = [], []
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
                errors.append("%s: %s is required (an actor or use case id)" % (label, q(end)))
                known = False
            elif v not in actors and v not in use_cases:
                errors.append("%s: unknown element %s in %s" % (label, q(v), q(end)))
                known = False
        _validate_ends(r, label, errors)
        if not known:
            continue
        src, dst = r["from"], r["to"]
        if src == dst:
            errors.append("%s: an element cannot be joined to itself" % label)
            continue
        src_actor, dst_actor = src in actors, dst in actors
        if kind == "association" and src_actor == dst_actor:
            errors.append("%s: an association joins an actor and a use case" % label)
        elif kind in ("include", "extend") and (src_actor or dst_actor):
            errors.append("%s: an %s joins two use cases" % (label, kind))
        elif kind == "generalization" and src_actor != dst_actor:
            errors.append("%s: a generalization joins two actors or two use cases" % label)
        if kind == "include":
            includes.append((src, dst))
        elif kind == "generalization":
            generalizations.append((src, dst))
        elif kind == "extend" and nonempty(r.get("extensionPoint")) and not src_actor and not dst_actor:
            if r["extensionPoint"] not in use_cases[dst]:
                have = ", ".join(use_cases[dst]) if use_cases[dst] else "none"
                errors.append("%s: unknown extension point %s (the use case %s lists: %s)"
                              % (label, q(r["extensionPoint"]), q(dst), have))
    for word, edges in (("include", includes), ("generalization", generalizations)):
        cycle = mc.find_cycle(edges)
        if cycle:
            errors.append("relationships: %s cycle %s" % (word, " -> ".join(cycle)))


def validate(model):
    """Return the list of problems found in a UML use case diagram model; an empty list means valid."""

    def body(errors):
        subject_ids = _validate_subjects(model, errors)
        actors = _validate_actors(model, errors)
        use_cases = _validate_use_cases(model, subject_ids, actors, errors)
        _validate_relationships(model, actors, use_cases, errors)

    return mc.validate_document(model, MODEL_FIELDS, body)


if __name__ == "__main__":
    sys.exit(mc.main(sys.argv, "uml_use_case_diagram_model.py", validate))
