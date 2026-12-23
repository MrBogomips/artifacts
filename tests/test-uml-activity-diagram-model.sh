#!/usr/bin/env bash
# UML activity diagram model validation: every valid fixture passes, every invalid fixture fails with
# its message, and the complete example in the type's reference is a valid model.
set -u
. "$(dirname "$0")/lib.sh"
model_suite uml uml-activity-diagram .activity.uml.json

expect no-nodes 'nodes: at least one node is required'
expect duplicate-id 'duplicate id "boil"'
expect unknown-kind 'node "pour": kind "step" is not allowed'
expect position-field 'node "pour": unknown field "x"'
expect name-missing 'node "pour": name is required'
expect partition-missing 'the model has partitions, so every node names its partition'
expect unknown-partition 'unknown partition "zz"'
expect seventeen-partitions '17 partitions, at most 16'
expect pins-on-decision 'are allowed only on an action, a call or a send'
expect duplicate-pin 'duplicate pin "a" in inputs'
expect state-on-action 'state is allowed only on an object node'
expect unknown-pin 'unknown pin "ghost"'
expect invalid-weight 'weight must be a whole number of at least 1'
expect unknown-flow-kind 'kind "data" is not allowed'
expect unknown-node-in-flow 'unknown node "ghost" in "to"'
expect self-flow 'a flow cannot join a node to itself'
expect interrupting-outside-region 'an interrupting flow leaves an interruptible region'
expect region-unknown-node 'unknown node "ghost"'
expect region-overlap 'regions do not overlap'
expect region-crosses-partitions 'it crosses partitions'
expect decision-without-guard 'every flow out of a decision carries a guard'
expect decision-one-out 'a decision has one incoming flow and at least two outgoing ones'
expect merge-one-in 'a merge has at least two incoming flows and one outgoing one'
expect fork-one-out 'a fork has one incoming flow and at least two outgoing ones'
expect join-one-in 'a join has at least two incoming flows and one outgoing one'
expect entering-initial 'nothing enters an initial'
expect leaving-final 'nothing leaves a final'
expect leaving-flow-final 'nothing leaves a flowFinal'
expect partition-wrong-type '(known partitions: p)'

# the fixtures that the renderer checks rely on: every node kind, pins, an interrupting flow and a region, an object
# flow with a weight, partitions, and no partition at all
python3 -I - "$FIX/valid" <<'PY' || fail "tests/fixtures/uml-activity-diagram/valid" "a fixture the renderer checks rely on lacks its feature (every node kind, pins, an interrupting flow in a region, a weight, partitions, none)"
import json, os, sys
d = sys.argv[1]
load = lambda n: json.load(open(os.path.join(d, n + ".activity.uml.json")))
e = load("every-feature")
kinds = {n.get("kind", "action") for n in e["nodes"]} | {n.get("kind", "action") for n in load("no-partitions")["nodes"]}
ok = kinds >= {"action", "call", "send", "accept", "time", "object", "initial", "final", "flowFinal", "decision", "merge", "fork", "join"}
ok = ok and any(n.get("inputs") for n in e["nodes"]) and any(n.get("outputs") for n in e["nodes"])
ok = ok and any(f.get("interrupting") for f in e["flows"]) and e.get("regions") and any(f.get("weight") for f in e["flows"])
ok = ok and any(f.get("fromPin") for f in e["flows"]) and len(e["partitions"]) >= 3
ok = ok and "partitions" not in load("no-partitions")
sys.exit(0 if ok else 1)
PY

# the complete example in the type's reference is a valid model
example_is_valid skills/uml/references/activity-diagram.md

finish test-uml-activity-diagram-model
