#!/usr/bin/env bash
# Runs every structural test (tests/validate-*.sh and tests/test-*.sh), at most JOBS at once, and, when
# `claude` is on PATH, `claude plugin validate . --strict`. Each test's output is printed whole, in name
# order. Needs bash, jq and python3. Exits non-zero if any fails.
set -u

TESTS_DIR="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$TESTS_DIR/.." && pwd)"
JOBS=6
failed=0
ran=0
LOGS=$(mktemp -d "${TMPDIR:-/tmp}/artifacts-tests.XXXXXX") || exit 2
trap 'rm -rf "$LOGS"' EXIT

for tool in jq python3; do
    command -v "$tool" >/dev/null 2>&1 || { echo "tests: $tool is required" >&2; exit 2; }
done

run() { # run <label> <command...>
    local label="$1"; shift
    ran=$((ran + 1))
    echo "--- $label"
    if "$@"; then
        :
    else
        echo "--- FAILED: $label"
        failed=$((failed + 1))
    fi
}

# run the scripts in parallel, each into its own log and exit status file (bash 3.2 has no `wait -n`)
scripts=()
for script in "$TESTS_DIR"/validate-*.sh "$TESTS_DIR"/test-*.sh; do
    [ -f "$script" ] && scripts+=("$script")
done
printf '%s\0' "${scripts[@]}" | xargs -0 -n 1 -P "$JOBS" bash -c \
    'log="$0/$(basename "$1")"; bash "$1" >"$log.out" 2>&1; echo $? >"$log.rc"' "$LOGS"

report() { # report <script>: its output whole; fails as the script did, or when it left no status
    local log="$LOGS/$(basename "$1")"
    cat "$log.out" 2>/dev/null
    [ "$(cat "$log.rc" 2>/dev/null)" = 0 ]
}

for script in "${scripts[@]}"; do
    run "$(basename "$script")" report "$script"
done

# `claude plugin validate --strict` on the plugin as installed: a copy of the repository without the
# development files. Validated in place, the repository's own AGENTS.md (development guidance, not
# shipped) is reported as a warning, which --strict turns into a failure.
validate_plugin() {
    local stage rc entry
    stage=$(mktemp -d "${TMPDIR:-/tmp}/artifacts-plugin.XXXXXX") || return 1
    for entry in .claude-plugin shared skills tests evals README.md LICENSE; do
        [ -e "$ROOT/$entry" ] && cp -R "$ROOT/$entry" "$stage/"
    done
    rm -rf "$stage/evals/results"
    (cd "$stage" && claude plugin validate . --strict)
    rc=$?
    rm -rf "$stage"
    return $rc
}

if command -v claude >/dev/null 2>&1; then
    run "claude plugin validate --strict (installed content)" validate_plugin
else
    echo "--- skipped: claude plugin validate (claude not on PATH)"
fi

echo
if [ "$failed" -gt 0 ]; then
    echo "$failed of $ran check(s) failed"
    exit 1
fi
echo "all $ran check(s) passed"
