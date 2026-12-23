"""Checks the model validators of every artifact type share (python3, standard library only).

Every message is part of a validator's output: change one only on purpose. A `check` argument is the
validator's own field check, so that its wording of an unknown field stays its own.
"""
import json
import math
import re
import sys

# Markup, as far as a model can tell it from a generic type such as Promise<Receipt> or Repository<T>:
# a closing tag, a comment or declaration, or an opening tag of an HTML element that no type is named
# after (a one-letter element only with an attribute).
MARKUP = re.compile(
    r"</|<[!?]|"
    r"<\s*(script|style|iframe|object|embed|link|meta|svg|img|form|input|div|span|table|html|body|head|base|"
    r"template|button|textarea|br|hr)(?=[\s/>])|"
    r"<\s*[a-z]\s+[a-z-]+\s*=",
    re.I)
MULTIPLICITY = re.compile(r"^(\*|\d+|\d+\.\.(\d+|\*))$")
MULTIPLICITY_FORMS = "n, n..m, n..* or *, with whole numbers and n not greater than m"
NEVER = "styles, scripts or positions"


def q(value):
    return '"%s"' % value


def nonempty(value):
    return isinstance(value, str) and value.strip() != ""


def check_fields(obj, allowed, where, errors, never=NEVER):
    for key in obj:
        if key not in allowed:
            errors.append("%s: unknown field %s; a model holds data only (allowed: %s), never markup, %s"
                          % (where, q(key), ", ".join(allowed), never))


def scan_markup(value, where, errors, pattern=MARKUP):
    if isinstance(value, str):
        if pattern.search(value):
            errors.append("%s: contains markup; write plain text only" % where)
    elif isinstance(value, dict):
        for k, v in value.items():
            scan_markup(v, "%s.%s" % (where, k), errors, pattern)
    elif isinstance(value, list):
        for i, v in enumerate(value):
            scan_markup(v, "%s[%d]" % (where, i), errors, pattern)


LONE_SURROGATE = re.compile("[\ud800-\udfff]")


def _refuse_constant(name):
    raise ValueError("%s is not valid JSON; write a finite number" % name)


def load_json(text):
    """The JSON of `text`; raises ValueError, and refuses NaN, Infinity and -Infinity, which Python reads
    but JSON does not have."""
    return json.loads(text, parse_constant=_refuse_constant)


def scan_values(value, where, errors):
    """Values no page can carry: a number that is not finite (1e999 reads as infinity) and a lone UTF-16
    surrogate in a text or a key, which no encoding of the page or the model file can write."""
    if isinstance(value, str):
        if LONE_SURROGATE.search(value):
            errors.append("%s: contains a lone surrogate (an unpaired \\ud800 to \\udfff escape); write the character itself" % where)
    elif isinstance(value, float):
        if not math.isfinite(value):
            errors.append("%s: must be a finite number" % where)
    elif isinstance(value, dict):
        for k, v in value.items():
            if isinstance(k, str) and LONE_SURROGATE.search(k):
                errors.append("%s: a key contains a lone surrogate" % where)
            scan_values(v, "%s.%s" % (where, k), errors)
    elif isinstance(value, list):
        for i, v in enumerate(value):
            scan_values(v, "%s[%d]" % (where, i), errors)


def bad_multiplicity(value):
    """True when `value` is not a multiplicity: n, n..m, n..* or *, with n not greater than m."""
    if not isinstance(value, str) or not MULTIPLICITY.match(value):
        return True
    if ".." in value:
        low, high = value.split("..")
        return high != "*" and int(low) > int(high)
    return False


def bool_fields(obj, names, where, errors):
    for name in names:
        if name in obj and not isinstance(obj[name], bool):
            errors.append("%s: %s must be true or false" % (where, name))


def string_list(value, where, errors):
    if not isinstance(value, list) or not all(nonempty(v) for v in value):
        errors.append("%s: must be a list of non-empty text values" % where)
        return False
    return True


def check_stereotypes(item, where, errors):
    """The stereotypes of a participant or a lifeline."""
    stereo = item.get("stereotypes", [])
    if not isinstance(stereo, list) or not all(nonempty(s) for s in stereo):
        errors.append("%s: stereotypes must be a list of non-empty texts" % where)


def optional_label(item, where, gid, errors):
    if "label" in item and not nonempty(item["label"]):
        errors.append("%s: label must be a non-empty string" % where)


def check_groups(model, key, fields, too_many, errors, noun=None, extra=optional_label,
                 caption="label", maximum=16, check=check_fields):
    """The ids of the list model[key] of groups (packages, groups, subjects): objects with an id.

    `too_many` is the message of a list longer than `maximum`, with one %d for its length; `noun` names
    one item in the duplicate message; `extra(item, where, id, errors)` checks the rest of an item."""
    ids = set()
    groups = model.get(key, [])
    if not isinstance(groups, list):
        errors.append("%s: must be a list" % key)
        return ids
    if len(groups) > maximum:
        errors.append(too_many % len(groups))
    noun = noun or key[:-1]
    for i, g in enumerate(groups):
        where = "%s[%d]" % (key, i)
        if not isinstance(g, dict):
            errors.append("%s: must be an object with id and %s" % (where, caption))
            continue
        check(g, fields, where, errors)
        gid = g.get("id")
        if not nonempty(gid):
            errors.append("%s: id is required (a non-empty string)" % where)
            continue
        if gid in ids:
            errors.append("%s: duplicate %s id %s" % (where, noun, q(gid)))
        ids.add(gid)
        extra(g, where, gid, errors)
    return ids


def check_boxes(model, fields, errors, check, maximum=16):
    """The ids of the boxes of an interaction model (sequence and communication diagrams)."""
    boxes = model.get("boxes", [])
    ids = set()
    if not isinstance(boxes, list):
        errors.append("boxes: must be a list")
        return ids
    if len(boxes) > maximum:
        errors.append("boxes: %d boxes, at most %d boxes are allowed; merge boxes or split the diagram"
                      % (len(boxes), maximum))
    for i, b in enumerate(boxes):
        where = "boxes[%d]" % i
        if not isinstance(b, dict):
            errors.append("%s: must be an object with id and label" % where)
            continue
        check(b, fields, where, errors)
        if not nonempty(b.get("id")):
            errors.append("%s: id required (a non-empty string)" % where)
        elif b["id"] in ids:
            errors.append("%s: duplicate box %s" % (where, q(b["id"])))
        else:
            ids.add(b["id"])
        if not nonempty(b.get("label")):
            errors.append("%s: label required (a non-empty string)" % where)
    return ids


def find_cycle(edges):
    """The first cycle of a directed graph as a list of nodes closed on its start, or None."""
    graph = {}
    for a, b in edges:
        graph.setdefault(a, []).append(b)
    state, stack = {}, []

    def visit(n):
        state[n] = 1
        stack.append(n)
        for m in graph.get(n, []):
            if state.get(m) == 1:
                return stack[stack.index(m):] + [m]
            if m not in state:
                found = visit(m)
                if found:
                    return found
        stack.pop()
        state[n] = 2
        return None

    for n in list(graph):
        if n not in state:
            found = visit(n)
            if found:
                return found
    return None


def validate_document(model, fields, body, check=check_fields, pattern=MARKUP):
    """The problems of a model: the fields every type has, then body(errors), then the markup scan."""
    errors = []
    if not isinstance(model, dict):
        return ["model: must be a JSON object"]
    check(model, fields, "model", errors)
    if not nonempty(model.get("title")):
        errors.append("title: required (a non-empty string)")
    if "description" in model and not isinstance(model["description"], str):
        errors.append("description: must be text")
    body(errors)
    scan_markup(model, "model", errors, pattern)
    scan_values(model, "model", errors)
    return errors


def main(argv, script, validate):
    """The command line of a validator: print the problems of one model file, exit 1 when there are any."""
    for stream in (sys.stdout, sys.stderr):   # a message is printed whatever the terminal's encoding
        if hasattr(stream, "reconfigure"):
            stream.reconfigure(errors="backslashreplace")
    if len(argv) != 2:
        print("usage: %s <model.json>" % script, file=sys.stderr)
        return 2
    try:
        with open(argv[1], encoding="utf-8") as fh:
            model = load_json(fh.read())
    except (OSError, ValueError) as exc:
        print("%s: cannot read the model: %s" % (argv[1], exc), file=sys.stderr)
        return 2
    problems = validate(model)
    for p in problems:
        print("%s: %s" % (argv[1], p))
    return 1 if problems else 0


# ---- models of collections that refer to one another (the agile board) --------------------------------
# Each check appends readable messages to an error list and returns what the caller needs next. A message
# names the collection, the element and the field, so the person fixing a model finds the spot.

ISO_DATE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
ELEMENT_ID = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]*$")


def locate(coll, item, idx):
    """'items[3] (1.2)': the position and, when present, the id of an element."""
    ident = item.get("id") if isinstance(item, dict) else None
    return "%s[%d]%s" % (coll, idx, " (%s)" % ident if ident else "")


def collection(model, key, errors, required=False):
    """The objects of the list under `key`; reports a wrong shape."""
    value = model.get(key)
    if value is None:
        if required:
            errors.append("\"%s\" is required and must be a non-empty list" % key)
        return []
    if not isinstance(value, list):
        errors.append("\"%s\" must be a list" % key)
        return []
    if required and not value:
        errors.append("\"%s\" must not be empty" % key)
    out = []
    for i, item in enumerate(value):
        if isinstance(item, dict):
            out.append(item)
        else:
            errors.append("%s[%d] must be an object" % (key, i))
    return out


def element_ids(coll, items, errors):
    """The ids of a collection; reports a missing, malformed or repeated id."""
    seen = set()
    for i, item in enumerate(items):
        ident = item.get("id")
        if not isinstance(ident, str) or not ELEMENT_ID.match(ident):
            errors.append("%s: \"id\" must be a string of letters, digits, '.', '_' or '-'" % locate(coll, item, i))
            continue
        if ident in seen:
            errors.append("%s: id \"%s\" is used twice" % (locate(coll, item, i), ident))
        seen.add(ident)
    return seen


def field_text(item, field, loc, errors, required=False):
    value = item.get(field)
    if value is None:
        if required:
            errors.append("%s: \"%s\" is required" % (loc, field))
        return
    if not isinstance(value, str) or (required and not value.strip()):
        errors.append("%s: \"%s\" must be a non-empty string" % (loc, field))


def field_texts(item, fields, loc, errors):
    """Optional free-text fields: each, when present, a string."""
    for field in fields:
        value = item.get(field)
        if value is not None and not isinstance(value, str):
            errors.append("%s: \"%s\" must be text, got %r" % (loc, field, value))


def field_date(item, field, loc, errors, required=False):
    """The parsed ISO date (YYYY-MM-DD) of a field, or None after reporting a problem."""
    import datetime
    value = item.get(field)
    if value is None:
        if required:
            errors.append("%s: \"%s\" is required (YYYY-MM-DD)" % (loc, field))
        return None
    if not isinstance(value, str) or not ISO_DATE.match(value):
        errors.append("%s: \"%s\" must be a date written YYYY-MM-DD, got %r" % (loc, field, value))
        return None
    try:
        return datetime.date.fromisoformat(value)
    except ValueError:
        errors.append("%s: \"%s\" is not a real date: %s" % (loc, field, value))
        return None


def field_ref(item, field, known, target, loc, errors, required=False):
    """A field naming an element of another collection (null allowed unless required)."""
    value = item.get(field)
    if value is None:
        if required:
            errors.append("%s: \"%s\" is required" % (loc, field))
        return
    if not isinstance(value, str):
        errors.append("%s: \"%s\" must be the id of a %s, got %r" % (loc, field, target, value))
    elif value not in known:
        errors.append("%s: \"%s\" names %s \"%s\", which does not exist" % (loc, field, target, value))


def field_refs(item, field, known, target, loc, errors):
    """A field holding a list of references."""
    value = item.get(field)
    if value is None:
        return
    if not isinstance(value, list):
        errors.append("%s: \"%s\" must be a list" % (loc, field))
        return
    for v in value:
        if not isinstance(v, str):
            errors.append("%s: \"%s\" must list %s ids, got %r" % (loc, field, target, v))
        elif v not in known:
            errors.append("%s: \"%s\" names %s \"%s\", which does not exist" % (loc, field, target, v))


def field_enum(item, field, allowed, loc, errors):
    value = item.get(field)
    allowed = tuple(allowed)
    if value is not None and value not in allowed:
        errors.append("%s: \"%s\" must be one of %s, got %r" % (loc, field, ", ".join(allowed), value))


def field_number(item, field, loc, errors):
    """An optional number, zero or more (booleans are not numbers)."""
    value = item.get(field)
    if value is None:
        return
    if isinstance(value, float) and not math.isfinite(value):
        errors.append("%s: \"%s\" must be a finite number, got %r" % (loc, field, value))
    elif isinstance(value, bool) or not isinstance(value, (int, float)) or value < 0:
        errors.append("%s: \"%s\" must be a number, zero or more, got %r" % (loc, field, value))
