#!/usr/bin/env bash
# UML sequence diagram model validation: every valid fixture passes, every invalid fixture fails with
# its message, and the complete example in the type's reference is a valid model.
set -u
. "$(dirname "$0")/lib.sh"
model_suite uml uml-sequence-diagram .sequence.uml.json

expect duplicate-participant 'participants[2]: duplicate participant "A"'
expect unknown-participant 'to names "Ghost", which is not a participant of the model'
expect unknown-participant '(message "m")'
expect message-without-ends 'the message has neither a sender nor a receiver'
expect reply-on-async 'only a sync message has a reply, not "async"'
expect reply-on-found 'a message that is found or comes from a gate has no reply'
expect unknown-operator 'operator "neg" is not allowed; use one of: alt, opt, loop, par, break, critical'
expect two-operands-in-opt 'interactions[0].steps[0]: opt has exactly one operand, found 2'
expect create-of-used-participant 'creates "B", which appears in an earlier step of the interaction'
expect step-after-destroy 'to names "B" after its destroy step'
expect unknown-gate 'names the gate "nope", which the referenced interaction does not declare'
expect ref-cycle 'reference cycle one -> two -> one'
expect seventeen-boxes '17 boxes, at most 16 boxes are allowed'
expect unknown-box 'participant "A" names the box "nowhere"'
expect duplicate-interaction 'duplicate interaction "main"'
expect position-field 'unknown field "x"'
expect position-field 'unknown field "y"'
expect position-field 'unknown field "position"'
expect position-field 'unknown field "style"'
expect number-field 'unknown field "number"'

# the fixtures the renderer checks rely on lack nothing: every message kind, every operator, a ref with
# gates in both directions, an external ref, a self message with steps, six boxes and a participant outside
python3 -I - "$FIX/valid" <<'PY' || fail "tests/fixtures/uml-sequence-diagram/valid" "a fixture the renderer checks rely on lacks its feature"
import json, os, sys
d = sys.argv[1]
load = lambda n: json.load(open(os.path.join(d, n + ".sequence.uml.json")))

def walk(steps):
    for s in steps:
        yield s
        yield from walk(s.get("steps", []))
        for o in s.get("operands", []):
            yield from walk(o["steps"])

def all_steps(m):
    return [s for it in m["interactions"] for s in walk(it["steps"])]

k = all_steps(load("every-message-kind"))
kinds = {s["kind"] for s in k if "message" in s}
ok = kinds == {"sync", "async", "create"}
ok = ok and any(s.get("found") for s in k) and any(s.get("lost") for s in k) and any("destroy" in s for s in k)
ok = ok and any("message" in s and s.get("from") == s.get("to") and s.get("steps") for s in k)
ops = {s["fragment"] for s in all_steps(load("every-operator-nested")) if "fragment" in s}
ok = ok and ops == {"alt", "opt", "loop", "par", "break", "critical"}
t = all_steps(load("two-interactions-ref"))
ok = ok and any(s.get("in") and s.get("out") for s in t if "ref" in s)
ok = ok and len(load("two-interactions-ref")["interactions"]) == 2
ok = ok and any(s.get("external") for s in all_steps(load("external-ref")))
six = load("six-boxes-outside")
ok = ok and len(six["boxes"]) == 6 and any("box" not in p for p in six["participants"])
ok = ok and not load("call-chain").get("boxes")
sys.exit(0 if ok else 1)
PY

# the complete example in the type's reference is a valid model
example_is_valid skills/uml/references/sequence-diagram.md

finish test-uml-sequence-diagram-model
