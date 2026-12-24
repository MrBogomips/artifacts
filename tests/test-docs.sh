#!/usr/bin/env bash
# Documentation of capabilities and performance: `kpi.py doc --check` on the repository (the skills
# table and every Performance section match the adopted evaluations), the same check failing and
# naming the file on a temporary copy where a value was edited by hand or a block is missing, the
# adopted-evaluation rule (a baseline, pending or rework entry never counts), a validated type (documented
# as not measured, its anchor only when it names one), one table for a skill of several types, and the relative links of the READMEs.
set -u
. "$(dirname "$0")/lib.sh"
need python3

KPI="$ROOT/evals/kpi.py"
TMP=$(mktemp -d "${TMPDIR:-/tmp}/artifacts-docs.XXXXXX")
trap 'rm -rf "$TMP"' EXIT

# the repository itself
out=$(python3 -I "$KPI" doc --check 2>&1) || fail "docs" "kpi.py doc --check failed: $out"

# a scratch repository holding only what the generator reads
copy_repo() { # copy_repo <dir>
    mkdir -p "$1/evals" "$1/plugins/artifacts"
    cp "$PLUGIN/README.md" "$1/plugins/artifacts/README.md"
    cp -R "$PLUGIN/skills" "$1/plugins/artifacts/skills"
    for eval_dir in "$ROOT"/evals/*/; do
        [ -f "$eval_dir/RESULTS.md" ] && cp -R "${eval_dir%/}" "$1/evals/"
    done
}
check_in() { python3 -I "$KPI" doc --check --root "$1" 2>&1; }
# change the first percentage found after an optional marker, as a hand edit would
edit_first_pct() {
    python3 -I -c '
import re, sys
path, marker = sys.argv[1], sys.argv[2]
text = open(path).read()
start = text.index(marker) if marker else 0
m = re.compile(r"-?[0-9]+\.[0-9]%").search(text, start)
if not m:
    sys.exit("no percentage to edit in " + path)
edited = "0.0%" if m.group(0) != "0.0%" else "1.0%"
open(path, "w").write(text[:m.start()] + edited + text[m.end():])
' "$1" "${2:-}"
}

copy_repo "$TMP/ok"
check_in "$TMP/ok" >/dev/null || fail "docs:copy" "the untouched copy does not pass --check"

# a hand-edited Performance value
copy_repo "$TMP/edit"
edit_first_pct "$TMP/edit/plugins/artifacts/skills/erd/README.md" '<!-- performance:start -->'
out=$(check_in "$TMP/edit"); rc=$?
[ "$rc" = 1 ] || fail "docs:edited-value" "exit status $rc, expected 1"
printf '%s' "$out" | grep -q '^plugins/artifacts/skills/erd/README.md:' || fail "docs:edited-value" "the file is not named: $out"

# a hand-edited row of the skills table
copy_repo "$TMP/row"
edit_first_pct "$TMP/row/plugins/artifacts/README.md" ""
out=$(check_in "$TMP/row"); rc=$?
[ "$rc" = 1 ] || fail "docs:edited-row" "exit status $rc, expected 1"
printf '%s' "$out" | grep -q '^plugins/artifacts/README.md:' || fail "docs:edited-row" "the file is not named: $out"

# generating twice gives the same files
copy_repo "$TMP/gen"
python3 -I "$KPI" doc --root "$TMP/gen" >/dev/null 2>&1 || fail "docs:generate" "doc failed"
cp "$TMP/gen/plugins/artifacts/README.md" "$TMP/g1.md"; cp "$TMP/gen/plugins/artifacts/skills/erd/README.md" "$TMP/g1-erd.md"
python3 -I "$KPI" doc --root "$TMP/gen" >/dev/null 2>&1
cmp -s "$TMP/g1.md" "$TMP/gen/plugins/artifacts/README.md" && cmp -s "$TMP/g1-erd.md" "$TMP/gen/plugins/artifacts/skills/erd/README.md" \
    || fail "docs:determinism" "two runs give different files"
cmp -s "$PLUGIN/skills/erd/README.md" "$TMP/gen/plugins/artifacts/skills/erd/README.md" || fail "docs:determinism" "the regenerated README differs from the committed one"

# missing markers: named, exit 2
copy_repo "$TMP/nomark"
grep -v 'performance:' "$TMP/nomark/plugins/artifacts/skills/erd/README.md" > "$TMP/nomark/x" && mv "$TMP/nomark/x" "$TMP/nomark/plugins/artifacts/skills/erd/README.md"
out=$(check_in "$TMP/nomark"); rc=$?
[ "$rc" = 2 ] || fail "docs:no-markers" "exit status $rc, expected 2"
printf '%s' "$out" | grep -q 'plugins/artifacts/skills/erd/README.md' || fail "docs:no-markers" "the file is not named: $out"

# only an `adopt` decision counts: the newest adopted entry is used, a later pending one is ignored,
# and with none adopted the skill has no row and no Performance section is required
copy_repo "$TMP/pending"
printf '\n## 2026-12-01: evaluation\n\nDecision: pending\n\nDeliverables: `evals/results/2026-12-01T00-00-00Z/` (ignored)\n' >> "$TMP/pending/evals/erd/RESULTS.md"
check_in "$TMP/pending" >/dev/null || fail "docs:pending" "a later pending entry changed the adopted evaluation"
copy_repo "$TMP/none"
sed 's/^Decision: adopt.*/Decision: rework (more cases)/' "$TMP/none/evals/erd/RESULTS.md" > "$TMP/none/x" && mv "$TMP/none/x" "$TMP/none/evals/erd/RESULTS.md"
out=$(check_in "$TMP/none"); rc=$?
[ "$rc" = 1 ] || fail "docs:no-adopted" "exit status $rc, expected 1 (the skills table must lose the row)"
printf '%s' "$out" | grep -q '^plugins/artifacts/README.md:' || fail "docs:no-adopted" "the skills table is not reported stale: $out"

# one README table for a skill of several types, one row per adopted type
table="$PLUGIN/skills/uml/README.md"
for type in class sequence object package use-case communication; do
    grep -q "^| \`uml-$type-diagram\` |" "$table" || fail "docs:type-table" "no row for uml-$type-diagram in skills/uml/README.md"
done
grep -q '^| `uml-class-diagram` |.*→.*| 0\.3\.0 | 2026-11-18 |$' "$table" || fail "docs:type-table" "the measured row lacks its figures, plugin version or date"
grep -q '^| `uml-object-diagram` | not measured |.*| 0\.5\.0 | validated 2026-11-19, derived from \[`uml-class-diagram`\](\.\./uml/README\.md) |$' "$table" \
    || fail "docs:type-table" "the validated row is not as expected"
grep -q '^| \[`uml-object-diagram`\](skills/uml/README\.md) | UML object diagram' "$PLUGIN/README.md" || fail "docs:row-per-type" "the skills table does not link a type to its skill"
row_summary=$(python3 -I -c 'import json,sys; print(json.load(open(sys.argv[1]))["summary"])' "$PLUGIN/skills/uml/assets/uml-object-diagram.json")
grep '^| \[`uml-object-diagram`\]' "$PLUGIN/README.md" | grep -qF "| $row_summary |" || fail "docs:summary" "the row's summary is not the type's metadata"

# a type validated on a sample page, not measured
add_validated() { # add_validated <dir> <skill> <type> [anchor]: a scratch type with a validation entry; a new skill gets its README
    local dir=$1 skill=$2 type=$3 anchor=${4:-} why=""
    mkdir -p "$dir/plugins/artifacts/skills/$skill/assets" "$dir/evals/$type/sample"
    : > "$dir/plugins/artifacts/skills/$skill/assets/$type.js"
    printf '{"summary": "A %s of things", "models": ".%s.json", "scripts": []}\n' "$type" "$type" > "$dir/plugins/artifacts/skills/$skill/assets/$type.json"
    [ -f "$dir/plugins/artifacts/skills/$skill/README.md" ] || printf '%s\n' "# $skill" '' '<!-- performance:start -->' '<!-- performance:end -->' > "$dir/plugins/artifacts/skills/$skill/README.md"
    [ -n "$anchor" ] && why="; derived from $anchor"
    {
        printf '# Evaluation results: %s\n\n## 2026-11-20: validation\n\n- Plugin version: 0.5.0\n' "$type"
        [ -n "$anchor" ] && printf -- '- Anchor: `%s`\n' "$anchor"
        printf -- '- Sample: `evals/%s/sample/x.json`\n\nDecision: adopt (validated, not measured%s) (2026-11-20). Fine.\n' "$type" "$why"
    } > "$dir/evals/$type/RESULTS.md"
}
generate() { python3 -I "$KPI" doc --root "$1" >/dev/null 2>&1 || fail "$2" "doc failed"; check_in "$1" >/dev/null || fail "$2" "--check fails right after generating"; }

# a new type of the uml skill: a row in its table and in the skills table
copy_repo "$TMP/derived"
add_validated "$TMP/derived" uml uml-timing-diagram uml-class-diagram
out=$(check_in "$TMP/derived"); rc=$?
[ "$rc" = 1 ] || fail "docs:derived-stale" "exit status $rc, expected 1 before the section is generated"
printf '%s' "$out" | grep -q '^plugins/artifacts/skills/uml/README.md:' || fail "docs:derived-stale" "the README is not named: $out"
printf '%s' "$out" | grep -q '^plugins/artifacts/README.md:' || fail "docs:derived-stale" "the skills table is not reported stale: $out"
generate "$TMP/derived" docs:derived-generate
perf="$TMP/derived/plugins/artifacts/skills/uml/README.md"
row=$(grep '^| \[`uml-timing-diagram`\]' "$TMP/derived/plugins/artifacts/README.md")
[ "$row" = '| [`uml-timing-diagram`](skills/uml/README.md) | A uml-timing-diagram of things | not measured | not measured | 2026-11-20, derived from [`uml-class-diagram`](skills/uml/README.md) |' ] \
    || fail "docs:derived-row" "unexpected row: $row"
grep -q '^| `uml-timing-diagram` | not measured | not measured | not measured | 0\.5\.0 | validated 2026-11-20, derived from \[`uml-class-diagram`\]' "$perf" \
    || fail "docs:derived-section" "no row for the validated type"
[ "$(grep -c '^| \[`erd`\]' "$TMP/derived/plugins/artifacts/README.md")" = 1 ] || fail "docs:derived-row" "the measured rows are lost"
cmp -s "$TMP/ok/plugins/artifacts/skills/erd/README.md" "$TMP/derived/plugins/artifacts/skills/erd/README.md" || fail "docs:derived-measured" "the erd README changed"
# a hand-edited derived row fails and names README.md
sed 's/2026-11-20, derived from/2026-11-21, derived from/' "$TMP/derived/plugins/artifacts/README.md" > "$TMP/derived/x" && mv "$TMP/derived/x" "$TMP/derived/plugins/artifacts/README.md"
out=$(check_in "$TMP/derived"); rc=$?
[ "$rc" = 1 ] || fail "docs:derived-edited-row" "exit status $rc, expected 1"
printf '%s' "$out" | grep -q '^plugins/artifacts/README.md:' || fail "docs:derived-edited-row" "the file is not named: $out"
# a hand-edited derived Performance section fails and names the skill README
python3 -I "$KPI" doc --root "$TMP/derived" >/dev/null 2>&1
sed 's/validated 2026-11-20/validated 2026-11-22/' "$perf" > "$TMP/derived/x" && mv "$TMP/derived/x" "$perf"
out=$(check_in "$TMP/derived"); rc=$?
[ "$rc" = 1 ] || fail "docs:derived-edited-section" "exit status $rc, expected 1"
printf '%s' "$out" | grep -q '^plugins/artifacts/skills/uml/README.md:' || fail "docs:derived-edited-section" "the file is not named: $out"
# the generator is deterministic on a validated type
python3 -I "$KPI" doc --root "$TMP/derived" >/dev/null 2>&1; cp "$perf" "$TMP/d1.md"
python3 -I "$KPI" doc --root "$TMP/derived" >/dev/null 2>&1
cmp -s "$TMP/d1.md" "$perf" || fail "docs:derived-determinism" "two runs give different files"

# a skill of one validated type: a paragraph, with the anchor when it names one
copy_repo "$TMP/single"
add_validated "$TMP/single" wbs wbs erd
generate "$TMP/single" docs:single
perf="$TMP/single/plugins/artifacts/skills/wbs/README.md"
grep -q '^## Performance$' "$perf" || fail "docs:single" "no Performance heading"
grep -q '^Not measured\. This skill is derived from \[`erd`\](\.\./erd/README\.md)' "$perf" || fail "docs:single" "the not-measured paragraph does not link the anchor"
grep -q 'validated a sample page on 2026-11-20 (plugin 0\.5\.0)' "$perf" || fail "docs:single" "the validation date and plugin version are missing"
grep -q '\*\*Decision:\*\* adopt (validated, not measured)' "$perf" || fail "docs:single" "the decision is missing"

# a validation that names no anchor is accepted and names none
copy_repo "$TMP/noanchor"
add_validated "$TMP/noanchor" wbs wbs
generate "$TMP/noanchor" docs:no-anchor
grep -q '^Not measured\. A person validated a sample page' "$TMP/noanchor/plugins/artifacts/skills/wbs/README.md" || fail "docs:no-anchor" "unexpected paragraph"
grep -q '^| \[`wbs`\](skills/wbs/README\.md) | A wbs of things | not measured | not measured | 2026-11-20, validated |$' "$TMP/noanchor/plugins/artifacts/README.md" \
    || fail "docs:no-anchor" "unexpected row"

# an anchor that is unknown or has no adopted entry, or is derived from without an Anchor line: exit 2
anchor_error() { # anchor_error <dir> <label>
    out=$(check_in "$1"); rc=$?
    [ "$rc" = 2 ] || fail "$2" "exit status $rc, expected 2"
    printf '%s' "$out" | grep -q 'evals/uml-timing-diagram/RESULTS.md' || fail "$2" "the file is not named: $out"
    printf '%s' "$out" | grep -qi 'anchor' || fail "$2" "the message does not mention the anchor: $out"
}
copy_repo "$TMP/dv-unknown"
add_validated "$TMP/dv-unknown" uml uml-timing-diagram no-such-type
anchor_error "$TMP/dv-unknown" docs:anchor-unknown
copy_repo "$TMP/dv-unadopted"
add_validated "$TMP/dv-unadopted" uml uml-timing-diagram erd
sed 's/^Decision: adopt.*/Decision: rework (more cases)/' "$TMP/dv-unadopted/evals/erd/RESULTS.md" > "$TMP/dv-unadopted/x" \
    && mv "$TMP/dv-unadopted/x" "$TMP/dv-unadopted/evals/erd/RESULTS.md"
anchor_error "$TMP/dv-unadopted" docs:anchor-unadopted
copy_repo "$TMP/dv-missing"
add_validated "$TMP/dv-missing" uml uml-timing-diagram uml-class-diagram
grep -v '^- Anchor:' "$TMP/dv-missing/evals/uml-timing-diagram/RESULTS.md" > "$TMP/dv-missing/x" \
    && mv "$TMP/dv-missing/x" "$TMP/dv-missing/evals/uml-timing-diagram/RESULTS.md"
anchor_error "$TMP/dv-missing" docs:anchor-missing

# the summary data holds no absolute path or user name
for f in "$ROOT"/evals/*/runs/*.json; do
    [ -f "$f" ] || continue
    if grep -nE '/Users/|/home/|/private/|/tmp/|/var/' "$f" >/dev/null; then
        fail "${f#"$ROOT"/}" "holds an absolute path"
    fi
done

# relative links of the READMEs resolve
for readme in "$ROOT/README.md" "$PLUGIN/README.md" "$PLUGIN"/skills/*/README.md; do
    [ -f "$readme" ] || continue
    dir=$(dirname "$readme")
    grep -oE '\]\([^)[:space:]]+\)' "$readme" | sed 's/^](//; s/)$//' | while IFS= read -r link; do
        case "$link" in http://*|https://*|mailto:*|\#*) continue ;; esac
        target="${link%%#*}"
        [ -e "$dir/$target" ] || printf '%s: the link "%s" does not resolve\n' "${readme#"$ROOT"/}" "$link"
    done
done > "$TMP/links.out"
if [ -s "$TMP/links.out" ]; then
    while IFS= read -r line; do fail "${line%%: *}" "${line#*: }"; done < "$TMP/links.out"
fi

finish test-docs
