#!/usr/bin/env bash
# UML timing diagram model validation: every valid fixture passes, every invalid fixture fails with
# its message, and the complete example in the type's reference is a valid model.
set -u
. "$(dirname "$0")/lib.sh"
model_suite uml uml-timing-diagram .timing.uml.json

expect duplicate-lifeline 'lifelines[2]: duplicate lifeline "Client"'
expect unknown-lifeline 'to names "Ghost", which is not a lifeline of the model'
expect unknown-state 'state "Nope" is not one of the states of lifeline "Client"'
expect state-without-states 'a state lifeline needs states'
expect value-with-states 'only a state lifeline has states'
expect not-increasing 'is not after the previous change'
expect instant-name-in-scale 'must be a finite number (time to scale)'
expect boolean-time 'must be a finite number (time to scale)'
expect not-a-number 'NaN is not valid JSON; write a finite number'
expect end-not-after 'end: 50 is not after the latest time used (60)'
expect arrives-before-it-leaves 'toAt is before at; a message cannot arrive before it leaves'
expect message-to-self 'a message joins two different lifelines'
expect before-first-entry 'has no state yet at that time'
expect duration-order 'from must be before to'
expect time-with-from 'a time constraint has at, not from'
expect duration-without-to 'a duration constraint needs to'
expect constraint-unknown-lifeline 'lifeline names "Ghost"'
expect violated-not-boolean 'violated must be true or false'
expect bad-lifeline-kind 'kind "analog" is not allowed; use one of: state, value'
expect bad-message-kind 'kind "create" is not allowed; use one of: sync, async, reply'
expect unknown-group 'names the group "nowhere"'
expect seventeen-groups '17 groups, at most 16 groups are allowed'
expect position-field 'unknown field "x"'
expect position-field 'unknown field "position"'
expect position-field 'unknown field "style"'
expect unknown-instant 'toAt names the instant "later"'
expect number-in-order 'at must name an instant of the model'
expect last-instant-change 'names the last instant, where the diagram ends'
expect unit-in-order 'only a model to scale has unit'
expect duplicate-instant 'duplicate instant "hello"'
expect group-a-list "names the group \"['x']\""
expect messages-a-number 'messages: must be a list'

# the fixtures the renderer checks rely on lack nothing: every message kind, both lifeline kinds, groups,
# both constraint kinds with one violated, a message with a travel time, a model by order, a model with no
# groups, a long axis with a burst of close changes, and one long label of each sort
python3 -I - "$FIX/valid" <<'PY' || fail "tests/fixtures/uml-timing-diagram/valid" "a fixture the renderer checks rely on lacks its feature"
import json, os, sys
d = sys.argv[1]
load = lambda n: json.load(open(os.path.join(d, n + ".timing.uml.json")))
e = load("every-feature")
ok = {m["kind"] for m in e["messages"]} == {"sync", "async", "reply"}
ok = ok and {l["kind"] for l in e["lifelines"]} == {"state", "value"} and len(e["groups"]) == 3
ok = ok and {c["kind"] for c in e["constraints"]} == {"duration", "time"} and any(c.get("violated") for c in e["constraints"])
ok = ok and any(m.get("toAt", m["at"]) != m["at"] for m in e["messages"]) and any(m.get("toAt", m["at"]) == m["at"] for m in e["messages"])
ok = ok and any("type" in l for l in e["lifelines"]) and any("stereotypes" in l for l in e["lifelines"])
ok = ok and any(l["kind"] == "state" and len(l["states"]) > len({t["state"] for t in l["timeline"]}) for l in e["lifelines"])
ok = ok and "instants" in load("by-order") and not load("no-groups").get("groups")
s = load("smallest")
ok = ok and len(s["lifelines"]) == 1 and len(s["lifelines"][0]["timeline"]) == 1
t = [x["at"] for l in load("long-axis")["lifelines"] for x in l["timeline"]]
close = sorted(t)
ok = ok and max(t) - min(t) >= 80000 and any(b - a < 1 for a, b in zip(close, close[1:]))
ll = load("long-labels")
ok = ok and any(len(l["name"]) > 40 for l in ll["lifelines"]) and any(len(x) > 40 for l in ll["lifelines"] for x in l.get("states", []))
ok = ok and any(len(m["message"]) > 60 for m in ll["messages"]) and any(len(c["label"]) > 60 for c in ll["constraints"])
sys.exit(0 if ok else 1)
PY

# the complete example in the type's reference is a valid model
example_is_valid skills/uml/references/timing-diagram.md

finish test-uml-timing-diagram-model
