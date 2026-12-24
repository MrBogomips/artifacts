#!/usr/bin/env python3
"""roadmap_model.py - the validator of a roadmap model (<name>.roadmap.json).

validate(model) lists the errors (no page), findings(model) the points to decide on as data, and
warnings(model) those same points as sentences. Python 3 standard library only.
"""
import datetime
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(HERE))), "shared", "scripts"))

import model_checks as mc  # noqa: E402

STATUSES = ("planned", "active", "done", "risk", "late")
SNAPS = ("day", "week", "month")


def _date(obj, field, loc, errors, required=False):
    """The date of a field, or None; a date outside 1990..2199 is refused."""
    value = mc.field_date(obj, field, loc, errors, required)
    if value and not datetime.date(1990, 1, 1) <= value <= datetime.date(2199, 12, 31):
        errors.append("%s: \"%s\" must be a date from 1990 to 2199, got %s" % (loc, field, value))
    return value


def _meta(model, errors):
    meta = model.get("meta")
    if not isinstance(meta, dict):
        errors.append("\"meta\" is required and must be an object")
        return
    mc.field_text(meta, "title", "meta", errors, required=True)
    mc.field_texts(meta, ("project",), "meta", errors)
    mc.field_enum(meta, "lang", ("it", "en"), "meta", errors)
    mc.field_enum(meta, "snap", SNAPS, "meta", errors)
    if "notes" in meta:
        mc.string_list(meta["notes"], "meta.notes", errors)
    _date(meta, "today", "meta", errors)
    start, end = _date(meta, "start", "meta", errors), _date(meta, "end", "meta", errors)
    if start and end and end < start:
        errors.append("meta: \"end\" is before \"start\"")


def _items(model, lanes, errors):
    if not isinstance(model.get("items"), list):  # empty is a plan with nothing on it yet
        errors.append("\"items\" is required and must be a list")
        return
    items = mc.collection(model, "items", errors)
    mc.element_ids("items", items, errors)
    for i, item in enumerate(items):
        loc = mc.locate("items", item, i)
        mc.field_text(item, "name", loc, errors, required=True)
        mc.field_ref(item, "lane", lanes, "lane", loc, errors, required=True)
        mc.field_enum(item, "status", STATUSES, loc, errors)
        mc.field_texts(item, ("owner", "desc"), loc, errors)
        start = _date(item, "start", loc, errors, required=True)
        end = _date(item, "end", loc, errors, required=True)
        if start and end and end < start:
            errors.append("%s: \"end\" is before \"start\"" % loc)


def _milestones(model, lanes, errors):
    milestones = mc.collection(model, "milestones", errors)
    mc.element_ids("milestones", milestones, errors)
    for i, milestone in enumerate(milestones):
        loc = mc.locate("milestones", milestone, i)
        mc.field_text(milestone, "name", loc, errors, required=True)
        mc.field_ref(milestone, "lane", lanes, "lane", loc, errors)
        _date(milestone, "date", loc, errors, required=True)


def validate(model):
    if not isinstance(model, dict):
        return ["model: must be a JSON object"]
    errors = []
    _meta(model, errors)
    lanes = mc.collection(model, "lanes", errors, required=True)
    known = mc.element_ids("lanes", lanes, errors)
    for i, lane in enumerate(lanes):
        mc.field_text(lane, "name", mc.locate("lanes", lane, i), errors, required=True)
    _items(model, known, errors)
    _milestones(model, known, errors)
    mc.scan_markup(model, "model", errors)
    mc.scan_values(model, "model", errors)
    return errors


def findings(model):
    """The points to decide on, in the model's order, one per initiative: {kind, id}."""
    today = (model.get("meta") or {}).get("today")
    if not today:
        return []
    ended, unstarted = [], []
    for item in model["items"]:
        status = item.get("status") or "planned"
        if status != "done" and item["end"] < today:
            ended.append({"kind": "ended", "id": item["id"]})
        elif status == "planned" and item["start"] < today:
            unstarted.append({"kind": "unstarted", "id": item["id"]})
    return ended + unstarted


SENTENCES = {
    "ended": "%s ended before today and is not done",
    "unstarted": "%s should have started before today and is still planned",
}


def warnings(model):
    """The findings of a valid model as sentences."""
    names = {i["id"]: "%s (%s)" % (i["name"], i["id"]) for i in model["items"]}
    return [SENTENCES[f["kind"]] % names[f["id"]] for f in findings(model)]


if __name__ == "__main__":
    sys.exit(mc.main(sys.argv, "roadmap_model.py", validate))
