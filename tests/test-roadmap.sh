#!/usr/bin/env bash
# The roadmap: the validator accepts every valid and parity fixture and the example of its reference and
# rejects each invalid fixture with its message; the Python tests (parity cases, page, read_back.py) and, when
# node is on PATH, the JavaScript ones (the arithmetic of the bars, the steps, the parity cases) pass.
set -u
. "$(dirname "$0")/lib.sh"
model_suite roadmap roadmap .roadmap.json

expect end-before-start '"end" is before "start"'
expect unknown-lane 'names lane "app", which does not exist'
expect no-lane '"lane" is required'
expect duplicate-id 'id "a" is used twice'
expect no-title '"title" is required'
expect items-missing '"items" is required and must be a list'
expect no-lanes '"lanes" is required'
expect unreal-date '"start" is not a real date: 2026-02-30'
expect unknown-status '"status" must be one of planned, active, done, risk, late'
expect unknown-snap '"snap" must be one of day, week, month'
expect period-backwards 'meta: "end" is before "start"'
expect milestone-no-date '"date" is required'
expect milestone-unknown-lane 'names lane "x", which does not exist'
expect markup-in-text 'contains markup'
expect unknown-language '"lang" must be one of it, en'
expect empty-name '"name" must be a non-empty string'

example_is_valid skills/roadmap/references/model.md

out=$(cd "$ROOT" && python3 -I -m unittest discover -s tests/py -p 'test_roadmap*.py' 2>&1) \
    || fail "tests/py" "the Python tests of the roadmap failed: $out"

if command -v node >/dev/null 2>&1; then
    out=$(cd "$ROOT" && node --test tests/js/test-roadmap*.mjs 2>&1) || fail "tests/js" "the JavaScript tests of the roadmap failed: $out"
else
    echo "test-roadmap: node is not on PATH, the JavaScript tests were skipped" >&2
fi

finish test-roadmap
