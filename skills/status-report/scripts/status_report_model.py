#!/usr/bin/env python3
"""Validator of a status-report model (<name>.status.json), python3 standard library only.

    status_report_model.py <file>.status.json   -> prints the errors; exit 1 when there are any

validate(model) -> errors: the page is not written until they are fixed.
warnings(model) -> findings for the person to decide on; the page computes the same ones
(assets/status-report-data.js): a change to one is a change to both.

The model format is in ../references/model.md.
"""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.realpath(__file__)), "..", "..", "..", "shared", "scripts"))
import model_checks as mc  # noqa: E402

LANGS = ("it", "en")
GREEN, AMBER, RED = range(3)
RANK = dict(green=GREEN, amber=AMBER, red=RED)  # the health values of the model, best first
HEALTHS = tuple(RANK)
TRENDS = ("up", "same", "down")
LEVELS = ("low", "medium", "high")
SUMMARY_MAX = 5  # the summary is one screen
BUDGET_FIGURES = ("total", "planned", "spent", "forecast")
SOURCE_LINK = ("http://", "https://")

# list: (required texts, optional texts, required dates, optional dates)
LISTS = {
    "outcomes": (("text",), ("evidence",), (), ()),
    "milestones": (("name",), (), ("plan", "forecast"), ("deadline",)),
    "risks": (("title",), ("change", "response"), (), ()),
    "scopeChanges": (("text", "state"), (), (), ()),
    "decisionsTaken": (("text",), (), (), ("date",)),
    "next": (("text",), (), (), ()),
    "decisionsNeeded": (("text", "owner"), ("impact",), ("by",), ()),
    "dimensions": (("name",), (), (), ()),
}


def _meta(meta, errors):
    if not isinstance(meta, dict):
        errors.append("\"meta\" is required and must be an object with \"title\" and \"period\"")
        return
    mc.field_text(meta, "title", "meta", errors, required=True)
    mc.field_enum(meta, "lang", LANGS, "meta", errors)
    mc.field_texts(meta, ("project",), "meta", errors)
    mc.field_date(meta, "previous", "meta", errors)
    notes = meta.get("notes")
    if notes is not None and not (isinstance(notes, list) and all(isinstance(n, str) for n in notes)):
        errors.append("meta: \"notes\" must be a list of strings")
    period = meta.get("period")
    if not isinstance(period, dict):
        errors.append("meta: \"period\" is required and must be {\"from\": date, \"to\": date}")
        return
    start = mc.field_date(period, "from", "meta.period", errors, required=True)
    end = mc.field_date(period, "to", "meta.period", errors, required=True)
    if start and end and end < start:
        errors.append("meta.period: the period ends before it starts")


def _health(item, loc, errors):
    """A health always has its reason."""
    if item.get("health") is None:
        errors.append("%s: \"health\" is required (%s)" % (loc, ", ".join(HEALTHS)))
    else:
        mc.field_enum(item, "health", HEALTHS, loc, errors)
    mc.field_text(item, "reason", loc, errors, required=True)
    mc.field_enum(item, "trend", TRENDS, loc, errors)


def _list(model, key, errors):
    required, optional, dates, maybe = LISTS[key]
    items = mc.collection(model, key, errors)
    mc.element_ids(key, items, errors)
    for i, item in enumerate(items):
        loc = mc.locate(key, item, i)
        for field in required:
            mc.field_text(item, field, loc, errors, required=True)
        mc.field_texts(item, optional, loc, errors)
        for field in dates:
            mc.field_date(item, field, loc, errors, required=True)
        for field in maybe:
            mc.field_date(item, field, loc, errors)
    return items


def _lists(model, errors):
    for key in LISTS:
        items = _list(model, key, errors)
        for i, item in enumerate(items):
            loc = mc.locate(key, item, i)
            if key == "dimensions":
                _health(item, loc, errors)
            elif key == "risks":
                if item.get("level") is None:
                    errors.append("%s: \"level\" is required (%s)" % (loc, ", ".join(LEVELS)))
                mc.field_enum(item, "level", LEVELS, loc, errors)
            elif key == "milestones":
                mc.bool_fields(item, ("done",), loc, errors)


def _summary(model, errors):
    lines = model.get("summary")
    if lines is None:
        return
    if mc.string_list(lines, "summary", errors) and len(lines) > SUMMARY_MAX:
        errors.append("summary: %d lines, at most %d: the summary is one screen" % (len(lines), SUMMARY_MAX))


def _budget(model, errors):
    budget = model.get("budget")
    if budget is None:
        return
    if not isinstance(budget, dict):
        errors.append("budget: must be an object, or absent when the budget is not tracked")
        return
    mc.field_text(budget, "unit", "budget", errors, required=True)
    for field in BUDGET_FIGURES:
        if budget.get(field) is None:
            errors.append("budget: \"%s\" is required" % field)
        mc.field_number(budget, field, "budget", errors)


def _sources(model, errors):
    seen = set()
    for i, item in enumerate(mc.collection(model, "sources", errors)):
        loc = "sources[%d]" % i
        mc.field_text(item, "name", loc, errors, required=True)
        mc.field_date(item, "date", loc, errors)
        mc.bool_fields(item, ("read",), loc, errors)
        name = item.get("name")
        if isinstance(name, str):
            if name in seen:
                errors.append("%s: the source \"%s\" is listed twice" % (loc, name))
            seen.add(name)
        link = item.get("link")
        if link is not None and not (isinstance(link, str) and link.lower().startswith(SOURCE_LINK)):
            errors.append("%s: \"link\" must be an http(s) URL, got %r" % (loc, link))


def validate(model):
    if not isinstance(model, dict):
        return ["model: must be a JSON object"]
    errors = []
    _meta(model.get("meta"), errors)
    overall = model.get("overall")
    if isinstance(overall, dict):
        _health(overall, "overall", errors)
    else:
        errors.append("\"overall\" is required and must be {\"health\", \"reason\"}")
    _summary(model, errors)
    _lists(model, errors)
    _budget(model, errors)
    _sources(model, errors)
    mc.scan_markup(model, "model", errors)
    mc.scan_values(model, "model", errors)
    return errors


def findings(model):
    """(code, element key, sentence) of each finding of a valid model, in the order the page lists them."""
    out = []
    overall, dims = model["overall"], model.get("dimensions") or []
    healths = [("overall:overall", "the overall health", overall)]
    healths += [("dimension:" + d["id"], "dimension \"%s\"" % d["name"], d) for d in dims]
    if not model.get("decisionsNeeded"):
        out += [("red-no-decision", key, "%s is red and no decision is asked for" % what)
                for key, what, item in healths if RANK[item["health"]] == RED]
    worst = max(dims, key=lambda d: RANK[d["health"]], default=None)
    if worst and RANK[overall["health"]] < RANK[worst["health"]]:
        out.append(("overall-better", "overall:overall", "the overall health is better than dimension \"%s\" (%s)"
                    % (worst["name"], worst["health"])))
    green = {d["id"] for d in dims if RANK[d["health"]] == GREEN}
    if "schedule" in green:
        out += [("late-milestone", "milestone:" + m["id"], "milestone \"%s\" is forecast on %s, later than its plan %s, and the schedule is green"
                 % (m["name"], m["forecast"], m["plan"])) for m in model.get("milestones") or [] if not m.get("done") and m["forecast"] > m["plan"]]
    budget = model.get("budget")
    if budget and "budget" in green and budget["forecast"] > budget["total"]:
        out.append(("over-budget", "budget:budget", "the budget forecast is over the total and the budget is green"))
    return out


def warnings(model):
    return [sentence for _, _, sentence in findings(model)]


if __name__ == "__main__":
    sys.exit(mc.main(sys.argv, "status_report_model.py", validate))
