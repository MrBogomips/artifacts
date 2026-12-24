#!/usr/bin/env bash
# The validators must fail, with a useful message, on bad input: a bad manifest, a theme with one
# token removed, a color literal / font family / harness path in a plugin file.
set -u
. "$(dirname "$0")/lib.sh"
need jq
need python3

TMP=$(mktemp -d "${TMPDIR:-/tmp}/artifacts-reject.XXXXXX")
trap 'rm -rf "$TMP"' EXIT

expect_fail() { # expect_fail <label> <expected substring> <command...>
    local label="$1" want="$2"; shift 2
    local out
    out=$("$@" 2>&1)
    if [ $? -eq 0 ]; then fail "$label" "validator passed on bad input"
    elif ! printf '%s' "$out" | grep -qF -- "$want"; then fail "$label" "output lacks \"$want\": $out"
    fi
}

# a version that is not semver, and a marketplace manifest of its own
mkdir -p "$TMP/manifest"
jq '.version = "1.0"' "$PLUGIN/.claude-plugin/plugin.json" > "$TMP/manifest/plugin.json"
expect_fail "manifests: version" "is not MAJOR.MINOR.PATCH" \
    bash "$ROOT/tests/validate-manifests.sh" "$TMP/manifest/plugin.json"
cp "$PLUGIN/.claude-plugin/plugin.json" "$TMP/manifest/plugin.json"
echo '{}' > "$TMP/manifest/marketplace.json"
expect_fail "manifests: marketplace" "marketplace only" \
    bash "$ROOT/tests/validate-manifests.sh" "$TMP/manifest/plugin.json"

# theme with one token removed (first occurrence only: the light block)
mkdir -p "$TMP/themes"
cp "$PLUGIN"/shared/themes/*.css "$TMP/themes/"
python3 - "$TMP/themes/alt.css" <<'PY'
import sys
p = sys.argv[1]
t = open(p).read()
i = t.index("--status-late:")
j = t.index("\n", i)
open(p, "w").write(t[:i] + t[j + 1:])
PY
expect_fail "themes: token removed" "--status-late" bash "$ROOT/tests/validate-themes.sh" "$TMP/themes"

# alternate theme identical to the default in the fonts group
cp "$PLUGIN/shared/themes/default.css" "$TMP/themes/alt.css"
expect_fail "themes: alt equals default" "does not differ from the default" bash "$ROOT/tests/validate-themes.sh" "$TMP/themes"

# a theme that imports its fonts from a host other than Google Fonts: rejected, naming theme and source
cp "$PLUGIN"/shared/themes/*.css "$TMP/themes/"
python3 - "$TMP/themes/alt.css" <<'PY'
import sys
p = sys.argv[1]
t = open(p).read().replace("fonts.googleapis.com", "fonts.example.org")
open(p, "w").write(t)
PY
expect_fail "themes: foreign font host" "alt.css: the theme loads fonts from \"https://fonts.example.org/" bash "$ROOT/tests/validate-themes.sh" "$TMP/themes"

# a theme with system fonts only (no import at all) is accepted
cp "$PLUGIN"/shared/themes/*.css "$TMP/themes/"
python3 - "$TMP/themes/alt.css" <<'PY'
import re, sys
p = sys.argv[1]
t = open(p).read()
t = re.sub(r"@import url\([^)]*\);\n", "", t)
t = re.sub(r'--font-display: [^;]*;', '--font-display: Georgia, "Times New Roman", serif;', t)
t = re.sub(r'--font-body: [^;]*;', '--font-body: system-ui, sans-serif;', t)
t = re.sub(r'--font-data: [^;]*;', '--font-data: ui-monospace, monospace;', t)
open(p, "w").write(t)
PY
bash "$ROOT/tests/validate-themes.sh" "$TMP/themes" >/dev/null 2>&1 || fail "themes: system fonts only" "a theme with no @import was rejected"

# style source: injected literals report file and line
mkdir -p "$TMP/plugin/shared/page" "$TMP/plugin/skills/x"
printf '.a {\n  color: #123456;\n}\n' > "$TMP/plugin/shared/page/page.css"
expect_fail "style source: hex" "shared/page/page.css:2:" bash "$ROOT/tests/validate-style-source.sh" "$TMP/plugin"
printf 'x\nfont-family: "Inter", sans-serif;\n' > "$TMP/plugin/shared/page/page.css"
expect_fail "style source: font" "shared/page/page.css:2:" bash "$ROOT/tests/validate-style-source.sh" "$TMP/plugin"
printf 'x\nread evals/run.sh\n' > "$TMP/plugin/skills/x/SKILL.md"
printf '.ok { fill: var(--ink); }\n' > "$TMP/plugin/shared/page/page.css"
expect_fail "style source: harness path" "skills/x/SKILL.md:2:" bash "$ROOT/tests/validate-style-source.sh" "$TMP/plugin"

# a sample model with a color-like value is content, not a style value
rm "$TMP/plugin/skills/x/SKILL.md"
printf '{"default": "#123456"}\n' > "$TMP/plugin/skills/x/sample.erd.json"
bash "$ROOT/tests/validate-style-source.sh" "$TMP/plugin" >/dev/null 2>&1 || fail "style source: sample model" "color in *.erd.json was reported"

# a health in a model example is data; a color on the same line is still a style value
printf '{"health": "red", "reason": "late"}\n' > "$TMP/plugin/skills/x/model.md"
bash "$ROOT/tests/validate-style-source.sh" "$TMP/plugin" >/dev/null 2>&1 || fail "style source: health" "a health value was reported as a color"
printf 'x\n{"health": "red", "color": "red"}\n' > "$TMP/plugin/skills/x/model.md"
expect_fail "style source: color beside a health" "skills/x/model.md:2:" bash "$ROOT/tests/validate-style-source.sh" "$TMP/plugin"
rm "$TMP/plugin/skills/x/model.md"

# shared scripts of a type: a missing file, a path leaving shared/ and a non-script are each reported
# with the type and the file
mkdir -p "$TMP/shared-plugin/shared" "$TMP/shared-plugin/skills/demo/assets"
printf '// shared\n' > "$TMP/shared-plugin/shared/ok.js"
printf 'text\n' > "$TMP/shared-plugin/shared/notes.txt"
printf '// outside\n' > "$TMP/shared-plugin/outside.js"
printf '{"shared":["ok.js"]}\n' > "$TMP/shared-plugin/skills/demo/assets/demo.json"
bash "$ROOT/tests/validate-shared-scripts.sh" "$TMP/shared-plugin" >/dev/null 2>&1 || fail "shared scripts: valid list" "a valid list was rejected"
printf '{"shared":["gone.js"]}\n' > "$TMP/shared-plugin/skills/demo/assets/demo.json"
expect_fail "shared scripts: missing file" 'type demo: shared script "gone.js" does not exist' bash "$ROOT/tests/validate-shared-scripts.sh" "$TMP/shared-plugin"
printf '{"shared":["../outside.js"]}\n' > "$TMP/shared-plugin/skills/demo/assets/demo.json"
expect_fail "shared scripts: path leaving shared/" 'type demo: shared script "../outside.js" leaves the shared/ folder' bash "$ROOT/tests/validate-shared-scripts.sh" "$TMP/shared-plugin"
printf '{"shared":["notes.txt"]}\n' > "$TMP/shared-plugin/skills/demo/assets/demo.json"
expect_fail "shared scripts: not a script" 'type demo: shared script "notes.txt" is not a .js file' bash "$ROOT/tests/validate-shared-scripts.sh" "$TMP/shared-plugin"
# a skill of several types: the manifest's own name is the type
printf '{"shared":["ok.js"]}\n' > "$TMP/shared-plugin/skills/demo/assets/demo.json"
printf '{"shared":["gone.js"]}\n' > "$TMP/shared-plugin/skills/demo/assets/other.json"
expect_fail "shared scripts: another type of a skill" 'type other: shared script "gone.js" does not exist' bash "$ROOT/tests/validate-shared-scripts.sh" "$TMP/shared-plugin"

# an artifact skill that runs the assembler points to the theme choice rules
mkdir -p "$TMP/theme-plugin/shared/references" "$TMP/theme-plugin/shared/scripts" "$TMP/theme-plugin/skills/demo"
cp "$PLUGIN/shared/references/theme-choice.md" "$TMP/theme-plugin/shared/references/"
: > "$TMP/theme-plugin/shared/scripts/project_theme.py"
printf 'run artifact_page.py; on exit 3 read shared/references/theme-choice.md\n' > "$TMP/theme-plugin/skills/demo/SKILL.md"
bash "$ROOT/tests/validate-theme-choice.sh" "$TMP/theme-plugin" >/dev/null 2>&1 || fail "theme choice: valid" "a skill that names the reference was rejected"
printf 'run artifact_page.py\n' > "$TMP/theme-plugin/skills/demo/SKILL.md"
expect_fail "theme choice: no pointer" 'skills/demo/SKILL.md: does not name shared/references/theme-choice.md' bash "$ROOT/tests/validate-theme-choice.sh" "$TMP/theme-plugin"

# the plugin's folder: a development file inside it, a manifest at the root, a license of its own
mkdir -p "$TMP/repo/plugins/artifacts/.claude-plugin" "$TMP/repo/plugins/artifacts/shared" "$TMP/repo/plugins/artifacts/skills"
printf '{}\n' > "$TMP/repo/plugins/artifacts/.claude-plugin/plugin.json"
printf 'x\n' | tee "$TMP/repo/LICENSE" "$TMP/repo/plugins/artifacts/LICENSE" > "$TMP/repo/plugins/artifacts/README.md"
folder() { bash "$ROOT/tests/validate-plugin-folder.sh" "$TMP/repo"; }
folder >/dev/null 2>&1 || fail "plugin folder: valid" "a folder with only the plugin was rejected"
mkdir "$TMP/repo/plugins/artifacts/evals"
expect_fail "plugin folder: development file" "plugins/artifacts/evals: not part of the plugin" folder
rmdir "$TMP/repo/plugins/artifacts/evals"; : > "$TMP/repo/plugins/artifacts/.gitignore"
expect_fail "plugin folder: hidden file" "plugins/artifacts/.gitignore: not part of the plugin" folder
rm "$TMP/repo/plugins/artifacts/.gitignore"; mkdir "$TMP/repo/.claude-plugin"
expect_fail "plugin folder: manifest at the root" ".claude-plugin: the repository root is not a plugin" folder
rmdir "$TMP/repo/.claude-plugin"; printf 'y\n' > "$TMP/repo/LICENSE"
expect_fail "plugin folder: license" "plugins/artifacts/LICENSE: differs" folder

finish test-checks-reject
