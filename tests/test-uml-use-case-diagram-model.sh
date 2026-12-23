#!/usr/bin/env bash
# UML use case diagram model validation: every valid fixture passes, every invalid fixture fails with
# its message, and the complete example in the type's reference is a valid model.
set -u
. "$(dirname "$0")/lib.sh"
model_suite uml uml-use-case-diagram .usecase.uml.json

expect duplicate-id-actor-use-case 'duplicate id "order" (an actor and a use case share it'
expect unknown-notation 'actor "a": notation "icon" is not allowed; use one of: figure, box'
expect duplicate-extension-point 'use case "u": duplicate extension point "payment"'
expect unknown-subject 'use case "u": unknown subject "ghost"'
expect actor-with-subject 'actor "a": an actor stands outside every subject'
expect association-between-use-cases 'relationships[0] (pay -> ship): an association joins an actor and a use case'
expect include-actor-use-case 'relationships[0] (a -> u): an include joins two use cases'
expect unknown-extension-point 'relationships[0] (disc -> order): unknown extension point "delivery"'
expect include-cycle 'include cycle a1 -> b1 -> a1'
expect generalization-cycle 'generalization cycle p -> q -> p'
expect self-relationship 'an element cannot be joined to itself'
expect invalid-multiplicity 'toMultiplicity "many" is not allowed'
expect seventeen-subjects '17 subjects, at most 16 are allowed'
expect seventeen-subjects 'merge subjects or split the diagram'
expect position-field 'use case "u": unknown field "x"'
expect position-field 'use case "u": unknown field "y"'
expect position-field 'use case "u": unknown field "position"'
expect position-field 'use case "u": unknown field "style"'

# the fixtures that the renderer checks rely on: every relationship kind with a condition and an extension
# point, a box actor and an abstract actor with stereotypes, two subjects with a use case outside, six subjects
python3 -I - "$FIX/valid" <<'PY' || fail "tests/fixtures/uml-use-case-diagram/valid" "a fixture the renderer checks rely on lacks its feature (every kind with condition and extension point, box and abstract actors with stereotypes, two subjects and an outsider, six subjects)"
import json, os, sys
d = sys.argv[1]
load = lambda n: json.load(open(os.path.join(d, n + ".usecase.uml.json")))
e = load("every-kind")
kinds = {r["kind"] for r in e["relationships"]}
ok = kinds == {"association", "include", "extend", "generalization"}
ok = ok and any(r.get("condition") and r.get("extensionPoint") for r in e["relationships"])
ok = ok and any(u.get("extensionPoints") for u in e["useCases"])
b = load("box-and-abstract-actors")["actors"]
ok = ok and any(a.get("notation") == "box" for a in b) and any(a.get("abstract") for a in b) and any(a.get("stereotypes") for a in b)
t = load("two-subjects-outsider")
ok = ok and len(t["subjects"]) == 2 and any("subject" not in u for u in t["useCases"])
ok = ok and len(load("six-subjects")["subjects"]) == 6
sys.exit(0 if ok else 1)
PY

# the complete example in the type's reference is a valid model
example_is_valid skills/uml/references/use-case-diagram.md

finish test-uml-use-case-diagram-model
