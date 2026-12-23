#!/usr/bin/env python3
"""Validator of a risk-board model (<name>.risks.json), python3 standard library only.

    risk_board_model.py <file>.risks.json   -> prints errors and warnings; exit 1 on errors

validate(model) -> errors: the page cannot be drawn until they are fixed.
warnings(model) -> findings to decide on; the page computes the same ones (findings in
assets/risk-board-data.js) and lists them under "To decide".
levels, score, level -> the computed figures; a model never holds them.

The model format is in ../references/model.md.
"""
import os
import sys
from typing import Any, Dict, List, Optional, Tuple

sys.path.insert(0, os.path.join(os.path.dirname(os.path.realpath(__file__)), "..", "..", "..", "shared", "scripts"))
import model_checks as mc  # noqa: E402

LANGS = ("it", "en")
TYPES = ("threat", "opportunity")
STATUSES = ("open", "occurred", "closed")
STRATEGIES = {"threat": ("avoid", "mitigate", "transfer", "accept", "escalate"),
              "opportunity": ("exploit", "enhance", "share", "accept", "escalate")}
SCALE_DEFAULT, SCALE_MIN, SCALE_MAX = 5, 3, 10
MAX_TEXT = 2000   # what a text changed on the page may hold, counted as the page counts it (UTF-16 units)
KINDS = ("noresponse", "noowner", "overdue", "nostrategy", "target", "accept", "occurred")
MESSAGES = {
    "noresponse": "%s: a high threat with no response",
    "noowner": "%s: a high threat with no owner",
    "overdue": "%s: the review is overdue",
    "nostrategy": "%s: an open risk with no strategy",
    "target": "%s: the target is no better than the current assessment",
    "accept": "%s: a high threat is accepted",
    "occurred": "%s: it has occurred and has no response",
}


def _whole(value: Any, low: int, high: int) -> bool:
    return isinstance(value, int) and not isinstance(value, bool) and low <= value <= high


def scale_of(model: Dict[str, Any]) -> int:
    value = (model.get("meta") or {}).get("scale")
    return value if value is not None else SCALE_DEFAULT


def levels(model: Dict[str, Any]) -> Dict[str, int]:
    """The lowest score of the medium and of the high level: given, else 0.3 and 0.6 of the highest, rounded up."""
    top = scale_of(model) ** 2
    given = (model.get("meta") or {}).get("levels") or {}
    medium, high = given.get("medium"), given.get("high")
    return {"medium": medium if medium is not None else (3 * top + 9) // 10,   # integers: no float rounding
            "high": high if high is not None else (6 * top + 9) // 10}


def score(risk: Dict[str, Any]) -> int:
    return risk["probability"] * risk["impact"]


def target_score(risk: Dict[str, Any]) -> Optional[int]:
    """The score of the target; a part the target does not name stays as it is now. None without a target."""
    p, i = risk.get("targetProbability"), risk.get("targetImpact")
    if p is None and i is None:
        return None
    return (risk["probability"] if p is None else p) * (risk["impact"] if i is None else i)


def level(model: Dict[str, Any], value: int) -> str:
    limit = levels(model)
    return "high" if value >= limit["high"] else "medium" if value >= limit["medium"] else "low"


def _blank(value: Optional[str]) -> bool:
    return not (value or "").strip()


def _kinds_of(model: Dict[str, Any], r: Dict[str, Any], today: Optional[str]) -> List[str]:
    status, threat = r["status"], r["type"] == "threat"
    high = threat and level(model, score(r)) == "high"
    live, target = status != "closed", target_score(r)
    worse = target is not None and (target >= score(r) if threat else target <= score(r))
    hit = {
        "noresponse": status == "open" and high and _blank(r.get("response")),
        "noowner": status == "open" and high and _blank(r.get("owner")),
        "overdue": live and bool(today) and bool(r.get("review")) and r["review"] < today,
        "nostrategy": status == "open" and not r.get("strategy"),
        "target": live and worse,
        "accept": live and high and r.get("strategy") == "accept",
        "occurred": status == "occurred" and _blank(r.get("response")),
    }
    return [k for k in KINDS if hit[k]]


def findings(model: Dict[str, Any]) -> List[Tuple[str, str]]:
    """(kind, risk id) of a valid model, by kind, then in the model's order."""
    today = model["meta"].get("date")
    found = [(k, r["id"]) for r in model["risks"] for k in _kinds_of(model, r, today)]
    return sorted(found, key=lambda f: KINDS.index(f[0]))


def warnings(model: Dict[str, Any]) -> List[str]:
    return [MESSAGES[kind] % ident for kind, ident in findings(model)]


def _meta(model: Dict[str, Any], errors: List[str]) -> int:
    """Checks "meta"; returns the scale to check the assessments against."""
    meta = model.get("meta")
    if not isinstance(meta, dict):
        errors.append("\"meta\" is required and must be an object with at least \"title\"")
        return SCALE_DEFAULT
    mc.field_text(meta, "title", "meta", errors, required=True)
    mc.field_enum(meta, "lang", LANGS, "meta", errors)
    mc.field_date(meta, "date", "meta", errors)
    mc.field_texts(meta, ("project",), "meta", errors)
    notes = meta.get("notes")
    if notes is not None and not (isinstance(notes, list) and all(isinstance(n, str) for n in notes)):
        errors.append("meta: \"notes\" must be a list of strings")
    scale = meta.get("scale")
    if scale is not None and not _whole(scale, SCALE_MIN, SCALE_MAX):
        errors.append("meta: \"scale\" must be a whole number from %d to %d, got %r" % (SCALE_MIN, SCALE_MAX, scale))
        return SCALE_DEFAULT
    scale = SCALE_DEFAULT if scale is None else scale
    _levels(meta, scale, errors)
    return scale


def _levels(meta: Dict[str, Any], scale: int, errors: List[str]) -> None:
    given = meta.get("levels")
    if given is None:
        return
    top = scale * scale
    if not isinstance(given, dict) or not all(v is None or _whole(v, 1, top) for v in (given.get("medium"), given.get("high"))):
        errors.append("meta: \"levels\" must be {medium, high} with whole scores from 1 to %d" % top)
        return
    limit = levels({"meta": meta})
    if limit["medium"] >= limit["high"]:
        errors.append("meta: \"levels\": medium (%d) must be lower than high (%d)" % (limit["medium"], limit["high"]))


def _risk(r: Dict[str, Any], loc: str, scale: int, categories: Optional[set], errors: List[str]) -> None:
    for field in ("risk", "type", "status"):
        if r.get(field) is None:
            errors.append("%s: \"%s\" is required" % (loc, field))
    mc.field_text(r, "risk", loc, errors, required=r.get("risk") is not None)
    mc.field_enum(r, "type", TYPES, loc, errors)
    mc.field_enum(r, "status", STATUSES, loc, errors)
    mc.field_texts(r, ("title", "category", "response", "owner"), loc, errors)
    for field in ("risk", "title", "category", "response", "owner"):
        value = r.get(field)
        if isinstance(value, str) and len(value.encode("utf-16-le", "surrogatepass")) > 2 * MAX_TEXT:
            errors.append("%s: \"%s\" is longer than %d characters" % (loc, field, MAX_TEXT))
    if categories is not None and isinstance(r.get("category"), str) and r["category"] not in categories:
        errors.append("%s: \"category\" names category \"%s\", which does not exist" % (loc, r["category"]))
    for field in ("probability", "impact", "targetProbability", "targetImpact"):
        value = r.get(field)
        if value is None:
            if not field.startswith("target"):
                errors.append("%s: \"%s\" is required" % (loc, field))
        elif not _whole(value, 1, scale):
            errors.append("%s: \"%s\" must be a whole number from 1 to %d, got %r" % (loc, field, scale, value))
    allowed = STRATEGIES.get(r.get("type") if isinstance(r.get("type"), str) else None)
    if r.get("strategy") is not None and allowed and r["strategy"] not in allowed:
        errors.append("%s: \"strategy\" of this type must be one of %s, got %r" % (loc, ", ".join(allowed), r["strategy"]))
    mc.field_date(r, "raised", loc, errors)
    mc.field_date(r, "review", loc, errors)


def validate(model: Any) -> List[str]:
    """Every error of the model, as readable messages; empty when the page can be drawn."""
    if not isinstance(model, dict):
        return ["the model must be a JSON object"]
    errors: List[str] = []
    scale = _meta(model, errors)
    categories = None
    if model.get("categories") is not None:
        rows = mc.collection(model, "categories", errors)
        categories = mc.element_ids("categories", rows, errors)
        for i, c in enumerate(rows):
            mc.field_text(c, "name", mc.locate("categories", c, i), errors, required=True)
    if model.get("risks") is None:   # an empty register is one: the page adds the first risk
        errors.append("\"risks\" is required and must be a list")
    risks = mc.collection(model, "risks", errors)
    mc.element_ids("risks", risks, errors)
    for i, r in enumerate(risks):
        _risk(r, mc.locate("risks", r, i), scale, categories, errors)
    if "description" in model and not isinstance(model["description"], str):
        errors.append("description: must be text")
    mc.scan_markup(model, "model", errors)
    mc.scan_values(model, "model", errors)
    return errors


def main(argv: List[str]) -> int:
    for stream in (sys.stdout, sys.stderr):   # a message is printed whatever the terminal's encoding
        if hasattr(stream, "reconfigure"):
            stream.reconfigure(errors="backslashreplace")
    if len(argv) != 1:
        print("usage: risk_board_model.py <file>.risks.json", file=sys.stderr)
        return 2
    try:
        with open(argv[0], encoding="utf-8") as fh:
            model = mc.load_json(fh.read())
    except (OSError, ValueError) as exc:
        print("error: %s: %s" % (argv[0], exc), file=sys.stderr)
        return 1
    errors = validate(model)
    for e in errors:
        print("error: %s" % e, file=sys.stderr)
    if errors:
        return 1
    for w in warnings(model):
        print("warning: %s" % w)
    print("ok")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
