# Choosing the project's theme

You are here because the assembler ended with exit 3 (no theme recorded, or the recorded theme file is gone: say so), or because the user wants another theme from now on.

1. **Pick.** A theme named in the request (`default`, `alt` or a theme file) is the answer: do not ask. Otherwise ask one question: `default` (system fonts, recommended), `alt` (solid header bands, Google Fonts) or the path of a theme file kept in the project. Say where the answer is recorded: `AGENTS.md`, else `CLAUDE.md`, created when missing. If you cannot ask (headless or evaluation run), use `default` and skip step 3.
2. **Produce** the page with `--theme <answer>`. If the theme is rejected, show what is missing, ask for another and record nothing.
3. **Record**, only after the page exists: `python3 "${CLAUDE_PLUGIN_ROOT}/shared/scripts/project_theme.py" set <theme>`. It exits 1 for a file outside the project: the page stands, tell the user why it was not recorded. Report the theme used and the file it printed.
