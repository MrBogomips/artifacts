#!/usr/bin/env bash
# UML interaction overview diagram model validation: every valid fixture passes, every invalid fixture fails with
# its message, and the complete example in the type's reference is a valid model.
set -u
. "$(dirname "$0")/lib.sh"
model_suite uml uml-interaction-overview-diagram .overview.uml.json

expect no-nodes 'nodes: at least one node is required'
expect duplicate-id 'duplicate id "r"'
expect unknown-kind 'node "r": kind "action" is not allowed'
expect position-field 'node "r": unknown field "x"'
expect ref-without-name 'node "r": name is required for a ref'
expect messages-on-ref 'messages is allowed only on an interaction'
expect no-participants 'participants is required for an interaction'
expect no-messages 'messages is required for an interaction'
expect duplicate-participant 'duplicate participant "a"'
expect seven-participants '7 participants, at most 6 are drawn in place'
expect nine-messages '9 messages, at most 8 are drawn in place'
expect nine-messages 'refer to it with a ref node'
expect unknown-participant 'unknown participant "ghost" in "to"'
expect self-message 'a message joins two participants'
expect unknown-message-kind 'kind "call" is not allowed'
expect unknown-node-in-flow 'unknown node "ghost" in "to"'
expect self-flow 'a flow cannot join a node to itself'
expect entering-initial 'nothing enters an initial'
expect leaving-final 'nothing leaves a final'
expect decision-without-guard 'every flow out of a decision carries a guard'
expect merge-one-in 'a merge has at least two incoming flows and one outgoing one'
expect fork-one-out 'a fork has one incoming flow and at least two outgoing ones'
expect participants-wrong-type 'node "x": participants is required for an interaction'

# the fixtures that the renderer checks rely on: every node kind with a guard, the three message kinds, a ref
# beside an inline interaction, and the largest inline interaction (six participants, eight messages)
python3 -I - "$FIX/valid" <<'PY' || fail "tests/fixtures/uml-interaction-overview-diagram/valid" "a fixture the renderer checks rely on lacks its feature (every node kind, a guard, the three message kinds, a ref and an inline interaction, six participants with eight messages)"
import json, os, sys
d = sys.argv[1]
load = lambda n: json.load(open(os.path.join(d, n + ".overview.uml.json")))
e = load("every-feature")
kinds = {n["kind"] for n in e["nodes"]}
ok = kinds >= {"ref", "interaction", "initial", "final", "flowFinal", "decision", "merge", "fork", "join"}
ok = ok and any(f.get("guard") for f in e["flows"])
mk = {m.get("kind", "sync") for n in e["nodes"] for m in n.get("messages", [])}
ok = ok and mk == {"sync", "async", "reply"}
big = [n for n in load("largest-interaction")["nodes"] if n["kind"] == "interaction"][0]
ok = ok and len(big["participants"]) == 6 and len(big["messages"]) == 8
sys.exit(0 if ok else 1)
PY

# the complete example in the type's reference is a valid model
example_is_valid skills/uml/references/interaction-overview-diagram.md

finish test-uml-interaction-overview-diagram-model
