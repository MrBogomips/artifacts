#!/usr/bin/env bash
# The agile board: the validator accepts every valid fixture and the example of its reference and rejects
# each invalid fixture with its message; the Python tests (validator, page, read_back.py) and, when node is
# on PATH, the JavaScript ones (estimation and planning, the edits of a page) pass.
set -u
. "$(dirname "$0")/lib.sh"
model_suite agile-board agile-board .board.json

expect unknown-epic '"epic" names epic "E9", which does not exist'
expect duplicate-id 'id "1" is used twice'
expect unreal-date '"start" is not a real date: 2027-02-30'
expect sprint-backwards 'the sprint ends before it starts'
expect unknown-status '"status" must be one of todo, active, done, risk, blocked'
expect auto-with-points '"planning" auto needs "unit" gg'
expect self-dependency 'the item depends on itself'
expect unknown-person '"assignee" names person "zz", which does not exist'
expect bad-availability '"availability" must be a number from 0 to 1'
expect no-title '"title" is required'
expect unknown-language '"lang" must be one of it, en'
expect no-sprints '"sprints" must not be empty'
expect negative-estimate '"estimate" must be a number, zero or more'
expect bad-link '"sourceLink" must be an http(s) URL'
expect markup-in-text 'contains markup'

example_is_valid skills/agile-board/references/model.md

out=$(cd "$ROOT" && python3 -I -m unittest discover -s tests/py -p 'test_agile*.py' 2>&1) \
    || fail "tests/py" "the Python tests of the agile board failed: $out"

# the shared editing: the cases of tests/fixtures/edits on read_back.py (tests/js/test-edit.mjs runs them on the page)
out=$(cd "$ROOT" && python3 -I -m unittest discover -s tests/py -p 'test_edits.py' 2>&1) \
    || fail "tests/py" "the Python tests of the shared editing failed: $out"

if command -v node >/dev/null 2>&1; then
    out=$(cd "$ROOT" && node --test tests/js/test-agile-board*.mjs tests/js/test-edit.mjs 2>&1) || fail "tests/js" "the JavaScript tests failed: $out"
else
    echo "test-agile-board: node is not on PATH, the JavaScript tests were skipped" >&2
fi

finish test-agile-board
