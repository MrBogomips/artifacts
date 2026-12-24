#!/usr/bin/env python3
"""Validator of a schedule model (<name>.schedule.json), python3 standard library only.

    schedule_model.py <file>.schedule.json   -> prints the errors; exit 1 when there are any

validate(model) lists the errors (no page), findings(model) the points to decide on as data, and
warnings(model) the same as sentences. The dates are computed by schedule_cpm.py; the model format
is in ../references/model.md.
"""
import os
import sys

HERE = os.path.dirname(os.path.realpath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "..", "..", "shared", "scripts"))
sys.path.insert(0, HERE)
import model_checks as mc  # noqa: E402
import schedule_cpm as cpm  # noqa: E402

LANGS = ("it", "en")
TYPES = ("FS", "SS", "FF")
MAX_ACTIVITIES, MAX_DAYS = 500, 10000


def _date(obj, field, loc, errors, required=False):
    """The ISO text of a date field, or None; a date outside 1990..2199 is refused."""
    value = mc.field_date(obj, field, loc, errors, required)
    if value is None:
        return None
    if not cpm.ORIGIN <= value < cpm.HORIZON:
        errors.append("%s: \"%s\" must be a date from 1990 to 2199, got %s" % (loc, field, value))
        return None
    return value.isoformat()


def _int(obj, field, low, high, loc, errors, required=False):
    value = obj.get(field)
    if value is None:
        if required:
            errors.append("%s: \"%s\" is required" % (loc, field))
        return None
    if isinstance(value, bool) or not isinstance(value, int) or not low <= value <= high:
        errors.append("%s: \"%s\" must be a whole number from %d to %d, got %r" % (loc, field, low, high, value))
        return None
    return value


def _meta(model, errors):
    meta = model.get("meta")
    if not isinstance(meta, dict):
        errors.append("\"meta\" is required and must be an object with at least \"title\"")
        return
    mc.field_text(meta, "title", "meta", errors, required=True)
    mc.field_enum(meta, "lang", LANGS, "meta", errors)
    mc.field_texts(meta, ("project",), "meta", errors)
    if "notes" in meta:
        mc.string_list(meta["notes"], "meta.notes", errors)
    _date(meta, "statusDate", "meta", errors)
    _date(meta, "start", "meta", errors)


def _calendar(model, errors):
    calendar = model.get("calendar")
    if calendar is None:
        return
    if not isinstance(calendar, dict):
        errors.append("\"calendar\" must be an object")
        return
    week = calendar.get("workdays")
    if week is not None and not (isinstance(week, list) and week and len(set(map(repr, week))) == len(week)
                                 and all(type(d) is int and 1 <= d <= 7 for d in week)):
        errors.append("calendar: \"workdays\" must list days of the week from 1 (Monday) to 7 (Sunday), each once")
    off = calendar.get("daysOff", [])
    if not isinstance(off, list):
        errors.append("calendar: \"daysOff\" must be a list")
        return
    for i, entry in enumerate(off):
        loc = "calendar.daysOff[%d]" % i
        if isinstance(entry, str):
            _date({"date": entry}, "date", loc, errors)
        elif isinstance(entry, dict):
            first, last = _date(entry, "from", loc, errors, True), _date(entry, "to", loc, errors, True)
            mc.field_texts(entry, ("name",), loc, errors)
            if first and last and not 0 <= cpm.day_of(last) - cpm.day_of(first) <= 3660:
                errors.append("%s: \"to\" must not be before \"from\", nor more than ten years after it" % loc)
        else:
            errors.append("%s: must be a date or {from, to, name}" % loc)


def _links(activity, loc, known, errors):
    links = activity.get("predecessors")
    if links is None:
        return
    if not isinstance(links, list):
        errors.append("%s: \"predecessors\" must be a list" % loc)
        return
    seen = set()
    for link in links:
        if not isinstance(link, dict) or not isinstance(link.get("id"), str):
            errors.append("%s: a predecessor must be {id, type?, lag?}" % loc)
            continue
        pred = link["id"]
        if pred == activity.get("id"):
            errors.append("%s: the activity depends on itself" % loc)
        elif pred not in known:
            errors.append("%s: predecessor \"%s\" does not exist" % (loc, pred))
        if pred in seen:
            errors.append("%s: predecessor \"%s\" is named twice" % (loc, pred))
        seen.add(pred)
        mc.field_enum(link, "type", TYPES, loc, errors)
        _int(link, "lag", -MAX_DAYS, MAX_DAYS, loc, errors)


def _dates(activity, loc, errors):
    """The dates the progress asks for, in order."""
    start, finish = _date(activity, "start", loc, errors), _date(activity, "finish", loc, errors)
    _date(activity, "deadline", loc, errors)
    duration = _int(activity, "duration", 0, MAX_DAYS, loc, errors, required=True)
    progress = _int(activity, "progress", 0, 100, loc, errors) or 0
    if duration == 0 and progress not in (0, 100):
        errors.append("%s: a milestone's \"progress\" is 0 or 100" % loc)
    if progress == 100 and not (activity.get("start") and activity.get("finish")):
        errors.append("%s: progress 100 needs the actual \"start\" and \"finish\"" % loc)
    elif progress and not activity.get("start"):
        errors.append("%s: progress above 0 needs the actual \"start\"" % loc)
    if progress == 100 and start and finish:
        if finish < start:
            errors.append("%s: \"finish\" is before \"start\"" % loc)
        elif duration == 0 and finish != start:
            errors.append("%s: a milestone's \"start\" and \"finish\" are the same day" % loc)


def _baselines(model, errors):
    baselines = mc.collection(model, "baselines", errors)
    mc.element_ids("baselines", baselines, errors)
    for i, b in enumerate(baselines):
        loc = mc.locate("baselines", b, i)
        mc.field_text(b, "name", loc, errors, required=True)
        _date(b, "approved", loc, errors, required=True)
        dates = b.get("dates")
        if not isinstance(dates, dict):
            errors.append("%s: \"dates\" must be {activity id: {start, finish}}" % loc)
            continue
        for ident, entry in dates.items():
            where = "%s.dates.%s" % (loc, ident)
            if not isinstance(entry, dict):
                errors.append("%s: must be {start, finish}" % where)
                continue
            start, finish = _date(entry, "start", where, errors, True), _date(entry, "finish", where, errors, True)
            if start and finish and finish < start:
                errors.append("%s: \"finish\" is before \"start\"" % where)


def validate(model):
    """Every error of the model, as readable messages; empty when the page can be drawn."""
    if not isinstance(model, dict):
        return ["the model must be a JSON object"]
    errors = []
    _meta(model, errors)
    _calendar(model, errors)
    mc.element_ids("phases", mc.collection(model, "phases", errors), errors)
    phases = [p for p in mc.collection(model, "phases", []) if isinstance(p.get("id"), str)]
    for i, p in enumerate(phases):
        mc.field_text(p, "name", mc.locate("phases", p, i), errors, required=True)
    activities = mc.collection(model, "activities", errors, required=True)
    if len(activities) > MAX_ACTIVITIES:
        errors.append("activities: at most %d, got %d; split the plan" % (MAX_ACTIVITIES, len(activities)))
        return errors
    known = mc.element_ids("activities", activities, errors)
    for i, a in enumerate(activities):
        loc = mc.locate("activities", a, i)
        mc.field_text(a, "name", loc, errors, required=True)
        mc.field_ref(a, "phase", {p["id"] for p in phases}, "phase", loc, errors)
        mc.field_texts(a, ("desc",), loc, errors)
        _links(a, loc, known, errors)
        _dates(a, loc, errors)
    _baselines(model, errors)
    if "description" in model and not isinstance(model["description"], str):
        errors.append("description: must be text")
    mc.scan_markup(model, "model", errors)
    mc.scan_values(model, "model", errors)
    if errors:
        return errors
    cycle = cpm.topological(activities)[1]
    if cycle:
        found = mc.find_cycle((link["id"], a["id"]) for a in activities if a["id"] in cycle
                              for link in a.get("predecessors") or [] if link["id"] in cycle)
        errors.append("activities: the dependencies form a cycle: %s" % " -> ".join(found or cycle))
    elif cpm.project_start(model) is None:
        errors.append("meta: \"start\" is required when no activity has a start and there is no statusDate")
    elif len(cpm.Calendar(model.get("calendar")).off) > 20000:
        errors.append("calendar: too many days off")
    return errors


def findings(model):
    """The points to decide on, in a fixed order: {kind, id, days?}."""
    run = cpm.schedule(model)
    rows, cal = run["rows"], run["calendar"]
    acts = model["activities"]
    status = (model.get("meta") or {}).get("statusDate")
    baseline = (model.get("baselines") or [None])[-1]
    planned = (baseline or {}).get("dates") or {}
    late = cpm.variance(run, baseline)
    has_successor = {link["id"] for a in acts for link in a.get("predecessors") or []}
    roots = [a["id"] for a in acts if not a.get("predecessors")]
    ends = [a for a in acts if not a["duration"] and a["id"] not in has_successor]
    last = max(reversed(ends), key=lambda a: rows[a["id"]]["ef"])["id"] if ends else None
    open_work = [a for a in acts if a.get("progress") != 100]
    out = [{"kind": "deadline", "id": a["id"], "days": rows[a["id"]]["missed"]}
           for a in open_work if rows[a["id"]]["missed"]]
    out += [{"kind": "float", "id": a["id"], "days": -rows[a["id"]]["float"]}
            for a in open_work if rows[a["id"]]["float"] < 0 and not rows[a["id"]]["missed"]]
    out += [{"kind": "baseline", "id": a["id"], "days": late[a["id"]]}
            for a in open_work if not a["duration"] and late.get(a["id"], 0) > 0]
    out += [{"kind": "open-start", "id": a["id"]} for a in open_work
            if not a.get("predecessors") and not a.get("start") and a["id"] != roots[0]]
    out += [{"kind": "open-end", "id": a["id"]} for a in open_work
            if a["id"] not in has_successor and a["id"] != last]
    if status:
        out += [{"kind": "overdue", "id": a["id"]} for a in open_work
                if a["id"] in planned and planned[a["id"]]["finish"] <= status]
    return out


SENTENCES = {
    "deadline": "%(name)s misses its deadline by %(days)d working day(s)",
    "float": "%(name)s has a negative float of %(days)d working day(s): a later deadline cannot be met",
    "baseline": "milestone %(name)s is %(days)d working day(s) later than the baseline",
    "open-start": "%(name)s has no predecessor and no start date (open start)",
    "open-end": "%(name)s has no successor (open end)",
    "overdue": "%(name)s should be finished by the status date, by the baseline, and is not",
}


def warnings(model):
    """The findings of a valid model as sentences."""
    names = {a["id"]: "%s %s" % (a["id"], a["name"]) for a in model["activities"]}
    return [SENTENCES[f["kind"]] % dict(f, name=names[f["id"]]) for f in findings(model)]


if __name__ == "__main__":
    sys.exit(mc.main(sys.argv, "schedule_model.py", validate))
