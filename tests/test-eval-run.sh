#!/usr/bin/env bash
# evals/run.sh without a session: in a scratch repository, with a stand-in for claude. The eval tool must
# be given the plugin with the cases of the requested type and nothing of the others, and the temporary
# copy must be gone at the end, also when the tool fails.
set -u
. "$(dirname "$0")/lib.sh"

TMP=$(mktemp -d "${TMPDIR:-/tmp}/artifacts-run.XXXXXX")
trap 'rm -rf "$TMP"' EXIT
mkdir -p "$TMP/repo/evals" "$TMP/repo/plugins" "$TMP/bin" "$TMP/tmp"
cp "$ROOT/evals/run.sh" "$TMP/repo/evals/"
cp -R "$ROOT/evals/erd" "$ROOT/evals/uml-class-diagram" "$TMP/repo/evals/"
cp -R "$PLUGIN" "$TMP/repo/plugins/artifacts"
printf 'print("report")\n' > "$TMP/repo/evals/kpi.py"
cat > "$TMP/bin/claude" <<'SH'
#!/usr/bin/env bash
# plugin eval <folder> ... --json <file>
printf '%s\n' "$*" > "$SEEN/args"
printf '%s\n' "$3" > "$SEEN/folder"
(cd "$3" && ls -A . && find evals -name prompt.md) | sort > "$SEEN/content"
[ -n "${EVAL_FAILS:-}" ] && exit 3
while [ $# -gt 0 ]; do [ "$1" = --json ] && printf '{}\n' > "$2"; shift; done
SH
chmod +x "$TMP/bin/claude"

evaluate() { SEEN="$TMP" TMPDIR="$TMP/tmp" PATH="$TMP/bin:$PATH" bash "$TMP/repo/evals/run.sh" erd >"$TMP/out" 2>&1; }

evaluate || fail "run.sh" "exit status $?: $(cat "$TMP/out")"
grep -q '^plugin eval .* --tag erd ' "$TMP/args" || fail "run.sh" "unexpected call: $(cat "$TMP/args")"
want=$(printf '%s\n' .claude-plugin LICENSE README.md evals evals/erd/complex/prompt.md evals/erd/easy/prompt.md evals/erd/medium/prompt.md shared skills | sort)
[ "$(cat "$TMP/content")" = "$want" ] || fail "run.sh:content" "the tool was given: $(tr '\n' ' ' < "$TMP/content")"
[ ! -e "$(cat "$TMP/folder")" ] || fail "run.sh:cleanup" "the copy of the plugin was left behind"
grep -q '^report$' "$TMP/out" || fail "run.sh" "no report: $(cat "$TMP/out")"

# a run is named by the second it starts in: without the first one's results, the second cannot read them
rm -rf "$TMP/repo/evals/results"
export EVAL_FAILS=1
evaluate; [ $? = 2 ] || fail "run.sh:failure" "a failed evaluation did not exit 2"
[ ! -e "$(cat "$TMP/folder")" ] || fail "run.sh:cleanup" "the copy was left behind by a failed evaluation"

finish test-eval-run
