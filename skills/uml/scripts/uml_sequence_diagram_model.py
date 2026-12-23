#!/usr/bin/env python3
"""Validation of a UML sequence diagram model (python3, standard library only).

    validate(model) -> list[str]                        every problem found, empty when the model is valid
    python3 uml_sequence_diagram_model.py <model.json>  print the problems, exit 1 when there are any

The model format is described in ../references/sequence-diagram.md. Every problem names the element by its path
(interactions[0].steps[3].operands[1]) and the field.
"""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.realpath(__file__)), "..", "..", "..", "shared", "scripts"))

import model_checks as mc  # noqa: E402
from model_checks import nonempty, q  # noqa: E402

MAX_BOXES = 16
PARTICIPANT_KINDS = ("lifeline", "actor")
MESSAGE_KINDS = ("sync", "async", "create")
OPERATORS = ("alt", "opt", "loop", "par", "break", "critical")
SINGLE_OPERAND = ("opt", "loop", "break", "critical")

MODEL_FIELDS = ("title", "description", "boxes", "participants", "interactions")
BOX_FIELDS = ("id", "label")
PARTICIPANT_FIELDS = ("name", "kind", "type", "box", "stereotypes")
INTERACTION_FIELDS = ("name", "gates", "steps")
MESSAGE_FIELDS = ("message", "kind", "from", "to", "found", "lost", "fromGate", "toGate", "steps", "reply")
FRAGMENT_FIELDS = ("fragment", "operands")
OPERAND_FIELDS = ("guard", "steps")
REF_FIELDS = ("ref", "over", "in", "out", "external")
GATE_USE_FIELDS = ("gate", "from", "to", "message", "kind")
NOTE_FIELDS = ("note", "leftOf", "rightOf", "over", "stereotype")
STATE_FIELDS = ("state", "on")
DESTROY_FIELDS = ("destroy", "by")
STEP_KEYS = ("message", "fragment", "ref", "note", "state", "destroy")
STEP_FIELDS = {"message": MESSAGE_FIELDS, "fragment": FRAGMENT_FIELDS, "ref": REF_FIELDS,
               "note": NOTE_FIELDS, "state": STATE_FIELDS, "destroy": DESTROY_FIELDS}


def _check_fields(obj, allowed, where, errors):
    mc.check_fields(obj, allowed, where, errors, "styles, scripts, positions or numbers")


class _Context:
    """What a walk of one interaction knows: the participants named so far and those destroyed."""

    def __init__(self, names, gates, interactions, refs):
        self.names = names              # participant names of the model
        self.gates = gates              # gates the enclosing interaction declares
        self.interactions = interactions  # {name: gates} of every interaction of the model
        self.refs = refs                # interaction names the walked interaction refers to
        self.seen = set()
        self.destroyed = set()


def _participant(ctx, value, where, field, errors, use=True):
    """Check that `value` names a participant, and that it is not past its destroy. Returns the name or None."""
    if not nonempty(value):
        errors.append("%s: %s must name a participant" % (where, field))
        return None
    if value not in ctx.names:
        errors.append("%s: %s names %s, which is not a participant of the model" % (where, field, q(value)))
        return None
    if use:
        if value in ctx.destroyed:
            errors.append("%s: %s names %s after its destroy step" % (where, field, q(value)))
        ctx.seen.add(value)
    return value


def _check_message(step, where, ctx, errors):
    _check_fields(step, MESSAGE_FIELDS, where, errors)
    if nonempty(step.get("message")):
        where = "%s (message %s)" % (where, q(step["message"]))   # a problem names the message
    if not nonempty(step.get("message")):
        errors.append("%s: message must be a non-empty label" % where)
    kind = step.get("kind")
    if kind not in MESSAGE_KINDS:
        errors.append("%s: kind %s is not allowed; use one of: %s" % (where, q(kind) if kind is not None else "(missing)", ", ".join(MESSAGE_KINDS)))
    found, lost = step.get("found"), step.get("lost")
    for flag, name in ((found, "found"), (lost, "lost")):
        if name in step and flag is not True:
            errors.append("%s: %s must be true when present" % (where, name))
    has_from, has_to = "from" in step, "to" in step
    send_ends = [x for x in (has_from, step.get("found") is True, "fromGate" in step) if x]
    recv_ends = [x for x in (has_to, step.get("lost") is True, "toGate" in step) if x]
    if len(send_ends) > 1:
        errors.append("%s: a message has one sender: from, found or fromGate" % where)
    if len(recv_ends) > 1:
        errors.append("%s: a message has one receiver: to, lost or toGate" % where)
    if not has_from and not has_to:
        errors.append("%s: the message has neither a sender nor a receiver; give from or to" % where)
    for field in ("fromGate", "toGate"):
        if field in step and step[field] not in ctx.gates:
            errors.append("%s: %s names the gate %s, which the interaction does not declare" % (where, field, q(step[field])))
    if kind == "create":
        if "steps" in step:
            errors.append("%s: a create message has no steps" % where)
        if "reply" in step:
            errors.append("%s: only a sync message has a reply" % where)
        if not has_to or not has_from:
            errors.append("%s: a create message needs from and to" % where)
        elif step["from"] == step["to"]:
            errors.append("%s: a participant cannot create itself" % where)
    if "reply" in step:
        if kind != "sync":
            if kind != "create":
                errors.append("%s: only a sync message has a reply, not %s" % (where, q(kind)))
        elif not (step["reply"] is True or nonempty(step["reply"])):
            errors.append("%s: reply must be a label or true" % where)
        elif step.get("found") is True or "fromGate" in step:
            errors.append("%s: a reply returns to the sender, so a message that is found or comes from a gate has no reply" % where)
    # the sender, then the receiver
    if has_from:
        _participant(ctx, step.get("from"), where, "from", errors)
    if kind == "create" and has_to and nonempty(step["to"]) and step["to"] in ctx.seen:
        errors.append("%s: creates %s, which appears in an earlier step of the interaction" % (where, q(step["to"])))
    if has_to:
        _participant(ctx, step["to"], where, "to", errors)
    if "steps" in step and kind != "create":
        _check_steps(step["steps"], where + ".steps", ctx, errors)


def _check_operand(operand, where, ctx, errors):
    if not isinstance(operand, dict):
        errors.append("%s: must be an object with optional guard and steps" % where)
        return
    _check_fields(operand, OPERAND_FIELDS, where, errors)
    if "guard" in operand and not nonempty(operand["guard"]):
        errors.append("%s: guard must be a non-empty text when present" % where)
    steps = operand.get("steps")
    if not isinstance(steps, list) or not steps:
        errors.append("%s: an operand needs at least one step" % where)
        return
    _check_steps(steps, where + ".steps", ctx, errors)


def _check_fragment(step, where, ctx, errors):
    _check_fields(step, FRAGMENT_FIELDS, where, errors)
    op = step.get("fragment")
    if op not in OPERATORS:
        errors.append("%s: operator %s is not allowed; use one of: %s" % (where, q(op), ", ".join(OPERATORS)))
    operands = step.get("operands")
    if not isinstance(operands, list) or not operands:
        errors.append("%s: a fragment needs operands (a non-empty list)" % where)
        return
    if op in SINGLE_OPERAND and len(operands) != 1:
        errors.append("%s: %s has exactly one operand, found %d" % (where, op, len(operands)))
    # the operands are alternatives or concurrent branches: each starts from the state at entry, and
    # what they did is joined after the fragment
    entry_seen, entry_destroyed = set(ctx.seen), set(ctx.destroyed)
    joined_seen, joined_destroyed = set(entry_seen), set(entry_destroyed)
    for i, operand in enumerate(operands):
        ctx.seen, ctx.destroyed = set(entry_seen), set(entry_destroyed)
        _check_operand(operand, "%s.operands[%d]" % (where, i), ctx, errors)
        joined_seen |= ctx.seen
        joined_destroyed |= ctx.destroyed
    ctx.seen, ctx.destroyed = joined_seen, joined_destroyed


def _check_gate_use(use, where, field, ctx, target, errors):
    """One entry of a ref's `in` or `out`: a gate and the participant at the other end."""
    if not isinstance(use, dict):
        errors.append("%s: must be an object with gate, %s, message and kind" % (where, field))
        return
    _check_fields(use, GATE_USE_FIELDS, where, errors)
    gate = use.get("gate")
    if not nonempty(gate):
        errors.append("%s: gate must name a gate" % where)
    elif target is not None and gate not in target:
        errors.append("%s: names the gate %s, which the referenced interaction does not declare" % (where, q(gate)))
    other = "from" if field == "in" else "to"
    if other not in use:
        errors.append("%s: %s must name a participant" % (where, other))
    else:
        _participant(ctx, use[other], where, other, errors)
    if not nonempty(use.get("message")):
        errors.append("%s: message must be a non-empty label" % where)
    if use.get("kind", "async") not in ("sync", "async"):
        errors.append("%s: kind %s is not allowed here; use sync or async" % (where, q(use.get("kind"))))


def _check_ref(step, where, ctx, errors):
    _check_fields(step, REF_FIELDS, where, errors)
    name = step.get("ref")
    if not nonempty(name):
        errors.append("%s: ref must name an interaction" % where)
        return
    external = step.get("external")
    if "external" in step and external is not True:
        errors.append("%s: external must be true when present" % where)
    target = None
    if name in ctx.interactions:
        target = ctx.interactions[name]
        ctx.refs.add(name)
        if external:
            errors.append("%s: %s is an interaction of the model, so it is not external" % (where, q(name)))
    elif not external:
        errors.append("%s: refers to the interaction %s, which the model does not hold; define it or mark the ref external" % (where, q(name)))
    over = step.get("over")
    if not isinstance(over, list) or not over:
        errors.append("%s: over must list at least one participant the ref covers" % where)
    else:
        for i, p in enumerate(over):
            _participant(ctx, p, "%s.over[%d]" % (where, i), "over", errors)
    for field in ("in", "out"):
        if field not in step:
            continue
        uses = step[field]
        if not isinstance(uses, list):
            errors.append("%s: %s must be a list of gate uses" % (where, field))
            continue
        for i, use in enumerate(uses):
            _check_gate_use(use, "%s.%s[%d]" % (where, field, i), field, ctx, target, errors)


def _check_note(step, where, ctx, errors):
    _check_fields(step, NOTE_FIELDS, where, errors)
    if not nonempty(step.get("note")):
        errors.append("%s: note must be a non-empty text" % where)
    places = [k for k in ("leftOf", "rightOf", "over") if k in step]
    if len(places) != 1:
        errors.append("%s: a note has exactly one placement: leftOf, rightOf or over" % where)
    for k in places:
        if k == "over":
            if not isinstance(step[k], list) or not step[k]:
                errors.append("%s: over must list at least one participant" % where)
                continue
            for i, p in enumerate(step[k]):
                _participant(ctx, p, "%s.over[%d]" % (where, i), "over", errors)
        else:
            _participant(ctx, step[k], where, k, errors)
    if "stereotype" in step and not nonempty(step["stereotype"]):
        errors.append("%s: stereotype must be a non-empty text when present" % where)


def _check_state(step, where, ctx, errors):
    _check_fields(step, STATE_FIELDS, where, errors)
    if not nonempty(step.get("state")):
        errors.append("%s: state must be a non-empty text" % where)
    _participant(ctx, step.get("on"), where, "on", errors)


def _check_destroy(step, where, ctx, errors):
    _check_fields(step, DESTROY_FIELDS, where, errors)
    target = _participant(ctx, step.get("destroy"), where, "destroy", errors)
    if "by" in step:
        _participant(ctx, step["by"], where, "by", errors)
    if target is not None:
        ctx.destroyed.add(target)


CHECKS = {"message": _check_message, "fragment": _check_fragment, "ref": _check_ref,
          "note": _check_note, "state": _check_state, "destroy": _check_destroy}


def _check_steps(steps, where, ctx, errors):
    if not isinstance(steps, list):
        errors.append("%s: must be a list of steps" % where)
        return
    for i, step in enumerate(steps):
        here = "%s[%d]" % (where, i)
        if not isinstance(step, dict):
            errors.append("%s: a step must be an object" % here)
            continue
        kinds = [k for k in STEP_KEYS if k in step]
        if len(kinds) != 1:
            errors.append("%s: a step is exactly one of message, fragment, ref, note, state or destroy" % here)
            _check_fields(step, tuple(f for k in STEP_KEYS for f in STEP_FIELDS[k]), here, errors)
            continue
        CHECKS[kinds[0]](step, here, ctx, errors)
        # a message's reply comes back after its steps: the sender stays named
        if kinds[0] == "message" and "reply" in step and step.get("from") in ctx.destroyed:
            errors.append("%s: the reply returns to %s after its destroy step" % (here, q(step["from"])))


def _validate_participants(model, box_ids, errors):
    names = []
    parts = model.get("participants")
    if not isinstance(parts, list) or not parts:
        errors.append("participants: required (a non-empty list)")
        return names
    seen = set()
    for i, p in enumerate(parts):
        where = "participants[%d]" % i
        if not isinstance(p, dict):
            errors.append("%s: must be an object" % where)
            continue
        _check_fields(p, PARTICIPANT_FIELDS, where, errors)
        name = p.get("name")
        if not nonempty(name):
            errors.append("%s: name required (a non-empty string)" % where)
        elif name in seen:
            errors.append("%s: duplicate participant %s" % (where, q(name)))
        else:
            seen.add(name)
            names.append(name)
        if p.get("kind") not in PARTICIPANT_KINDS:
            errors.append("%s: kind %s is not allowed; use one of: %s" % (where, q(p.get("kind")) if "kind" in p else "(missing)", ", ".join(PARTICIPANT_KINDS)))
        if "type" in p and not nonempty(p["type"]):
            errors.append("%s: type must be a non-empty text when present" % where)
        if "box" in p and p["box"] not in box_ids:
            errors.append("%s: participant %s names the box %s, which the model does not define" % (where, q(name), q(p["box"])))
        mc.check_stereotypes(p, where, errors)
    return names


def _find_cycle(graph):
    """The first reference cycle of {interaction: set(interactions)}, as a list of names, or None."""
    state = {}

    def visit(node, trail):
        state[node] = 1
        for nxt in sorted(graph.get(node, ())):
            if state.get(nxt) == 1:
                return trail[trail.index(nxt):] + [nxt] if nxt in trail else [node, nxt]
            if nxt not in state:
                found = visit(nxt, trail + [nxt])
                if found:
                    return found
        state[node] = 2
        return None

    for n in graph:
        if n not in state:
            found = visit(n, [n])
            if found:
                return found
    return None


def _validate_interactions(model, names, errors):
    inters = model.get("interactions")
    if not isinstance(inters, list) or not inters:
        errors.append("interactions: required (a non-empty list)")
        return
    known = {}
    for i, it in enumerate(inters):
        where = "interactions[%d]" % i
        if not isinstance(it, dict):
            errors.append("%s: must be an object" % where)
            continue
        _check_fields(it, INTERACTION_FIELDS, where, errors)
        name = it.get("name")
        if not nonempty(name):
            errors.append("%s: name required (a non-empty string)" % where)
        elif name in known:
            errors.append("%s: duplicate interaction %s" % (where, q(name)))
        else:
            gates = it.get("gates", [])
            if not isinstance(gates, list) or not all(nonempty(g) for g in gates) or len(set(gates)) != len(gates):
                errors.append("%s: gates must be a list of distinct non-empty names" % where)
                gates = []
            known[name] = set(gates)
    graph = {}
    for i, it in enumerate(inters):
        if not isinstance(it, dict):
            continue
        where = "interactions[%d]" % i
        gates = known.get(it.get("name"), set()) if nonempty(it.get("name")) else set()
        ctx = _Context(set(names), gates, known, set())
        steps = it.get("steps")
        if not isinstance(steps, list) or not steps:
            errors.append("%s: an interaction needs at least one step" % where)
            continue
        _check_steps(steps, where + ".steps", ctx, errors)
        if nonempty(it.get("name")):
            graph[it["name"]] = ctx.refs
    cycle = _find_cycle(graph)
    if cycle:
        errors.append("interactions: reference cycle %s; an interaction cannot use itself, directly or through others" % " -> ".join(cycle))


def validate(model):
    """Return the list of problems found in a UML sequence diagram model; an empty list means valid."""

    def body(errors):
        box_ids = mc.check_boxes(model, BOX_FIELDS, errors, _check_fields, MAX_BOXES)
        names = _validate_participants(model, box_ids, errors)
        _validate_interactions(model, names, errors)

    return mc.validate_document(model, MODEL_FIELDS, body, _check_fields)


if __name__ == "__main__":
    sys.exit(mc.main(sys.argv, "uml_sequence_diagram_model.py", validate))
