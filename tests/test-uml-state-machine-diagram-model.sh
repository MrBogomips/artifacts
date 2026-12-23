#!/usr/bin/env bash
# UML state machine diagram model validation: every valid fixture passes, every invalid fixture fails with
# its message, and the complete example in the type's reference is a valid model.
set -u
. "$(dirname "$0")/lib.sh"
model_suite uml uml-state-machine-diagram .state.uml.json

expect no-states 'states: at least one state is required'
expect duplicate-id 'duplicate id "open"'
expect unknown-kind 'state "open": kind "stub" is not allowed'
expect position-field 'state "open": unknown field "x"'
expect pseudostate-with-activity 'a initial is a pseudostate and has no entry'
expect region-without-parent 'region is allowed only in a composite state'
expect entry-point-without-parent 'sits on the border of a composite state'
expect unknown-parent 'unknown parent "ghost"'
expect parent-is-pseudostate 'the parent "s" is a pseudostate'
expect parent-is-submachine 'the parent "closed" is a submachine state'
expect parent-cycle 'parent cycle'
expect entry-point-in-region 'belongs to the composite state, not to one of its regions'
expect region-missing 'it has regions, so every state in it names its region'
expect two-initial-states 'more than one initial state in the same region'
expect unknown-state-in-transition 'unknown state "ghost" in "to"'
expect leaving-final 'nothing leaves a final'
expect entering-initial 'nothing enters an initial'
expect trigger-out-of-initial 'a transition out of a initial has no trigger'
expect initial-two-out 'an initial has one outgoing transition'
expect choice-without-guard 'each transition out of a choice has a guard'
expect self-on-composite 'only a simple state has a transition to itself'
expect composite-to-inside 'a composite state and a state inside it are not joined'
expect fork-one-out 'a fork has one incoming transition and at least two outgoing ones'
expect join-one-in 'a join has at least two incoming transitions and one outgoing one'
expect parent-wrong-type 'state "b": parent must be a non-empty string'
expect parent-wrong-type 'state "b": region must be a non-empty string'

# the fixtures that the renderer checks rely on: every pseudostate kind, a composite state with two regions,
# composite states nested two deep, and a state with every activity
python3 -I - "$FIX/valid" <<'PY' || fail "tests/fixtures/uml-state-machine-diagram/valid" "a fixture the renderer checks rely on lacks its feature (every pseudostate kind, two regions, nested composite states, every activity)"
import json, os, sys
d = sys.argv[1]
load = lambda n: json.load(open(os.path.join(d, n + ".state.uml.json")))
e = load("every-feature")["states"]
kinds = {s.get("kind", "state") for s in e} | {s.get("kind") for s in load("regions")["states"]}
ok = kinds >= {"state", "initial", "final", "choice", "junction", "fork", "join", "shallowHistory", "deepHistory", "entryPoint", "exitPoint", "terminate"}
ok = ok and any(s.get("submachine") for s in e) and any(s.get("internal") for s in e) and any(s.get("do") for s in e)
ok = ok and len({s.get("region") for s in load("regions")["states"] if s.get("region")}) == 2
n = load("nested-composites")["states"]
ok = ok and any(s.get("parent") == "m" for s in n) and any(s.get("parent") == "o" for s in n)
sys.exit(0 if ok else 1)
PY

# the complete example in the type's reference is a valid model
example_is_valid skills/uml/references/state-machine-diagram.md

finish test-uml-state-machine-diagram-model
