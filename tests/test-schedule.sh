#!/usr/bin/env bash
# The schedule: the validator accepts every valid and parity fixture and the example of its reference and
# rejects each invalid fixture with its message; the Python tests (parity cases, page, read_back.py) and, when
# node is on PATH, the JavaScript ones (the same parity cases, the routes, the edits) pass.
set -u
. "$(dirname "$0")/lib.sh"
model_suite schedule schedule .schedule.json

expect cycle 'the dependencies form a cycle: C -> A -> B -> C'
expect unknown-predecessor 'predecessor "Z" does not exist'
expect self-dependency 'the activity depends on itself'
expect twice-predecessor 'predecessor "A" is named twice'
expect finish-before-start '"finish" is before "start"'
expect done-without-finish 'progress 100 needs the actual "start" and "finish"'
expect started-without-start 'progress above 0 needs the actual "start"'
expect milestone-progress "a milestone's \"progress\" is 0 or 100"
expect milestone-two-dates "a milestone's \"start\" and \"finish\" are the same day"
expect negative-duration '"duration" must be a whole number from 0 to 10000'
expect unknown-type '"type" must be one of FS, SS, FF'
expect unknown-phase '"phase" names phase "x", which does not exist'
expect duplicate-id 'id "A" is used twice'
expect no-title '"title" must be a non-empty string'
expect no-activities '"activities" must not be empty'
expect no-start '"start" is required when no activity has a start'
expect bad-workdays 'days of the week from 1 (Monday) to 7 (Sunday)'
expect day-off-backwards '"to" must not be before "from"'
expect baseline-backwards '"finish" is before "start"'
expect unreal-date '"deadline" is not a real date: 2026-02-30'
expect unknown-language '"lang" must be one of it, en'
expect markup-in-text 'contains markup'

example_is_valid skills/schedule/references/model.md

out=$(cd "$ROOT" && python3 -I -m unittest discover -s tests/py -p 'test_schedule*.py' 2>&1) \
    || fail "tests/py" "the Python tests of the schedule failed: $out"

if command -v node >/dev/null 2>&1; then
    out=$(cd "$ROOT" && node --test tests/js/test-schedule*.mjs 2>&1) || fail "tests/js" "the JavaScript tests of the schedule failed: $out"
else
    echo "test-schedule: node is not on PATH, the JavaScript tests were skipped" >&2
fi

finish test-schedule
