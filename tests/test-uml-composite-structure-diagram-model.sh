#!/usr/bin/env bash
# UML composite structure diagram model validation: every valid fixture passes, every invalid fixture fails
# with its message, and the complete example in the type's reference is a valid model.
set -u
. "$(dirname "$0")/lib.sh"
model_suite uml uml-composite-structure-diagram .composite.uml.json

expect no-classifier 'classifier: required'
expect classifier-without-name 'classifier: name is required'
expect no-parts 'parts: at least one part is required'
expect position-field 'part "a": unknown field "x"'
expect position-field 'part "a": unknown field "position"'
expect position-field 'part "a": unknown field "style"'
expect self-as-part-id 'the id "self" names the classifier'
expect duplicate-part 'duplicate part id "a"'
expect dotted-id 'id must not contain a dot'
expect unknown-parent 'part "n": unknown parent "ghost"'
expect nesting-cycle 'parts: nesting cycle a -> n -> a'
expect invalid-multiplicity 'multiplicity "many" is not allowed'
expect unknown-interface 'unknown interface "ghost" in provides'
expect port-two-interfaces 'a port carries one interface'
expect unknown-kind 'kind "flow" is not allowed; use one of: connector, assembly, delegation'
expect unknown-end '"to" names the unknown part "ghost"'
expect unknown-port 'names the unknown port "ghost"'
expect classifier-itself 'names the classifier itself'
expect self-connector 'a part cannot be joined to itself'
expect connector-on-classifier-port 'a port of the classifier is joined to a part by a delegation'
expect interface-on-plain-connector 'interface is allowed only on an assembly'
expect multiplicity-on-assembly 'toMultiplicity is allowed only on a plain connector'
expect connector-bad-multiplicity 'toMultiplicity "x" is not allowed'
expect assembly-not-requiring 'does not require "i"'
expect assembly-not-providing 'does not provide "i"'
expect delegation-outside 'a delegation joins a port of the classifier'
expect delegation-provided-outward 'the port provides an interface, so the delegation runs inward, from the port to the part'
expect delegation-required-inward 'the port requires an interface, so the delegation runs outward, from the part to the port'
expect collaboration-without-bindings 'bindings is required'
expect binding-unknown-part 'unknown part "ghost"'
expect collaboration-duplicate-id 'duplicate id "a" (parts and collaborations share one namespace)'
expect markup-in-name 'contains markup; write plain text only'

# the fixtures that the renderer checks rely on: a port of the classifier with a delegation, an assembly, a
# plain connector with multiplicities, a multiplicity on a part, a nested part and a collaboration
python3 -I - "$FIX/valid" <<'PY' || fail "tests/fixtures/uml-composite-structure-diagram/valid" "a fixture the renderer checks rely on lacks its feature (a delegation from a port of the classifier, an assembly, a connector with multiplicities, a part multiplicity, a nested part, a collaboration)"
import json, os, sys
d = sys.argv[1]
m = json.load(open(os.path.join(d, "every-feature.composite.uml.json")))
kinds = {c.get("kind", "connector") for c in m["connectors"]}
ok = kinds == {"connector", "assembly", "delegation"} and m["classifier"].get("ports") and m["collaborations"]
ok = ok and any(p.get("multiplicity") for p in m["parts"]) and any(c.get("fromMultiplicity") for c in m["connectors"])
n = json.load(open(os.path.join(d, "nested.composite.uml.json")))
ok = ok and any(p.get("parent") for p in n["parts"])
sys.exit(0 if ok else 1)
PY

# the complete example in the type's reference is a valid model
example_is_valid skills/uml/references/composite-structure-diagram.md

finish test-uml-composite-structure-diagram-model
