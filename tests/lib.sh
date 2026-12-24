#!/usr/bin/env bash
# Shared helpers for the structural tests. Source it; do not run it.
# Output convention: one "file: problem" line per failure.

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PLUGIN="$ROOT/plugins/artifacts"   # what an installation receives
FAILURES=0

fail() { # fail <file> <problem>
    printf '%s: %s\n' "$1" "$2"
    FAILURES=$((FAILURES + 1))
}

finish() { # finish <name>
    if [ "$FAILURES" -gt 0 ]; then
        printf '%s: %d problem(s)\n' "$1" "$FAILURES" >&2
        exit 1
    fi
    printf '%s: ok\n' "$1"
}

need() { # need <tool>
    command -v "$1" >/dev/null 2>&1 || { printf 'tests: %s is required\n' "$1" >&2; exit 2; }
}

# Model validator tests. model_suite sets VALIDATOR, FIX and SUFFIX and accepts every valid fixture;
# expect then checks one invalid fixture, example_is_valid the example of the type's reference.
model_suite() { # model_suite <skill> <type> <model suffix>
    need python3
    VALIDATOR="$PLUGIN/skills/$1/scripts/$(printf '%s' "$2" | tr - _)_model.py"
    FIX="$ROOT/tests/fixtures/$2"
    SUFFIX="$3"
    local f out
    for f in "$FIX"/valid/*"$SUFFIX"; do
        out=$(python3 -I "$VALIDATOR" "$f" 2>&1) || fail "${f#"$ROOT"/}" "valid fixture rejected: $out"
    done
}

expect() { # expect <fixture name> <expected message substring>
    local f="$FIX/invalid/$1$SUFFIX" out
    [ -f "$f" ] || { fail "${f#"$ROOT"/}" "missing fixture"; return; }
    out=$(python3 -I "$VALIDATOR" "$f" 2>&1)
    if [ $? -eq 0 ]; then
        fail "${f#"$ROOT"/}" "invalid fixture accepted"
    elif ! printf '%s' "$out" | grep -qF -- "$2"; then
        fail "${f#"$ROOT"/}" "message lacks \"$2\": $out"
    fi
}

# the first ```json block under "## Example" of a reference is a valid model
example_is_valid() { # example_is_valid <reference, relative to the plugin>
    local ex out
    ex=$(mktemp "${TMPDIR:-/tmp}/artifacts-example.XXXXXX")
    awk '/^## Example/ {s=1} s && /^```json/ {j=1; next} j && /^```/ {exit} j {print}' "$PLUGIN/$1" > "$ex"
    [ -s "$ex" ] || fail "$1" "no json example found under \"## Example\""
    out=$(python3 -I "$VALIDATOR" "$ex" 2>&1) || fail "$1" "the example is not valid: $out"
    rm -f "$ex"
}
