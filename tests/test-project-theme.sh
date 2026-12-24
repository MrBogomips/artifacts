#!/usr/bin/env bash
# shared/scripts/project_theme.py on fixture projects built in a temporary directory: get with the line
# absent, in AGENTS.md or CLAUDE.md, with a path from a subfolder and with a missing file; set into
# AGENTS.md behind a CLAUDE.md link, into an existing section, replacing a line, into a new CLAUDE.md,
# refusing a file outside the project and a link that leaves it; other lines stay byte-identical.
set -u
. "$(dirname "$0")/lib.sh"
need python3
need git

SCRIPT="$PLUGIN/shared/scripts/project_theme.py"
TMP=$(mktemp -d "${TMPDIR:-/tmp}/artifacts-theme.XXXXXX")
trap 'rm -rf "$TMP"' EXIT
TMP=$(cd "$TMP" && pwd -P)

OUT=""; RC=0
run() { # run <dir> <args...>: OUT (stdout), RC; stderr is dropped
    local dir="$1"; shift
    OUT=$(cd "$dir" && python3 -I "$SCRIPT" "$@" 2>/dev/null); RC=$?
}
expect() { # expect <case> <rc> [<stdout>]
    [ "$RC" = "$2" ] || fail "theme:$1" "exit status $RC, expected $2"
    if [ "$#" -ge 3 ]; then
        [ "$OUT" = "$3" ] || fail "theme:$1" "printed '$OUT', expected '$3'"
    fi
}
newproject() { mkdir -p "$TMP/$1" && (cd "$TMP/$1" && git init -q .); }

# line absent: nothing printed, exit 3 (no git repository, no files)
mkdir -p "$TMP/empty"
run "$TMP/empty" get; expect absent 3 ""

# line absent in a project with files
newproject noline
printf '# Notes\n\nSome text.\n' > "$TMP/noline/AGENTS.md"
run "$TMP/noline" get; expect noline 3 ""

# line in AGENTS.md, with spaces around, from a subfolder
newproject inagents
printf '# P\n\n## Artifacts\n\n  -   artifacts theme:   alt  \n' > "$TMP/inagents/AGENTS.md"
mkdir -p "$TMP/inagents/sub/deeper"
run "$TMP/inagents/sub/deeper" get; expect in-agents 0 "alt"

# line only in CLAUDE.md still counts
newproject inclaude
printf '# P\n\n## Artifacts\n\n- artifacts theme: default\n' > "$TMP/inclaude/CLAUDE.md"
run "$TMP/inclaude" get; expect in-claude 0 "default"

# path made absolute from the project root, from a subfolder
newproject withpath
mkdir -p "$TMP/withpath/docs" "$TMP/withpath/src"
: > "$TMP/withpath/docs/brand.css"
printf '## Artifacts\n\n- artifacts theme: docs/brand.css\n' > "$TMP/withpath/AGENTS.md"
run "$TMP/withpath/src" get; expect path 0 "$TMP/withpath/docs/brand.css"

# missing theme file: exit 1
newproject missing
printf '## Artifacts\n\n- artifacts theme: docs/gone.css\n' > "$TMP/missing/AGENTS.md"
run "$TMP/missing" get; expect missing 1 ""

# set into AGENTS.md with CLAUDE.md a link: link kept, section created
newproject linked
printf '# P\n\nText.\n' > "$TMP/linked/AGENTS.md"
ln -s AGENTS.md "$TMP/linked/CLAUDE.md"
run "$TMP/linked" set alt; expect linked-set 0 "$TMP/linked/AGENTS.md"
[ -L "$TMP/linked/CLAUDE.md" ] || fail "theme:linked-set" "CLAUDE.md is no longer a link"
[ "$(printf '# P\n\nText.\n\n## Artifacts\n\n- artifacts theme: alt\n')" = "$(cat "$TMP/linked/AGENTS.md")" ] \
    || fail "theme:linked-set" "unexpected AGENTS.md: $(cat "$TMP/linked/AGENTS.md")"
run "$TMP/linked" get; expect linked-get 0 "alt"

# set into an existing section, after its last item; other lines byte-identical
newproject section
printf '# P\n\n## Artifacts\n\n- other: x\n- another: y\n\n## Next\n\nText.\n' > "$TMP/section/AGENTS.md"
run "$TMP/section" set default; expect section-set 0 "$TMP/section/AGENTS.md"
[ "$(printf '# P\n\n## Artifacts\n\n- other: x\n- another: y\n- artifacts theme: default\n\n## Next\n\nText.\n')" = "$(cat "$TMP/section/AGENTS.md")" ] \
    || fail "theme:section-set" "unexpected AGENTS.md: $(cat "$TMP/section/AGENTS.md")"

# an empty section gets the line after the heading
newproject emptysection
printf '# P\n\n## Artifacts\n\n## Next\n' > "$TMP/emptysection/AGENTS.md"
run "$TMP/emptysection" set alt; expect empty-section 0
[ "$(printf '# P\n\n## Artifacts\n\n- artifacts theme: alt\n\n## Next\n')" = "$(cat "$TMP/emptysection/AGENTS.md")" ] \
    || fail "theme:empty-section" "unexpected AGENTS.md: $(cat "$TMP/emptysection/AGENTS.md")"

# replacing a line where it stands
newproject replace
printf '# P\n\n## Artifacts\n\n- before: 1\n- artifacts theme: default\n- after: 2\n' > "$TMP/replace/AGENTS.md"
run "$TMP/replace" set alt; expect replace 0
[ "$(printf '# P\n\n## Artifacts\n\n- before: 1\n- artifacts theme: alt\n- after: 2\n')" = "$(cat "$TMP/replace/AGENTS.md")" ] \
    || fail "theme:replace" "unexpected AGENTS.md: $(cat "$TMP/replace/AGENTS.md")"

# CLAUDE.md alone is written when AGENTS.md does not exist
newproject onlyclaude
printf '# P\n' > "$TMP/onlyclaude/CLAUDE.md"
run "$TMP/onlyclaude" set alt; expect only-claude 0 "$TMP/onlyclaude/CLAUDE.md"
[ ! -e "$TMP/onlyclaude/AGENTS.md" ] || fail "theme:only-claude" "AGENTS.md was created"

# neither file: a new CLAUDE.md
newproject fresh
run "$TMP/fresh" set default; expect fresh 0 "$TMP/fresh/CLAUDE.md"
[ "$(printf '## Artifacts\n\n- artifacts theme: default\n')" = "$(cat "$TMP/fresh/CLAUDE.md")" ] \
    || fail "theme:fresh" "unexpected CLAUDE.md: $(cat "$TMP/fresh/CLAUDE.md")"

# a project theme file inside the project is stored relative to the root
newproject relpath
mkdir -p "$TMP/relpath/docs"
: > "$TMP/relpath/docs/brand.css"
run "$TMP/relpath/docs" set brand.css; expect rel-set 0
grep -q -- '^- artifacts theme: docs/brand.css$' "$TMP/relpath/CLAUDE.md" \
    || fail "theme:rel-set" "the path is not stored relative to the root: $(cat "$TMP/relpath/CLAUDE.md")"

# a theme file outside the project is refused, nothing written
newproject outside
: > "$TMP/outside-theme.css"
printf '# P\n' > "$TMP/outside/AGENTS.md"
run "$TMP/outside" set "$TMP/outside-theme.css"; expect outside 1 ""
[ "$(printf '# P\n')" = "$(cat "$TMP/outside/AGENTS.md")" ] || fail "theme:outside" "AGENTS.md was changed"

# a theme that does not exist is refused
run "$TMP/outside" set nosuchtheme; expect unknown 1 ""

# a CLAUDE.md link pointing outside the project is not written through
newproject escape
printf 'outside\n' > "$TMP/escape-target.md"
ln -s "$TMP/escape-target.md" "$TMP/escape/CLAUDE.md"
run "$TMP/escape" set alt; expect escape 1 ""
[ "$(printf 'outside\n')" = "$(cat "$TMP/escape-target.md")" ] || fail "theme:escape" "the target outside the project was written"
[ -L "$TMP/escape/CLAUDE.md" ] || fail "theme:escape" "the link was replaced"

finish test-project-theme
