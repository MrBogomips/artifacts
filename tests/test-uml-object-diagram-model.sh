#!/usr/bin/env bash
# UML object diagram model validation: every valid fixture passes, every invalid fixture fails with
# its message, and the complete example in the type's reference is a valid model.
set -u
. "$(dirname "$0")/lib.sh"
model_suite uml uml-object-diagram .object.uml.json

expect duplicate-id 'duplicate object id "loan1"'
expect unknown-object-in-link 'links[0] (a -> ghost): unknown object "ghost" in "to"'
expect literal-with-slots 'object "s": an enumeration literal has no slots'
expect duplicate-slot 'object "a": duplicate slot "due"'
expect link-multiplicity 'a link joins exactly two instances'
expect seventeen-packages '17 packages, at most 16 are allowed'
expect seventeen-packages 'merge packages or split the diagram'
expect position-field 'object "a": unknown field "x"'
expect position-field 'object "a": unknown field "y"'
expect position-field 'object "a": unknown field "position"'
expect position-field 'object "a": unknown field "style"'

# the fixtures that the renderer checks rely on
python3 -I - "$FIX/valid" <<'PY' || fail "tests/fixtures/uml-object-diagram/valid" "a fixture the renderer checks rely on lacks its feature (anonymous, literal, outside object, self link, no packages)"
import json, sys, os
d = sys.argv[1]
load = lambda n: json.load(open(os.path.join(d, n + ".object.uml.json")))
a = load("anonymous-and-literal"); o = a["objects"]
ok = any("name" not in x and "literal" not in x for x in o) and any("literal" in x for x in o)
p = load("packages-with-outsider")
ok = ok and p["packages"] and any("package" not in x for x in p["objects"])
s = load("self-link")
ok = ok and any(l["from"] == l["to"] for l in s["links"])
n = load("no-packages")
ok = ok and "packages" not in n
sys.exit(0 if ok else 1)
PY

# the complete example in the type's reference is a valid model
example_is_valid skills/uml/references/object-diagram.md

finish test-uml-object-diagram-model
