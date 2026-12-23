#!/usr/bin/env python3
"""Convert a UML sequence diagram model into a UML communication diagram model (python3, standard library only).

    python3 from_sequence.py <in>.sequence.uml.json [--interaction <name>] [--out <file>] [--force]

Validates the input with the sequence diagram's own validator (nothing is written when it fails), converts
one interaction (the first unless --interaction names another), validates the result with the communication
diagram validator and writes <name>.communication.uml.json next to the input (or --out). An existing output
is kept unless --force is given. What the communication diagram cannot draw is dropped, and each dropped
element is listed with its place in the sequence model. Exit 0 when written, 1 otherwise.

The mapping is described in ../references/communication-diagram.md ("From a sequence model").
"""
import argparse
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import uml_communication_diagram_model as communication  # noqa: E402

import uml_sequence_diagram_model as sequence  # noqa: E402

SEQUENCE_SUFFIX = ".sequence.uml.json"
COMMUNICATION_SUFFIX = ".communication.uml.json"
MAX_BRANCHES = communication.MAX_BRANCHES


class _Converter:
    """One interaction's conversion: the dropped elements are collected with their paths."""

    def __init__(self):
        self.dropped = []

    def drop(self, path, what):
        self.dropped.append("%s: %s" % (path, what))

    # -- the steps of one list, under the guard or iteration of the fragment operand they sit in

    def steps(self, steps, path, ctx):
        out = []
        for i, step in enumerate(steps):
            here = "%s > steps[%d]" % (path, i)
            if "message" in step:
                out.extend(self.message(step, here, ctx))
            elif "fragment" in step:
                out.extend(self.fragment(step, here, ctx))
            elif "ref" in step:
                self.drop(here, 'ref "%s"' % step["ref"])
            elif "note" in step:
                self.drop(here, "note")
            elif "state" in step:
                self.drop(here, "state invariant")
            else:
                self.drop(here, "destroy")
        return out

    def message(self, step, path, ctx):
        label = step["message"]
        why = []
        if step.get("found"):
            why.append("found message")
        if step.get("lost"):
            why.append("lost message")
        if "fromGate" in step or "toGate" in step:
            why.append("gate message")
        if why:
            self.drop(path, '%s "%s"%s' % (" and ".join(why), label, " (its nested steps are kept)" if step.get("steps") else ""))
            return self.steps(step.get("steps", []), path, ctx)   # raised one level: they stay in the diagram
        nested = self.steps(step.get("steps", []), path, {})
        out = {"message": label, "kind": "async" if step["kind"] == "create" else step["kind"],
               "from": step["from"], "to": step["to"]}
        out.update(ctx)
        if step.get("reply") is not None:
            out["reply"] = step["reply"]
        if nested:
            out["steps"] = nested
        return [out]

    def fragment(self, step, path, ctx):
        op = step["fragment"]
        out = []
        branches = []
        for j, operand in enumerate(step["operands"]):
            here = "%s > operands[%d]" % (path, j)
            guard = operand.get("guard")
            inner = dict(ctx)
            if op == "loop":
                inner = {"iteration": guard or ""}
            elif guard:
                inner = {"guard": guard}
            if inner != ctx and ctx and inner:
                old = ctx.get("guard", ctx.get("iteration"))
                self.drop(here, "%s displaced by the inner fragment's %s" % (
                    '%s "%s"' % ("guard" if "guard" in ctx else "iteration", old),
                    "iteration" if "iteration" in inner else "guard"))
            steps = self.steps(operand["steps"], here, inner)
            if op == "par":
                flat = []
                for s in steps:
                    if "concurrent" in s:
                        self.drop(here, "a nested par flattened into this one")
                        flat.extend(s["concurrent"])
                    else:
                        flat.append(s)
                if len(flat) > 1:
                    self.drop(here, "par operand with %d messages: their order is lost, each is a concurrent branch" % len(flat))
                branches.extend(flat)
            else:
                out.extend(steps)
        if op != "par":
            return out
        if len(branches) > MAX_BRANCHES:
            self.drop(path, "par with %d branches: only the first %d are kept" % (len(branches), MAX_BRANCHES))
            branches = branches[:MAX_BRANCHES]
        if len(branches) >= 2:
            return [{"concurrent": branches}]
        if branches:
            self.drop(path, "par with one message: drawn as a sequential message")
        return branches


def convert(model, interaction=None):
    """Return (communication model, dropped) for a valid sequence model; raises KeyError for an unknown interaction."""
    interactions = model["interactions"]
    if interaction is None:
        chosen = interactions[0]
    else:
        chosen = next(it for it in interactions if it["name"] == interaction)
    conv = _Converter()
    messages = conv.steps(chosen["steps"], chosen["name"], {})
    for it in interactions:
        if it is not chosen:
            conv.drop("interactions", 'interaction "%s" is not converted (only "%s" is)' % (it["name"], chosen["name"]))
    lifelines = []
    for p in model["participants"]:
        ll = {"name": p["name"], "kind": p["kind"]}
        for key in ("type", "box", "stereotypes"):
            if key in p:
                ll[key] = p[key]
        lifelines.append(ll)
    out = {"title": model["title"]}
    if "description" in model:
        out["description"] = model["description"]
    if model.get("boxes"):
        out["boxes"] = model["boxes"]
    out["lifelines"] = lifelines
    out["messages"] = messages
    return out, conv.dropped


def default_output(path):
    if path.endswith(SEQUENCE_SUFFIX):
        return path[:-len(SEQUENCE_SUFFIX)] + COMMUNICATION_SUFFIX
    return os.path.splitext(path)[0] + COMMUNICATION_SUFFIX


def main(argv):
    ap = argparse.ArgumentParser(description="Convert a sequence diagram model into a communication diagram model.")
    ap.add_argument("model", help="the <name>.sequence.uml.json file")
    ap.add_argument("--interaction", help="the interaction to convert (default: the first)")
    ap.add_argument("--out", help="the output file (default: <name>.communication.uml.json next to the input)")
    ap.add_argument("--force", action="store_true", help="replace an existing output")
    args = ap.parse_args(argv[1:])

    try:
        with open(args.model, encoding="utf-8") as fh:
            model = json.load(fh)
    except (OSError, ValueError) as exc:
        print("%s: cannot read the model: %s" % (args.model, exc), file=sys.stderr)
        return 1
    problems = sequence.validate(model)
    if problems:
        for p in problems:
            print("%s: %s" % (args.model, p))
        print("from_sequence: the sequence model is not valid; nothing written", file=sys.stderr)
        return 1
    names = [it["name"] for it in model["interactions"]]
    if args.interaction is not None and args.interaction not in names:
        print("from_sequence: no interaction %s; the model holds: %s" % (json.dumps(args.interaction), ", ".join(names)), file=sys.stderr)
        return 1
    result, dropped = convert(model, args.interaction)
    problems = communication.validate(result)
    if problems:
        for p in problems:
            print("%s: converted model: %s" % (args.model, p))
        print("from_sequence: the converted model is not valid; nothing written", file=sys.stderr)
        return 1
    out = args.out or default_output(args.model)
    if os.path.exists(out) and not args.force:
        print("from_sequence: %s exists; kept (use --force to replace it)" % out, file=sys.stderr)
        return 1
    try:
        with open(out, "w", encoding="utf-8") as fh:
            json.dump(result, fh, indent=2, ensure_ascii=False)
            fh.write("\n")
    except OSError as exc:
        print("from_sequence: cannot write %s: %s" % (out, exc), file=sys.stderr)
        return 1
    print("written: %s" % out)
    print("dropped: %d" % len(dropped))
    for line in dropped:
        print("  %s" % line)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
