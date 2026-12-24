#!/usr/bin/env bash
# The theme choice is one shared text: the reference and the script exist, the reference runs the script, and
# every skills/*/SKILL.md that runs artifact_page.py names shared/references/theme-choice.md (the assembler
# reads the record itself). A problem names the file.
# Usage: validate-theme-choice.sh [plugin-root]
set -u
. "$(dirname "$0")/lib.sh"

BASE="${1:-$PLUGIN}"

for shared in shared/references/theme-choice.md shared/scripts/project_theme.py; do
    [ -f "$BASE/$shared" ] || fail "$shared" "missing"
done
ref=shared/references/theme-choice.md
if [ -f "$BASE/$ref" ]; then
    grep -q 'shared/scripts/project_theme\.py' "$BASE/$ref" || fail "$ref" "does not name shared/scripts/project_theme.py"
fi

for skill in "$BASE"/skills/*/SKILL.md; do
    [ -f "$skill" ] || continue
    grep -q 'artifact_page\.py' "$skill" || continue
    rel="${skill#"$BASE"/}"
    grep -q 'shared/references/theme-choice\.md' "$skill" || fail "$rel" "does not name shared/references/theme-choice.md"
done

finish validate-theme-choice
