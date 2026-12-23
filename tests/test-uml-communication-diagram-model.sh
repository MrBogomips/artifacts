#!/usr/bin/env bash
# UML communication diagram model validation: every valid fixture passes, every invalid fixture fails with
# its message, and the complete example in the type's reference is a valid model.
set -u
. "$(dirname "$0")/lib.sh"
model_suite uml uml-communication-diagram .communication.uml.json

expect duplicate-lifeline 'lifelines[2]: duplicate lifeline "a"'
expect unknown-kind 'kind "call" is not allowed; use one of: sync, async'
expect unknown-box 'lifeline "a" names the box "nowhere", which the model does not define'
expect unknown-lifeline 'to names "ghost", which is not a lifeline of the model'
expect unknown-lifeline '(message 1 "m")'
expect reply-on-async 'only a sync message has a reply, not "async"'
expect guard-and-iteration 'a message has a guard or an iteration, not both'
expect concurrent-one-branch 'a concurrent step needs at least two branches, found 1'
expect concurrent-twenty-seven 'a concurrent step has at most 26 branches, found 27'
expect duplicate-link 'duplicate link between "b" and "a"'
expect number-field 'unknown field "number"; message numbers are derived from order and nesting'
expect number-field '(message 1 "m")'
expect position-field 'unknown field "x"'
expect position-field 'unknown field "y"'
expect position-field 'unknown field "position"'
expect position-field 'unknown field "style"'
expect seventeen-boxes '17 boxes, at most 16 boxes are allowed'
expect one-lifeline 'needs at least two lifelines, found 1'
expect no-messages 'messages: required, at least one message'

# the fixtures the renderer checks rely on lack nothing: every kind with both reply forms, nesting three
# deep, a guard and an iteration with text and empty, a concurrent step of three branches that nests, a
# self message, a declared link carrying no message, six boxes, a lifeline outside the boxes, an actor
python3 -I - "$FIX/valid" <<'PY' || fail "tests/fixtures/uml-communication-diagram/valid" "a fixture the renderer checks rely on lacks its feature"
import json, os, sys
d = sys.argv[1]
load = lambda n: json.load(open(os.path.join(d, n + ".communication.uml.json")))

def walk(steps, depth=1):
    for s in steps:
        if "concurrent" in s:
            for b in s["concurrent"]:
                yield b, depth
                yield from walk(b.get("steps", []), depth + 1)
        else:
            yield s, depth
            yield from walk(s.get("steps", []), depth + 1)

def msgs(m):
    return [x for x, _ in walk(m["messages"])]

k = msgs(load("every-kind"))
ok = {s["kind"] for s in k} == {"sync", "async"} and any(s.get("reply") is True for s in k) and any(isinstance(s.get("reply"), str) for s in k)
ok = ok and max(dp for _, dp in walk(load("nesting-three-deep")["messages"])) == 3
g = msgs(load("guard-iteration"))
ok = ok and any(s.get("guard") for s in g) and any(s.get("iteration") for s in g) and any(s.get("iteration") == "" for s in g)
c = load("concurrent-three-branches")["messages"]
conc = [s for s in c[0]["steps"] if "concurrent" in s]
ok = ok and len(conc) == 1 and len(conc[0]["concurrent"]) == 3 and any(b.get("steps") for b in conc[0]["concurrent"])
ok = ok and any(s["from"] == s["to"] for s in msgs(load("self-message")))
dl = load("declared-link-no-message")
pairs = {frozenset((s["from"], s["to"])) for s in msgs(dl)}
ok = ok and any(frozenset((l["from"], l["to"])) not in pairs for l in dl["links"])
ok = ok and len(load("six-boxes")["boxes"]) == 6
bo = load("boxes-lifeline-outside")
ok = ok and any("box" not in p for p in bo["lifelines"]) and any("box" in p for p in bo["lifelines"])
ok = ok and any(p.get("kind") == "actor" for p in load("actor-and-stereotypes")["lifelines"])
sys.exit(0 if ok else 1)
PY

# the complete example in the type's reference is a valid model
example_is_valid skills/uml/references/communication-diagram.md

finish test-uml-communication-diagram-model
