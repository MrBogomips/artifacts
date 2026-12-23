#!/usr/bin/env bash
# The status report: the validator accepts every valid fixture and the example of its reference and rejects
# each invalid fixture with its message; the Python tests (findings, parity cases, page) and, when node is
# on PATH, the JavaScript ones (the same parity cases) pass.
set -u
. "$(dirname "$0")/lib.sh"
model_suite status-report status-report .status.json

expect amber-without-reason 'dimensions[0] (scope): "reason" is required'
expect unknown-health '"health" must be one of'
expect decision-without-owner '"owner" is required'
expect decision-without-date '"by" is required'
expect duplicate-id 'id "N1" is used twice'
expect unreal-date '"to" is not a real date'
expect unreal-deadline '"deadline" is not a real date'
expect long-summary 'at most 5'
expect script-link '"link" must be an http(s) URL'
expect markup-in-text 'contains markup'
expect no-period '"period" is required'
expect incomplete-budget '"planned" is required'

example_is_valid skills/status-report/references/model.md

out=$(cd "$ROOT" && python3 -I -m unittest discover -s tests/py -p 'test_status_report*.py' 2>&1) \
    || fail "tests/py" "the Python tests of the status report failed: $out"

if command -v node >/dev/null 2>&1; then
    out=$(cd "$ROOT" && node --test tests/js/test-status-report*.mjs 2>&1) || fail "tests/js" "the JavaScript tests failed: $out"
else
    echo "test-status-report: node is not on PATH, the JavaScript tests were skipped" >&2
fi

finish test-status-report
