#!/usr/bin/env bash
# The risk board: the validator accepts every valid fixture and the example of its reference and rejects
# each invalid fixture with its message; the Python tests (validator, parity, page, read_back.py) and, when
# node is on PATH, the JavaScript ones (the same parity cases, what the page accepts) pass.
set -u
. "$(dirname "$0")/lib.sh"
model_suite risk-board risk-board .risks.json

expect no-title '"title" is required'
expect out-of-scale '"impact" must be a whole number from 1 to 5'
expect no-probability '"probability" is required'
expect wrong-strategy '"strategy" of this type must be one of avoid, mitigate'
expect unknown-status '"status" must be one of open, occurred, closed'
expect unknown-type '"type" must be one of threat, opportunity'
expect duplicate-id 'id "R-001" is used twice'
expect unreal-date '"review" is not a real date: 2027-02-30'
expect unknown-category '"category" names category "b", which does not exist'
expect bad-scale '"scale" must be a whole number from 3 to 10'
expect levels-reversed 'medium (20) must be lower than high (10)'
expect long-response '"response" is longer than 2000 characters'
expect long-statement '"risk" is longer than 2000 characters'
expect markup-in-text 'contains markup'
expect no-risks '"risks" is required'

example_is_valid skills/risk-board/references/model.md

out=$(cd "$ROOT" && python3 -I -m unittest discover -s tests/py -p 'test_risk_board*.py' 2>&1) \
    || fail "tests/py" "the Python tests of the risk board failed: $out"

if command -v node >/dev/null 2>&1; then
    out=$(cd "$ROOT" && node --test tests/js/test-risk-board*.mjs 2>&1) || fail "tests/js" "the JavaScript tests failed: $out"
else
    echo "test-risk-board: node is not on PATH, the JavaScript tests were skipped" >&2
fi

finish test-risk-board
