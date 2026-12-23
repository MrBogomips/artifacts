#!/usr/bin/env bash
# UML component diagram model validation: every valid fixture passes, every invalid fixture fails with
# its message, and the complete example in the type's reference is a valid model.
set -u
. "$(dirname "$0")/lib.sh"
model_suite uml uml-component-diagram .component.uml.json

expect no-components 'components: at least one component is required'
expect position-field 'component "a": unknown field "x"'
expect position-field 'component "a": unknown field "position"'
expect position-field 'component "a": unknown field "style"'
expect duplicate-component-id 'duplicate component id "a"'
expect dotted-id 'component "x.y": id must not contain a dot'
expect unknown-parent 'component "a": unknown parent "ghost"'
expect nesting-cycle 'components: nesting cycle a -> b -> a'
expect seventeen-containers '17 components hold other components, at most 16 are allowed'
expect seventeen-containers 'merge containers or split the diagram'
expect duplicate-port 'component "b", port "p": duplicate port id'
expect two-interfaces-on-port 'a port carries one interface; give each interface its own port'
expect unknown-interface 'component "a": unknown interface "ghost" in requires'
expect duplicate-interface 'duplicate interface id "i"'
expect unknown-connector-kind 'kind "usage" is not allowed; use one of: assembly, delegation, dependency, realization'
expect unknown-end '"to" names the unknown component "ghost"'
expect unknown-port '"to" names the unknown port "zz"'
expect self-connector 'a component cannot be joined to itself'
expect assembly-without-interface 'an assembly names the interface it joins'
expect assembly-not-required '"b" does not require "i"'
expect assembly-not-provided '"outer" does not provide "i"'
expect dependency-to-port 'a dependency joins components, not ports'
expect delegation-provided-outward 'the port provides an interface, so the delegation runs inward, from the port to the part'
expect delegation-required-inward 'the port requires an interface, so the delegation runs outward, from the part to the port'
expect delegation-not-inner 'a delegation joins a port of a container and a part inside it'
expect interface-on-dependency 'interface is allowed only on an assembly'
expect markup-in-name 'contains markup; write plain text only'

# the fixtures that the renderer checks rely on: every connector kind, a port that provides and one that
# requires, a direct ball and socket, an artifact, a container with a port, a component outside it
python3 -I - "$FIX/valid" <<'PY' || fail "tests/fixtures/uml-component-diagram/valid" "a fixture the renderer checks rely on lacks its feature (every connector kind, ports that provide and require, direct interfaces, artifacts, a container and a component outside it)"
import json, os, sys
m = json.load(open(os.path.join(sys.argv[1], "every-feature.component.uml.json")))
comps = m["components"]
ok = {r["kind"] for r in m["connectors"]} == {"assembly", "delegation", "dependency", "realization"}
ports = [p for c in comps for p in c.get("ports", [])]
ok = ok and any(p.get("provides") for p in ports) and any(p.get("requires") for p in ports)
ok = ok and any(c.get("provides") for c in comps) and any(c.get("requires") for c in comps)
ok = ok and any(c.get("artifacts") for c in comps)
ok = ok and any(c.get("parent") for c in comps) and any("parent" not in c for c in comps)
sys.exit(0 if ok else 1)
PY

# the complete example in the type's reference is a valid model
example_is_valid skills/uml/references/component-diagram.md

finish test-uml-component-diagram-model
