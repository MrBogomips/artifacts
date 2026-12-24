#!/usr/bin/env bash
# plugin.json is valid and complete, and the repository publishes no marketplace of its own: the plugin
# is listed in the mrbogomips marketplace only. A skill's description stays within the 1024 characters a skill may have.
set -u
. "$(dirname "$0")/lib.sh"
need jq

MANIFEST="${1:-$PLUGIN/.claude-plugin/plugin.json}"
P="${MANIFEST#"$ROOT"/}"

[ -f "$MANIFEST" ] || { fail "$P" "missing"; finish validate-manifests; }
jq -e . "$MANIFEST" >/dev/null 2>&1 || { fail "$P" "not valid JSON"; finish validate-manifests; }
for market in "$(dirname "$MANIFEST")/marketplace.json" "$PLUGIN/.claude-plugin/marketplace.json"; do
    [ ! -e "$market" ] || fail "${market#"$ROOT"/}" "the plugin is listed in the mrbogomips marketplace only"
done

for field in name version description license; do
    v=$(jq -r --arg f "$field" '.[$f] // "" | if type=="string" then . else "" end' "$MANIFEST")
    [ -n "$v" ] || fail "$P" "missing or empty \"$field\""
done
jq -e '(.author | type == "object") and ((.author.name // "") != "")' "$MANIFEST" >/dev/null 2>&1 \
    || fail "$P" "missing author with a name"

pver=$(jq -r '.version // ""' "$MANIFEST")
printf '%s' "$pver" | grep -Eq '^[0-9]+\.[0-9]+\.[0-9]+$' \
    || fail "$P" "version \"$pver\" is not MAJOR.MINOR.PATCH"

for skill in "$(dirname "$MANIFEST")"/../skills/*/SKILL.md; do
    [ -f "$skill" ] || continue
    n=$(sed -n 's/^description: *//p' "$skill" | head -1 | sed 's/^"//; s/"$//' | tr -d '\n' | wc -m | tr -d ' ')
    { [ "$n" -gt 0 ] && [ "$n" -le 1024 ]; } || fail "skills/$(basename "$(dirname "$skill")")/SKILL.md" "description of $n characters, 1 to 1024 allowed"
done

finish validate-manifests
