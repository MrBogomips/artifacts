# artifacts

The repository of `artifacts`, a Claude Code plugin that turns a request into a finished diagram, planning board or project report: ERDs, thirteen UML diagrams, agile and risk boards, roadmaps, schedules and status reports, each one a self-contained HTML page with the same look.

**[What it does and how to use it](plugins/artifacts/README.md)**

## Install

```
claude plugin marketplace add MrBogomips/claude-plugins
claude plugin install artifacts@mrbogomips
```

It needs Claude Code with plugin support and `python3` (3.8 or later). An installation receives `plugins/artifacts/` and nothing else of this repository.

## What is where

| Folder | Content |
|---|---|
| [`plugins/artifacts/`](plugins/artifacts/README.md) | The plugin: skills, page, themes and the scripts that write a page |
| `tests/` | The structural tests, and the browser tests run by hand |
| `evals/` | Sample models, testbeds and the results of the evaluations |
| `openspec/` | The specified behavior, and the changes that led to it |

## Development

From the root of the repository:

```
bash tests/run-structural-tests.sh   # manifest, themes, style source, page assembly, KPI tooling, documentation
bash evals/run.sh erd                # (or uml-class-diagram) measure a type against a no-plugin baseline (starts real sessions)
python3 evals/kpi.py doc             # regenerate the skills table and the Performance sections
```

`AGENTS.md` holds the conventions. License: [MIT](LICENSE).
