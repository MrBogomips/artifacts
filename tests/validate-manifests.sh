#!/usr/bin/env bash
# plugin.json is valid and complete, and the repository publishes no marketplace of its own: the plugin
# is listed in the mrbogomips marketplace only.
set -u
. "$(dirname "$0")/lib.sh"
need jq

PLUGIN="${1:-$ROOT/.claude-plugin/plugin.json}"
MARKET="$(dirname "$PLUGIN")/marketplace.json"
P="${PLUGIN#"$ROOT"/}"

[ -f "$PLUGIN" ] || { fail "$P" "missing"; finish validate-manifests; }
jq -e . "$PLUGIN" >/dev/null 2>&1 || { fail "$P" "not valid JSON"; finish validate-manifests; }
[ ! -e "$MARKET" ] || fail "${MARKET#"$ROOT"/}" "the plugin is listed in the mrbogomips marketplace only"

for field in name version description license; do
    v=$(jq -r --arg f "$field" '.[$f] // "" | if type=="string" then . else "" end' "$PLUGIN")
    [ -n "$v" ] || fail "$P" "missing or empty \"$field\""
done
jq -e '(.author | type == "object") and ((.author.name // "") != "")' "$PLUGIN" >/dev/null 2>&1 \
    || fail "$P" "missing author with a name"

pver=$(jq -r '.version // ""' "$PLUGIN")
printf '%s' "$pver" | grep -Eq '^[0-9]+\.[0-9]+\.[0-9]+$' \
    || fail "$P" "version \"$pver\" is not MAJOR.MINOR.PATCH"

finish validate-manifests
