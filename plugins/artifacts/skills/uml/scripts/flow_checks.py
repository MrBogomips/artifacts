"""Checks of a flow of control that the activity and interaction overview validators share (python3,
standard library only): what may enter and leave each control node. Every message is part of a validator's
output: change one only on purpose.
"""
from model_checks import q

CONTROL = ("initial", "final", "flowFinal", "decision", "merge", "fork", "join")


def check_ends(label, kind_from, kind_to, errors):
    """What may not enter an initial node and what may not leave a final one, for the flow `label`."""
    if kind_to == "initial":
        errors.append("%s: nothing enters an initial node" % label)
    if kind_from in ("final", "flowFinal"):
        errors.append("%s: nothing leaves a %s node" % (label, kind_from))


def check_degrees(kinds, ins, outs, errors):
    """The number of flows in and out of every control node, and the guards of a decision.

    `kinds` is {node id: kind}; `ins` and `outs` are {node id: [flow dicts]}, a flow with `to`/`guard`."""
    for nid, kind in kinds.items():
        n_in, n_out = len(ins.get(nid, [])), len(outs.get(nid, []))
        if kind == "decision":
            if n_in != 1 or n_out < 2:
                errors.append("node %s: a decision has one incoming flow and at least two outgoing ones" % q(nid))
            missing = [f["to"] for f in outs.get(nid, []) if "guard" not in f]
            if missing:
                errors.append("node %s: every flow out of a decision carries a guard (missing on the flows to: %s)"
                              % (q(nid), ", ".join(q(m) for m in missing)))
        elif kind == "merge" and (n_in < 2 or n_out != 1):
            errors.append("node %s: a merge has at least two incoming flows and one outgoing one" % q(nid))
        elif kind == "fork" and (n_in != 1 or n_out < 2):
            errors.append("node %s: a fork has one incoming flow and at least two outgoing ones" % q(nid))
        elif kind == "join" and (n_in < 2 or n_out != 1):
            errors.append("node %s: a join has at least two incoming flows and one outgoing one" % q(nid))
        elif kind == "initial" and n_out != 1:
            errors.append("node %s: an initial node has one outgoing flow" % q(nid))
