# Phase 3c: validate

For each new type that is not evaluated. The person looks at sample pages and decides: no baseline, no `evals/run.sh`. Requirements: the `skill-derivation` capability.

1. **Pages.** The sample model in `evals/<type>/sample/` covers every notation feature the proposal adds. Produce both pages into `_agents_workspace/<change-id>/sample/` (never committed); an invalid or missing model goes back to the builder.

   ```
   python3 plugins/artifacts/shared/scripts/artifact_page.py <model> --theme default --out _agents_workspace/<change-id>/sample/<name>.default.html
   python3 plugins/artifacts/shared/scripts/artifact_page.py <model> --theme alt --out _agents_workspace/<change-id>/sample/<name>.alt.html
   ```

2. **Show.** Open both (or give the paths), with one line per notation feature saying where it shows, what the review checked and what is not verified. Ask: accept, or what to fix. Never recommend or infer the answer.
3. **Accept.** Append to `evals/<type>/RESULTS.md` (heading `# Evaluation results: <type>` for a new file; version from `plugins/artifacts/.claude-plugin/plugin.json`; the `Anchor` line and `; derived from <anchor>` only when the proposal names an anchor):

   ```markdown
   ## <date>: validation

   - Plugin version: <version>
   - Anchor: `<anchor>`
   - Sample: `evals/<type>/sample/<model file>`
   - Rendered with: default and alt themes, light and dark

   Decision: adopt (validated, not measured; derived from <anchor>) (<date>). <the person's reason>
   ```

   Without an anchor the line starts `Decision: adopt (validated, not measured) (<date>).` `evals/kpi.py doc` and `tests/test-derived-samples.sh` read the prefix `adopt (validated, not measured`: do not reword it.
4. **Fix.** Builder fix round with the person's notes, then review again and validate again. Two rounds at most, counted apart from the review's; then back to `openspec-update-change`, with no archive.
