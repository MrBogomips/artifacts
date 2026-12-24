#!/usr/bin/env bash
# The conversion of a sequence diagram model into a communication diagram model: every valid sequence
# fixture converts into a model the communication validator accepts, what has no counterpart is reported,
# fragments become guards, iterations and concurrent branches, and nothing is written on an invalid input
# or over an existing output.
set -u
. "$(dirname "$0")/lib.sh"
need python3

CONVERT="$PLUGIN/skills/uml/scripts/from_sequence.py"
VALIDATOR="$PLUGIN/skills/uml/scripts/uml_communication_diagram_model.py"
SEQ="$ROOT/tests/fixtures/uml-sequence-diagram"
TMP=$(mktemp -d "${TMPDIR:-/tmp}/from-sequence.XXXXXX")
trap 'rm -rf "$TMP"' EXIT

for f in "$SEQ"/valid/*.sequence.uml.json; do
    name=$(basename "$f" .sequence.uml.json)
    out=$(python3 -I "$CONVERT" "$f" --out "$TMP/$name.communication.uml.json" 2>&1) || { fail "${f#"$ROOT"/}" "conversion failed: $out"; continue; }
    v=$(python3 -I "$VALIDATOR" "$TMP/$name.communication.uml.json" 2>&1) || fail "${f#"$ROOT"/}" "the converted model is not valid: $v"
done

# every-feature reports the elements the communication diagram cannot draw
out=$(python3 -I "$CONVERT" "$SEQ/valid/every-feature.sequence.uml.json" --out "$TMP/feature.communication.uml.json" 2>&1)
for what in ': note' ': state invariant' ': ref "' ': destroy' ': found message "' ': lost message "' 'interaction "Send receipt" is not converted'; do
    printf '%s' "$out" | grep -qF -- "$what" || fail "tests/fixtures/uml-sequence-diagram/valid/every-feature.sequence.uml.json" "the report lacks \"$what\": $out"
done
printf '%s' "$out" | grep -qE '^  Checkout > steps\[[0-9]+\]' || fail "from_sequence.py" "a dropped element does not name its path in the sequence model: $out"

# every-operator-nested: the guards, iterations and concurrent branches
python3 -I - "$TMP/every-operator-nested.communication.uml.json" <<'PY' || fail "tests/fixtures/uml-sequence-diagram/valid/every-operator-nested.sequence.uml.json" "the converted fragments are not the expected guards and concurrent branches"
import json, sys
m = json.load(open(sys.argv[1]))["messages"]
load, par, abort = m
ok = load["message"] == "load" and load["guard"] == "cache miss" and "iteration" not in load   # the innermost fragment wins
ok = ok and [b["message"] for b in par["concurrent"]] == ["left", "right"]
ok = ok and all(b["guard"] == "otherwise" and b["kind"] == "async" for b in par["concurrent"])
ok = ok and abort["message"] == "abort" and abort["guard"] == "timeout" and abort["reply"] is True
sys.exit(0 if ok else 1)
PY

# a loop becomes an iteration, a create an async message
python3 -I - "$TMP" "$CONVERT" <<'PY' || fail "from_sequence.py" "a loop does not become an iteration, or a create an async message"
import json, os, subprocess, sys
tmp, convert = sys.argv[1:3]
seq = {"title": "t",
       "participants": [{"name": "A", "kind": "lifeline"}, {"name": "B", "kind": "lifeline"}, {"name": "C", "kind": "lifeline"}],
       "interactions": [{"name": "main", "steps": [
           {"fragment": "loop", "operands": [{"guard": "each line", "steps": [{"message": "m", "kind": "sync", "from": "A", "to": "B"}]}]},
           {"fragment": "loop", "operands": [{"steps": [{"message": "n", "kind": "sync", "from": "A", "to": "B"}]}]},
           {"message": "new", "kind": "create", "from": "A", "to": "C"}]}]}
src = os.path.join(tmp, "loop.sequence.uml.json")
json.dump(seq, open(src, "w"))
subprocess.run([sys.executable, "-I", convert, src], check=True, capture_output=True)
m = json.load(open(os.path.join(tmp, "loop.communication.uml.json")))["messages"]
sys.exit(0 if m[0]["iteration"] == "each line" and m[1]["iteration"] == "" and m[2]["kind"] == "async" else 1)
PY

# an invalid sequence model writes nothing and exits 1 with the sequence validator's errors
bad="$SEQ/invalid/unknown-participant.sequence.uml.json"
out=$(python3 -I "$CONVERT" "$bad" --out "$TMP/bad.communication.uml.json" 2>&1)
status=$?
[ "$status" -eq 1 ] || fail "${bad#"$ROOT"/}" "exit status $status, expected 1"
[ ! -e "$TMP/bad.communication.uml.json" ] || fail "${bad#"$ROOT"/}" "an output was written for an invalid sequence model"
printf '%s' "$out" | grep -qF 'is not a participant of the model' || fail "${bad#"$ROOT"/}" "the sequence validator's error is not printed: $out"

# an existing output is kept without --force and replaced with it
printf 'keep' > "$TMP/keep.communication.uml.json"
python3 -I "$CONVERT" "$SEQ/valid/call-chain.sequence.uml.json" --out "$TMP/keep.communication.uml.json" >/dev/null 2>&1
status=$?
[ "$status" -eq 1 ] && [ "$(cat "$TMP/keep.communication.uml.json")" = "keep" ] || fail "from_sequence.py" "an existing output was not kept (status $status)"
python3 -I "$CONVERT" "$SEQ/valid/call-chain.sequence.uml.json" --out "$TMP/keep.communication.uml.json" --force >/dev/null 2>&1 \
    && python3 -I "$VALIDATOR" "$TMP/keep.communication.uml.json" >/dev/null 2>&1 || fail "from_sequence.py" "--force did not replace the existing output"

# the default output sits next to the input; an unknown interaction exits 1
cp "$SEQ/valid/two-interactions-ref.sequence.uml.json" "$TMP/two.sequence.uml.json"
python3 -I "$CONVERT" "$TMP/two.sequence.uml.json" >/dev/null 2>&1 && [ -f "$TMP/two.communication.uml.json" ] || fail "from_sequence.py" "the default output is not <name>.communication.uml.json next to the input"
python3 -I "$CONVERT" "$TMP/two.sequence.uml.json" --interaction nowhere --out "$TMP/nowhere.json" >/dev/null 2>&1
[ $? -eq 1 ] && [ ! -e "$TMP/nowhere.json" ] || fail "from_sequence.py" "an unknown --interaction did not exit 1 without writing"

finish test-uml-communication-from-sequence
