#!/usr/bin/env bash
# Page assembly. Every valid fixture of every type (skills/*/assets/<type>.json) builds under the default,
# the alternate and a project theme, and every invalid one writes nothing. The command infers the type from
# the model's file name, names the page after the model, takes the project's recorded theme (exit 3 when
# there is none) and never writes over the model. An incomplete theme is rejected listing every missing
# token; every external script URL in a produced page is on an allowed CDN and pinned to an exact version.
set -u
. "$(dirname "$0")/lib.sh"
need python3
need git

ASM="$PLUGIN/shared/scripts/artifact_page.py"
FIX="$ROOT/tests/fixtures/erd"
TMP=$(mktemp -d "${TMPDIR:-/tmp}/artifacts-asm.XXXXXX")
TMP=$(cd "$TMP" && pwd -P)
trap 'rm -rf "$TMP"' EXIT

# a project theme: a complete copy of the default (system fonts, no import) with a few values changed
PROJECT="$TMP/project-theme.css"
python3 - "$PLUGIN/shared/themes/default.css" "$PROJECT" <<'PY'
import sys
t = open(sys.argv[1]).read().replace("#2563eb", "#2a8f4d").replace("--radius: 8px", "--radius: 6px")
open(sys.argv[2], "w").write(t)
PY

# the command prints the page and the theme, then, for a type whose validator has findings, one `warning:` line each
reported() { # reported <output> <page> <theme>
    [ "$(printf '%s\n' "$1" | sed -n '1,2p')" = "$(printf '%s\ntheme: %s' "$2" "$3")" ] || return 1
    ! printf '%s\n' "$1" | sed -n '3,$p' | grep -qv '^warning: '
}

check_page() { # check_page <page> <label>
    local page="$1" label="$2" url
    head -c 15 "$page" | grep -qi '<!doctype html>' || fail "$label" "page does not start with a doctype"
    if grep -q '{{[A-Z_]*}}' "$page"; then fail "$label" "unfilled placeholder in the page"; fi
    # a theme that imports fonts opens its stylesheet with the @import; one with system fonts has none
    python3 - "$page" <<'PY' || fail "$label" "the theme's @import does not open its stylesheet, or the page names a font source other than Google Fonts"
import re, sys
t = open(sys.argv[1]).read()
m = re.search(r'<style id="theme">\s*(.*?)</style>', t, re.S)
body = re.sub(r"/\*.*?\*/", "", m.group(1), flags=re.S).lstrip()
if "@import" in body:
    ok = body.startswith("@import") and all(u.startswith("https://fonts.googleapis.com/") for u in re.findall(r'@import url\("([^"]+)"\)', body))
    sys.exit(0 if ok else 1)
sys.exit(0)
PY
    # the Dark mode toggle replaces the three-button switch; the page head carries zoom and the cards exist
    grep -q 'type="checkbox" id="mode-toggle" role="switch"' "$page" || fail "$label" "the page has no Dark mode toggle"
    grep -q '<span class="mode-label">Dark mode</span>' "$page" || fail "$label" "the toggle is not labelled Dark mode"
    # the markup alone: the page's own styles and scripts may use aria-pressed for other buttons
    python3 -I - "$page" <<'PY' || fail "$label" "the page still carries the System / Light / Dark switch"
import re, sys
markup = re.sub(r"<(style|script)\b.*?</\1>", "", open(sys.argv[1]).read(), flags=re.S)
sys.exit(1 if re.search(r'mode-switch|data-mode=|aria-pressed="', markup) else 0)
PY
    for id in zoom-out zoom-in zoom-fit zoom-actual legend-card details-card; do
        grep -q "id=\"$id\"" "$page" || fail "$label" "the page lacks #$id"
    done
    grep -q '<script id="board">' "$page" || fail "$label" "the question page bridge is not inlined"
    # every external script is on an allowed CDN with an exact version
    for url in $(grep -oE '<script[^>]* src="[^"]+"' "$page" | grep -oE 'src="[^"]+"' | sed 's/^src="//; s/"$//'); do
        printf '%s' "$url" | grep -qE '^https://(cdn\.jsdelivr\.net/npm/[^/@]+@[0-9]+\.[0-9]+\.[0-9]+/|cdnjs\.cloudflare\.com/ajax/libs/[^/]+/[0-9]+\.[0-9]+\.[0-9]+/|unpkg\.com/[^/@]+@[0-9]+\.[0-9]+\.[0-9]+/)' \
            || fail "$label" "external script is not pinned on an allowed CDN: $url"
    done
    # nothing else loads from the network but Google Fonts and those scripts
    if grep -oE '(src|href)="https?://[^"]+"' "$page" | grep -vE 'cdn\.jsdelivr\.net|cdnjs\.cloudflare\.com|unpkg\.com' | grep -q .; then
        fail "$label" "the page references an unexpected external resource"
    fi
}

# one line per type: name, skill folder, model suffix, number of external scripts
types() {
    python3 -I - "$PLUGIN" <<'PY'
import glob, json, os, sys
for path in sorted(glob.glob(os.path.join(sys.argv[1], "skills", "*", "assets", "*.json"))):
    art_type = os.path.basename(path)[:-5]
    data = json.load(open(path))
    skill = os.path.basename(os.path.dirname(os.path.dirname(path)))
    print(art_type, skill, data["models"], len(data["scripts"]))
PY
}

# every shared script and helper of a type is in the page exactly once, helpers before the renderer
check_inlined() { # check_inlined <page> <type> <skill> <label>
    python3 -I - "$PLUGIN" "$1" "$2" "$3" <<'PY' || fail "$4" "a shared script or helper is not inlined exactly once, before the renderer"
import glob, json, os, sys
root, page, art_type, skill = sys.argv[1:]
assets = os.path.join(root, "skills", skill, "assets")
text = open(page).read()
renderer = open(os.path.join(assets, art_type + ".js")).read()
parts = [os.path.join(root, "shared", n) for n in json.load(open(os.path.join(assets, art_type + ".json"))).get("shared", [])]
parts += sorted(glob.glob(os.path.join(assets, art_type + "-*.js")))
ok = text.count(renderer) == 1
for p in parts:
    body = open(p).read()
    ok = ok and text.count(body) == 1 and text.index(body) < text.index(renderer)
sys.exit(0 if ok else 1)
PY
}

# what only one type's page must hold: each marker is defined once
check_type() { # check_type <page> <type> <label>
    local page="$1" label="$3" markers="" m
    case "$2" in
        uml-object-diagram) markers='U.layoutElk U.drawNode' ;;
        uml-package-diagram) markers='U.layoutElk U.drawFolder' ;;
        uml-sequence-diagram) markers='U.layoutElk U.drawNode S.layout' ;;
        uml-use-case-diagram) markers='U.layoutElk U.actorFigure' ;;
        uml-communication-diagram) markers='U.layoutElk U.drawActorNode' ;;
    esac
    for m in $markers; do
        [ "$(grep -cF "$m = " "$page")" = 1 ] || fail "$label" "$m is not defined exactly once"
    done
}

TYPES=$(types)
[ "$(printf '%s\n' "$TYPES" | grep -c .)" -ge 7 ] || fail "assembler:types" "fewer than seven types found: $TYPES"
while read -r type skill suffix external; do
    valid=0
    for f in "$ROOT/tests/fixtures/$type"/valid/*"$suffix"; do
        [ -f "$f" ] || continue
        valid=$((valid + 1))
        name=$(basename "$f" "$suffix")
        for theme in default alt "$PROJECT"; do
            tname=$(basename "$theme" .css)
            out="$TMP/$type-$name-$tname.html"
            label="assembler:$type/$name/$tname"
            msg=$(python3 -I "$ASM" --type "$type" --model "$f" --theme "$theme" --out "$out" 2>&1) || { fail "$label" "build failed: $msg"; continue; }
            [ -s "$out" ] || { fail "$label" "no page written"; continue; }
            reported "$msg" "$out" "$theme" || fail "$label" "did not report the page and the theme (got: $msg)"
            check_page "$out" "$label"
            grep -q "data-type=\"$type\"" "$out" || fail "$label" "the page does not carry its type"
            grep -q 'id="view-options"' "$out" || fail "$label" "the page has no view-options slot"
            check_inlined "$out" "$type" "$skill" "$label"
            check_type "$out" "$type" "$label"
            if [ "$external" = 0 ] && grep -qE '<script[^>]* src=' "$out"; then
                fail "$label" "the page loads an external script, which the type does not need"
            fi
        done
    done
    [ "$valid" -gt 0 ] || fail "assembler:$type" "no valid fixture"
    # invalid models: exit 1, nothing written, the validator's message shown
    for f in "$ROOT/tests/fixtures/$type"/invalid/*"$suffix"; do
        [ -f "$f" ] || continue
        name=$(basename "$f" "$suffix")
        out="$TMP/$type-invalid-$name.html"
        msg=$(python3 -I "$ASM" --type "$type" --model "$f" --theme default --out "$out" 2>&1); rc=$?
        [ "$rc" = 1 ] || fail "assembler:$type/invalid/$name" "exit status $rc, expected 1"
        [ ! -e "$out" ] || fail "assembler:$type/invalid/$name" "a page was written"
        printf '%s' "$msg" | grep -q "error: .*$name$suffix: " || fail "assembler:$type/invalid/$name" "no error naming the model: $msg"
    done
done <<TYPES
$TYPES
TYPES

# a project theme written before the stereotype role existed is rejected, the token named
python3 - "$PLUGIN/shared/themes/default.css" "$TMP/no-stereotype.css" <<'PY'
import sys
t = "\n".join(l for l in open(sys.argv[1]).read().split("\n") if "--key-stereotype" not in l)
open(sys.argv[2], "w").write(t)
PY
out="$TMP/no-stereotype.html"
msg=$(python3 -I "$ASM" --type uml-class-diagram --model "$ROOT/tests/fixtures/uml-class-diagram/valid/small.uml.json" --theme "$TMP/no-stereotype.css" --out "$out" 2>&1) && fail "assembler:theme without --key-stereotype" "accepted"
[ ! -e "$out" ] || fail "assembler:theme without --key-stereotype" "a page was written"
printf '%s' "$msg" | grep -qF 'missing token --key-stereotype in the light block' || fail "assembler:theme without --key-stereotype" "message does not name the token: $msg"

# the project theme's values are what the page carries
grep -q '#2a8f4d' "$TMP/erd-small-project-theme.html" || fail "assembler:project theme" "the page does not use the project theme's values"
grep -q '#2563eb' "$TMP/erd-small-project-theme.html" && fail "assembler:project theme" "the default theme's accent leaked into the page"

# a system-font theme makes no font request; the alternate theme loads its fonts from Google Fonts
grep -q 'fonts.googleapis.com' "$TMP/erd-small-default.html" && fail "assembler:system fonts" "the default page requests web fonts"
grep -q 'fonts.googleapis.com' "$TMP/erd-small-alt.html" || fail "assembler:web fonts" "the alternate page does not load its Google Fonts"

# a theme that imports from another host is refused, nothing written
python3 - "$PLUGIN/shared/themes/alt.css" "$TMP/foreign.css" <<'PY'
import sys
open(sys.argv[2], "w").write(open(sys.argv[1]).read().replace("fonts.googleapis.com", "fonts.example.org"))
PY
rm -f "$TMP/foreign.html"
msg=$(python3 -I "$ASM" --type erd --model "$FIX/valid/small.erd.json" --theme "$TMP/foreign.css" --out "$TMP/foreign.html" 2>&1) && fail "assembler:foreign font host" "accepted"
[ ! -e "$TMP/foreign.html" ] || fail "assembler:foreign font host" "a page was written"
printf '%s' "$msg" | grep -qF 'fonts.example.org' || fail "assembler:foreign font host" "message does not name the source: $msg"

# title and description: escaped, shown as heading and under it
cat > "$TMP/title.erd.json" <<'JSON'
{ "title": "Orders & \"Payments\"", "description": "Who pays for what",
  "entities": [ { "name": "a", "columns": [ { "name": "id", "type": "int", "pk": true } ] } ] }
JSON
python3 -I "$ASM" --type erd --model "$TMP/title.erd.json" --theme default --out "$TMP/title.html" >/dev/null 2>&1 || fail "assembler:title" "build failed"
grep -q '<title>Orders &amp; &quot;Payments&quot;</title>' "$TMP/title.html" || fail "assembler:title" "document title missing or not escaped"
grep -q '<h1 class="page-title">Orders &amp;' "$TMP/title.html" || fail "assembler:title" "heading missing"
grep -q 'class="page-desc">Who pays for what</p>' "$TMP/title.html" || fail "assembler:title" "description missing"

# incomplete project theme: rejected, every missing token listed, no file
python3 - "$PLUGIN/shared/themes/default.css" "$TMP/incomplete.css" <<'PY'
import sys
t = open(sys.argv[1]).read()
for tok in ("--mark:", "--group-5:"):
    i = t.index(tok); j = t.index("\n", i)
    t = t[:i] + t[j + 1:]   # first occurrence: the light block
open(sys.argv[2], "w").write(t)
PY
out="$TMP/incomplete.html"
msg=$(python3 -I "$ASM" --type erd --model "$FIX/valid/small.erd.json" --theme "$TMP/incomplete.css" --out "$out" 2>&1) && fail "assembler:incomplete theme" "accepted"
[ ! -e "$out" ] || fail "assembler:incomplete theme" "a page was written"
for tok in --mark --group-5; do
    printf '%s' "$msg" | grep -qF "missing token $tok in the light block" || fail "assembler:incomplete theme" "message does not list $tok: $msg"
done

# unknown theme name
msg=$(python3 -I "$ASM" --type erd --model "$FIX/valid/small.erd.json" --theme nonesuch --out "$TMP/x.html" 2>&1) && fail "assembler:unknown theme" "accepted"
printf '%s' "$msg" | grep -q 'shipped theme' || fail "assembler:unknown theme" "message does not name the shipped themes: $msg"
[ ! -e "$TMP/x.html" ] || fail "assembler:unknown theme" "a page was written"

# one command: the type from the file name (the longest suffix wins), the page beside the model
W="$TMP/one"; mkdir -p "$W"
build() { # build <dir> <args...>: OUT (stdout), ERR, RC
    local dir="$1"; shift
    OUT=$(cd "$dir" && python3 -I "$ASM" "$@" 2>"$TMP/err"); RC=$?; ERR=$(cat "$TMP/err")
}
while read -r type skill suffix external; do
    f=$(ls "$ROOT/tests/fixtures/$type"/valid/*"$suffix" | head -n 1)
    cp "$f" "$W/shop$suffix"
    build "$W" "shop$suffix" --theme default
    page="$W/shop${suffix%.json}.html"
    [ "$RC" = 0 ] || fail "assembler:infer/$type" "failed ($RC): $ERR"
    reported "$OUT" "$page" default || fail "assembler:infer/$type" "unexpected output: $OUT"
    grep -q "data-type=\"$type\"" "$page" 2>/dev/null || fail "assembler:infer/$type" "no $type page at ${page##*/}"
done <<TYPES
$TYPES
TYPES
# every page above has its own name: two diagrams called alike never write over each other
[ "$(ls "$W"/*.html | grep -c .)" = "$(printf '%s\n' "$TYPES" | grep -c .)" ] \
    || fail "assembler:names" "pages of the same base name collide: $(ls "$W")"

cp "$FIX/valid/small.erd.json" "$W/plain.json"
build "$W" plain.json --theme default
[ "$RC" = 1 ] && [ ! -e "$W/plain.html" ] || fail "assembler:no suffix" "a model with no known suffix was accepted ($RC)"
printf '%s' "$ERR" | grep -qF -- '--type' && printf '%s' "$ERR" | grep -qF '.erd.json' \
    || fail "assembler:no suffix" "the message names neither --type nor the suffixes: $ERR"
build "$W" plain.json --type erd --theme default
[ "$RC" = 0 ] && [ -s "$W/plain.html" ] || fail "assembler:--type" "--type did not override the file name ($RC): $ERR"
cp "$FIX/valid/small.erd.json" "$W/bare"
build "$W" bare --type erd --theme default
[ "$RC" = 0 ] && [ -s "$W/bare.html" ] || fail "assembler:no .json" "a model not ending in .json did not get .html added ($RC): $ERR"
build "$W" --theme default
[ "$RC" = 2 ] || fail "assembler:no model" "exit status $RC, expected 2"
build "$W" plain.json --model plain.json --type erd --theme default
[ "$RC" = 2 ] || fail "assembler:two models" "exit status $RC, expected 2"

# the model is never written over
cp "$W/plain.json" "$TMP/before.json"
ln -s plain.json "$W/alias.html"
for out in plain.json alias.html; do
    build "$W" plain.json --type erd --theme default --out "$out"
    [ "$RC" = 1 ] || fail "assembler:over the model ($out)" "exit status $RC, expected 1"
    cmp -s "$W/plain.json" "$TMP/before.json" || fail "assembler:over the model ($out)" "the model was changed"
done

# the theme: the one named, else the project's record, else exit 3 and nothing written
project() { mkdir -p "$TMP/$1/sub" && (cd "$TMP/$1" && git init -q .) && cp "$FIX/valid/small.erd.json" "$TMP/$1/sub/shop.erd.json"; }
record() { printf '## Artifacts\n\n- artifacts theme: %s\n' "$2" > "$TMP/$1/AGENTS.md"; }
no_theme() { # no_theme <project> <label>
    build "$TMP/$1/sub" shop.erd.json
    [ "$RC" = 3 ] || fail "assembler:$2" "exit status $RC, expected 3: $ERR"
    [ ! -e "$TMP/$1/sub/shop.erd.html" ] || fail "assembler:$2" "a page was written"
    printf '%s' "$ERR" | grep -qF "$PLUGIN/shared/references/theme-choice.md" || fail "assembler:$2" "no pointer to theme-choice.md: $ERR"
    [ -z "$OUT" ] || fail "assembler:$2" "printed on stdout: $OUT"
}
project none; no_theme none "no theme"
[ ! -e "$TMP/none/AGENTS.md" ] && [ ! -e "$TMP/none/CLAUDE.md" ] || fail "assembler:no theme" "an instructions file was written"
project gone; record gone docs/gone.css; no_theme gone "recorded theme gone"
printf '%s' "$ERR" | grep -qF 'docs/gone.css' || fail "assembler:recorded theme gone" "the file is not named: $ERR"
project recorded; record recorded alt
build "$TMP/recorded/sub" shop.erd.json
[ "$RC" = 0 ] && [ "$OUT" = "$(printf '%s\ntheme: alt' "$TMP/recorded/sub/shop.erd.html")" ] || fail "assembler:recorded theme" "($RC) $OUT $ERR"
grep -q 'fonts.googleapis.com' "$TMP/recorded/sub/shop.erd.html" || fail "assembler:recorded theme" "the page does not use the alt theme"
build "$TMP/recorded/sub" shop.erd.json --theme default
[ "$RC" = 0 ] || fail "assembler:named over recorded" "($RC) $ERR"
grep -q 'fonts.googleapis.com' "$TMP/recorded/sub/shop.erd.html" && fail "assembler:named over recorded" "the recorded theme was used"
project file; mkdir -p "$TMP/file/docs"; cp "$PROJECT" "$TMP/file/docs/brand.css"; record file docs/brand.css
build "$TMP/file/sub" shop.erd.json
[ "$RC" = 0 ] && [ "$OUT" = "$(printf '%s\ntheme: %s' "$TMP/file/sub/shop.erd.html" "$TMP/file/docs/brand.css")" ] \
    || fail "assembler:recorded theme file" "($RC) $OUT $ERR"
grep -q '#2a8f4d' "$TMP/file/sub/shop.erd.html" || fail "assembler:recorded theme file" "the page does not use it"

# unknown type, unreadable model
python3 -I "$ASM" --type nope --model "$FIX/valid/small.erd.json" --theme default --out "$TMP/n.html" >/dev/null 2>&1; [ $? = 1 ] || fail "assembler:unknown type" "exit status is not 1"
python3 -I "$ASM" --type erd --model "$TMP/missing.json" --theme default --out "$TMP/m.html" >/dev/null 2>&1; [ $? = 1 ] || fail "assembler:missing model" "exit status is not 1"
[ ! -e "$TMP/n.html" ] && [ ! -e "$TMP/m.html" ] || fail "assembler:errors" "a page was written"

# the plugin's folder works alone: a copy outside the repository writes the same page
cp -R "$PLUGIN" "$TMP/alone"
python3 -I "$ASM" --type erd --model "$FIX/valid/small.erd.json" --theme default --out "$TMP/inside.html" >/dev/null 2>&1 \
    && python3 -I "$TMP/alone/shared/scripts/artifact_page.py" --type erd --model "$FIX/valid/small.erd.json" --theme default --out "$TMP/outside.html" >/dev/null 2>&1 \
    && cmp -s "$TMP/inside.html" "$TMP/outside.html" || fail "assembler:plugin alone" "a copy of the plugin's folder does not write the same page"

# an unpinned or off-list external script is refused, nothing written
CP="$TMP/plugin-copy"; mkdir -p "$CP"; cp -R "$PLUGIN/shared" "$PLUGIN/skills" "$CP/"
for bad in 'https://cdn.jsdelivr.net/npm/elkjs/lib/elk.bundled.js' 'https://cdn.jsdelivr.net/npm/elkjs@0/lib/elk.bundled.js' 'https://example.org/elk.js'; do
    printf '{"scripts":[{"src":"%s"}]}\n' "$bad" > "$CP/skills/erd/assets/erd.json"
    rm -f "$TMP/bad.html"
    python3 -I "$ASM" --type erd --model "$FIX/valid/small.erd.json" --plugin-root "$CP" --theme default --out "$TMP/bad.html" >/dev/null 2>&1 && fail "assembler:external script" "accepted $bad"
    [ ! -e "$TMP/bad.html" ] || fail "assembler:external script" "a page was written for $bad"
done

# external scripts by name: resolved in shared/libraries.json, where the CDN rules apply too
printf '{"scripts":["nosuch"]}\n' > "$CP/skills/erd/assets/erd.json"
rm -f "$TMP/lib.html"
msg=$(python3 -I "$ASM" --type erd --model "$FIX/valid/small.erd.json" --plugin-root "$CP" --theme default --out "$TMP/lib.html" 2>&1) && fail "assembler:unknown library" "accepted"
[ ! -e "$TMP/lib.html" ] || fail "assembler:unknown library" "a page was written"
printf '%s' "$msg" | grep -qF 'type erd' && printf '%s' "$msg" | grep -qF 'nosuch' || fail "assembler:unknown library" "message does not name the type and the script: $msg"
printf '{"scripts":["elkjs"]}\n' > "$CP/skills/erd/assets/erd.json"
python3 -I "$ASM" --type erd --model "$FIX/valid/small.erd.json" --plugin-root "$CP" --theme default --out "$TMP/lib.html" >/dev/null 2>&1 || fail "assembler:library" "build failed"
grep -q 'src="https://cdn.jsdelivr.net/npm/elkjs@0.11.1/lib/elk.bundled.js" integrity="sha384-' "$TMP/lib.html" || fail "assembler:library" "the named script is not loaded with its digest"
printf '{"loose":{"src":"https://cdn.jsdelivr.net/npm/elkjs/lib/elk.bundled.js"}}\n' > "$CP/shared/libraries.json"
printf '{"scripts":["loose"]}\n' > "$CP/skills/erd/assets/erd.json"
rm -f "$TMP/lib.html"
python3 -I "$ASM" --type erd --model "$FIX/valid/small.erd.json" --plugin-root "$CP" --theme default --out "$TMP/lib.html" >/dev/null 2>&1 && fail "assembler:unpinned library" "accepted"
[ ! -e "$TMP/lib.html" ] || fail "assembler:unpinned library" "a page was written"

# shared scripts (the "shared" list of assets/<type>.json): inlined once, in the order named, after the
# external scripts and before the type's own renderer; a missing file, a path leaving shared/ and a
# non-script stop the page, name the type and the file, and write nothing
printf '// shared-one\n' > "$CP/shared/one.js"
printf '// shared-two\n' > "$CP/shared/two.js"
printf 'not a script\n' > "$CP/shared/notes.txt"
printf '// outside\n' > "$CP/outside.js"
printf '{"scripts":[{"src":"https://cdn.jsdelivr.net/npm/elkjs@0.11.1/lib/elk.bundled.js"}],"shared":["two.js","one.js"]}\n' > "$CP/skills/erd/assets/erd.json"
python3 -I "$ASM" --type erd --model "$FIX/valid/small.erd.json" --plugin-root "$CP" --theme default --out "$TMP/shared.html" >/dev/null 2>&1 || fail "assembler:shared scripts" "build failed"
python3 -I - "$TMP/shared.html" <<'PY' || fail "assembler:shared scripts" "not inlined once, in the order named, between the external scripts and the renderer"
import sys
t = open(sys.argv[1]).read()
ext, two, one, rend = t.find("elk.bundled.js"), t.find("// shared-two"), t.find("// shared-one"), t.find("A.register('erd'")
sys.exit(0 if t.count("// shared-one") == 1 and t.count("// shared-two") == 1 and 0 < ext < two < one < rend else 1)
PY
for bad in gone.js ../outside.js notes.txt /etc/passwd; do
    printf '{"shared":["%s"]}\n' "$bad" > "$CP/skills/erd/assets/erd.json"
    rm -f "$TMP/shared-bad.html"
    msg=$(python3 -I "$ASM" --type erd --model "$FIX/valid/small.erd.json" --plugin-root "$CP" --theme default --out "$TMP/shared-bad.html" 2>&1) && fail "assembler:shared script $bad" "accepted"
    [ ! -e "$TMP/shared-bad.html" ] || fail "assembler:shared script $bad" "a page was written"
    printf '%s' "$msg" | grep -qF "type erd: shared script" || fail "assembler:shared script $bad" "message does not name the type: $msg"
    printf '%s' "$msg" | grep -qF "$bad" || fail "assembler:shared script $bad" "message does not name the file: $msg"
done
printf '{"shared":"one.js"}\n' > "$CP/skills/erd/assets/erd.json"
python3 -I "$ASM" --type erd --model "$FIX/valid/small.erd.json" --plugin-root "$CP" --theme default --out "$TMP/shared-bad.html" >/dev/null 2>&1 && fail "assembler:shared not a list" "accepted"

finish test-assembler
