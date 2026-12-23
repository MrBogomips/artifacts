#!/usr/bin/env bash
# UML deployment diagram model validation: every valid fixture passes, every invalid fixture fails with
# its message, and the complete example in the type's reference is a valid model.
set -u
. "$(dirname "$0")/lib.sh"
model_suite uml uml-deployment-diagram .deployment.uml.json

expect no-nodes 'nodes: at least one node is required'
expect node-a-list "unknown node \"['n']\""
expect position-field 'node "a": unknown field "x"'
expect position-field 'node "a": unknown field "position"'
expect position-field 'node "a": unknown field "style"'
expect duplicate-id 'duplicate id "a" (nodes, artifacts, components and specifications share one namespace)'
expect unknown-kind 'node "a": kind "cloud" is not allowed; use one of: node, device, environment'
expect unknown-parent 'node "a": unknown parent "ghost"'
expect nesting-cycle 'nodes: nesting cycle a -> b -> a'
expect seventeen-containers '17 nodes hold nodes or artifacts, at most 16 are allowed'
expect seventeen-containers 'merge nodes or split the diagram'
expect artifact-unknown-node 'artifact "x": unknown node "ghost"'
expect artifact-unknown-component 'artifact "x": unknown component "ghost" in manifests'
expect path-unknown-node 'unknown node "ghost" in "to"'
expect path-between-artifact 'unknown node "x" in "to" (a communication path joins nodes)'
expect path-self 'a node cannot be joined to itself'
expect invalid-multiplicity 'toMultiplicity "many" is not allowed'
expect dependency-unknown-element 'unknown element "ghost" in "to"'
expect spec-unknown-artifact 'specification "s": unknown artifact "a"'
expect duplicate-property 'specification "s": duplicate property "k"'
expect spec-without-properties 'specification "s": properties is required'
expect markup-in-name 'contains markup; write plain text only'

# the fixtures that the renderer checks rely on: every node kind, nesting, an artifact that manifests a
# component, a path with protocol and multiplicities, a dependency and a specification
python3 -I - "$FIX/valid" <<'PY' || fail "tests/fixtures/uml-deployment-diagram/valid" "a fixture the renderer checks rely on lacks its feature (every node kind, nesting, a manifest, a path with protocol and multiplicities, a dependency, a specification)"
import json, os, sys
m = json.load(open(os.path.join(sys.argv[1], "every-feature.deployment.uml.json")))
ok = {n.get("kind", "node") for n in m["nodes"]} == {"node", "device", "environment"}
ok = ok and any(n.get("parent") for n in m["nodes"]) and any(a.get("manifests") for a in m["artifacts"])
ok = ok and any(r.get("protocol") and r.get("fromMultiplicity") for r in m["paths"])
ok = ok and m["dependencies"] and m["specifications"]
sys.exit(0 if ok else 1)
PY

# the complete example in the type's reference is a valid model
example_is_valid skills/uml/references/deployment-diagram.md

finish test-uml-deployment-diagram-model
