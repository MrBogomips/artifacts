#!/usr/bin/env bash
# The plugin is plugins/artifacts/ and nothing else: the repository root holds no .claude-plugin/, the
# folder holds only the plugin's own entries, and its license is the repository's. An installation
# receives the whole folder, so a development file inside it reaches every user.
# Usage: validate-plugin-folder.sh [repository-root]
set -u
. "$(dirname "$0")/lib.sh"

BASE="${1:-$ROOT}"
FOLDER=plugins/artifacts

[ ! -e "$BASE/.claude-plugin" ] || fail ".claude-plugin" "the repository root is not a plugin: the manifest is in $FOLDER/"
[ -d "$BASE/$FOLDER" ] || { fail "$FOLDER" "missing"; finish validate-plugin-folder; }

for entry in "$BASE/$FOLDER"/* "$BASE/$FOLDER"/.[!.]*; do
    [ -e "$entry" ] || [ -L "$entry" ] || continue
    case "$(basename "$entry")" in
        .claude-plugin|shared|skills|README.md|LICENSE) ;;
        *) fail "$FOLDER/$(basename "$entry")" "not part of the plugin: every installation would receive it" ;;
    esac
done
for entry in .claude-plugin/plugin.json shared skills README.md LICENSE; do
    [ -e "$BASE/$FOLDER/$entry" ] || fail "$FOLDER/$entry" "missing"
done
cmp -s "$BASE/LICENSE" "$BASE/$FOLDER/LICENSE" || fail "$FOLDER/LICENSE" "differs from the repository's LICENSE"

finish validate-plugin-folder
