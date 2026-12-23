#!/usr/bin/env bash
# UML package diagram model validation: every valid fixture passes, every invalid fixture fails with
# its message, and the complete example in the type's reference is a valid model.
set -u
. "$(dirname "$0")/lib.sh"
model_suite uml uml-package-diagram .package.uml.json

expect nesting-cycle 'nesting cycle a -> b -> a'
expect unknown-parent 'package "a": unknown parent "ghost"'
expect seventeen-packages '17 packages, at most 16 are allowed'
expect seventeen-packages 'merge packages or split the diagram'
expect unknown-dependency-kind 'kind "include" is not allowed; use one of: import, access, merge, dependency'
expect dependency-on-containing-package 'dependencies[0] (domain.ordering -> domain): a package cannot depend on a package that contains it'
expect self-dependency 'a package cannot depend on itself'
expect duplicate-member 'package "a": duplicate member "Order"'
expect position-field 'package "a": unknown field "x"'
expect position-field 'package "a": unknown field "y"'
expect position-field 'package "a": unknown field "position"'
expect position-field 'package "a": unknown field "style"'

# the fixtures that the renderer checks rely on: nesting three levels deep, every kind, seven packages, a package that holds packages and has members
python3 -I - "$FIX/valid" <<'PY' || fail "tests/fixtures/uml-package-diagram/valid" "a fixture the renderer checks rely on lacks its feature (three levels, every dependency kind, seven packages, stereotypes and members, a container with members)"
import json, os, sys
d = sys.argv[1]
load = lambda n: json.load(open(os.path.join(d, n + ".package.uml.json")))
def depth(p, parents):
    n = 1
    while parents.get(p):
        p = parents[p]; n += 1
    return n
n = load("nested-three-levels")
parents = {p["id"]: p.get("parent") for p in n["packages"]}
ok = max(depth(p, parents) for p in parents) == 3
k = {x["kind"] for x in load("every-dependency-kind")["dependencies"]}
ok = ok and k == {"import", "access", "merge", "dependency"}
ok = ok and len(load("seven-packages")["packages"]) == 7
s = load("stereotypes-and-members")["packages"]
ok = ok and any(p.get("stereotypes") for p in s) and any(p.get("members") for p in s)
c = load("containers-with-members")["packages"]
holders = {p.get("parent") for p in c}
ok = ok and any(p["id"] in holders and p.get("members") for p in c)
sys.exit(0 if ok else 1)
PY

# the complete example in the type's reference is a valid model
example_is_valid skills/uml/references/package-diagram.md

finish test-uml-package-diagram-model
