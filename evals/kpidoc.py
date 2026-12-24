"""Documentation generator for the adopted artifact types (python3, standard library only).

    python3 evals/kpi.py doc [<skill or type>] [--check] [--root <dir>]

An entry of evals/ is an artifact type, and its skill is the folder that holds skills/<skill>/assets/<type>.js.
For every type with an adopted entry in `evals/<type>/RESULTS.md` it renders, from the evaluation's summary
`evals/<type>/runs/<run-id>.json` (or from the validation entry) and with a fixed template:

  - the Performance section of `skills/<skill>/README.md`, between the markers
    `<!-- performance:start -->` and `<!-- performance:end -->`: the per-case figures for a skill that is
    its one type, else one table with a row per type;
  - the skills table of the plugin's `README.md`, between `<!-- skills:start -->` and `<!-- skills:end -->`,
    one row per adopted type sorted by name. A row's capability summary is `summary` in
    `skills/<skill>/assets/<type>.json`.

The adopted entry is the newest one of RESULTS.md whose `Decision:` line starts with `adopt`:
a baseline (`Decision: n/a`), a pending, `rework` or `reject` entry never counts. Nothing is computed
from the Markdown tables; the figures come from the JSON the evaluation wrote.

A validated type is not evaluated: the decision of its newest adopted entry starts with
`adopt (validated, not measured` and the entry carries `Plugin version:` and `Sample:` lines. It may name
an anchor, a type that itself has an adopted entry (`derived from <type>` in the decision, and an
`Anchor:` line). It needs no run and no summary JSON; its documentation reads "not measured".

Without `--check` the blocks are written (only when they differ). With `--check` nothing is written;
the exit status is 1 and the file is named when a block is missing or differs from what would be
generated. Exit status 2 means the inputs could not be read.
"""
import argparse
import json
import os
import re
import sys
from decimal import ROUND_HALF_UP, Decimal

PLUGIN = os.path.join("plugins", "artifacts")   # what an installation receives; the skills and their READMEs
DIFFICULTY = ("easy", "medium", "complex")
PERF_MARKERS = ("<!-- performance:start -->", "<!-- performance:end -->")
SKILLS_MARKERS = ("<!-- skills:start -->", "<!-- skills:end -->")
VALIDATED_PREFIX = "adopt (validated, not measured"
SKILLS_HEADER = ("| Type | What it produces | Tokens | Time | Evaluated |\n"
                 "|---|---|---:|---:|---|")


class DocError(Exception):
    """An input is missing or unreadable; the message names it."""


# ----------------------------------------------------------------------------- formatting

def quant(value, places):
    q = Decimal(1).scaleb(-places)
    return Decimal(repr(value)).quantize(q, rounding=ROUND_HALF_UP)


def fmt_int(n):
    return "{:,}".format(int(quant(n, 0)))


def fmt_seconds(ms):
    return "%s s" % (Decimal(repr(ms)) / Decimal(1000)).quantize(Decimal("0.1"), rounding=ROUND_HALF_UP)


def fmt_usd(x):
    return "$%s" % quant(x, 2)


def fmt_change(reduction):
    """Change with the plugin from a percent reduction: -59.0% when it saves, +1.8% when it costs."""
    if reduction is None:
        return "n/a"
    if reduction == 0:
        return "0.0%"
    return "%+.1f%%" % -reduction


def phrase(reduction, less, more):
    if reduction is None:
        return "no comparison for %s" % less
    if reduction > 0:
        return "%.1f%% %s" % (reduction, less)
    if reduction < 0:
        return "%.1f%% %s" % (-reduction, more)
    return "the same %s" % less.split(" ", 1)[-1]


def pair(without, with_, fmt, change):
    return "%s → %s (%s)" % (fmt(without), fmt(with_), fmt_change(change))


# ----------------------------------------------------------------------------- inputs

def read_text(path):
    try:
        with open(path, encoding="utf-8") as fh:
            return fh.read()
    except OSError as exc:
        raise DocError("%s: cannot read: %s" % (path, exc))


def adopted_entry(results_path):
    """The newest RESULTS.md entry whose decision is `adopt`, or None. Entries are `## <date>: ...`.

    An evaluation entry carries its `runId`; a validation entry (decision starting with VALIDATED_PREFIX)
    carries `validation: True`, its `sample`, `version` and, when it names one, `anchor` instead of a run."""
    text = read_text(results_path)
    entries, current = [], None
    for line in text.splitlines():
        head = re.match(r"^## (\d{4}-\d{2}-\d{2}):", line)
        if head:
            current = {"date": head.group(1), "decision": None, "runId": None,
                       "anchor": None, "sample": None, "version": None}
            entries.append(current)
            continue
        if current is None:
            continue
        decision = re.match(r"^Decision:\s*(.*)$", line)
        if decision and current["decision"] is None:
            current["decision"] = decision.group(1).strip()
        run = re.match(r"^Deliverables: `evals/results/([0-9A-Za-z_-]+)/`", line)
        if run:
            current["runId"] = run.group(1)
        for key, label in (("anchor", "Anchor"), ("sample", "Sample"), ("version", "Plugin version")):
            field = re.match(r"^- %s:\s*`?([^`\s]+)`?\s*$" % label, line)
            if field and current[key] is None:
                current[key] = field.group(1)
    adopted = [e for e in entries if e["decision"] and re.match(r"(?i)adopt\b", e["decision"])]
    if not adopted:
        return None
    entry = adopted[-1]
    entry["validation"] = entry["decision"].startswith(VALIDATED_PREFIX)
    if entry["validation"]:
        required = [("version", "Plugin version")]
        if "derived from" in entry["decision"]:
            required.insert(0, ("anchor", "Anchor"))
        for key, label in required:
            if not entry[key]:
                raise DocError("%s: the validation entry of %s has no `- %s:` line" % (results_path, entry["date"], label))
    elif not entry["runId"]:
        raise DocError("%s: the adopted entry of %s names no evaluation run (Deliverables line)"
                       % (results_path, entry["date"]))
    when = re.search(r"\((\d{4}-\d{2}-\d{2})\)", entry["decision"])
    entry["decisionDate"] = when.group(1) if when else entry["date"]
    return entry


def load_summary(path):
    try:
        with open(path, encoding="utf-8") as fh:
            summary = json.load(fh)
    except (OSError, ValueError) as exc:
        raise DocError("%s: cannot read the evaluation summary: %s" % (path, exc))
    if summary.get("baselineOnly") or summary.get("classification", {}).get("label") == "incomplete":
        raise DocError("%s: not a complete evaluation of the skill" % path)
    return summary


def types_of(root):
    """{artifact type: skill folder name}: every skills/<skill>/assets/<type>.json beside a <type>.js."""
    found = {}
    skills = os.path.join(root, PLUGIN, "skills")
    for skill in sorted(os.listdir(skills)) if os.path.isdir(skills) else []:
        assets = os.path.join(skills, skill, "assets")
        for name in sorted(os.listdir(assets)) if os.path.isdir(assets) else []:
            art_type, ext = os.path.splitext(name)
            if ext == ".json" and os.path.isfile(os.path.join(assets, art_type + ".js")):
                found[art_type] = skill
    return found


def type_summary(root, skill, art_type):
    """The one-line `summary` of a type's metadata."""
    path = os.path.join(root, PLUGIN, "skills", skill, "assets", art_type + ".json")
    try:
        value = json.loads(read_text(path)).get("summary")
    except (ValueError, AttributeError) as exc:
        raise DocError("%s: not valid JSON, or not an object: %s" % (path, exc))
    if not isinstance(value, str) or not value.strip():
        raise DocError("%s: no `summary`" % path)
    return value.strip()


# ----------------------------------------------------------------------------- templates

def case_order(name):
    tail = name.rsplit("-", 1)[-1]
    return (DIFFICULTY.index(tail) if tail in DIFFICULTY else len(DIFFICULTY), name)


def case_label(skill, name):
    prefix = skill + "-"
    return name[len(prefix):] if name.startswith(prefix) else name


def effort_text(effort):
    text = effort["requested"]
    if text == "not pinned" and effort["observed"]:
        text += " (observed %s)" % ", ".join(effort["observed"])
    return text


def render_performance(summary, decision):
    totals, red = summary["totals"]["arms"], summary["totals"]["reduction"]
    cls = summary["classification"]
    rows = []
    for name in sorted(summary["cases"], key=case_order):
        entry = summary["cases"][name]
        b, w, r = entry["arms"]["without"], entry["arms"]["with"], entry["reduction"]
        rows.append("| %s | %s | %s | %s |" % (
            case_label(summary["skill"], name),
            pair(b["tokens"]["median"], w["tokens"]["median"], fmt_int, r["tokens"]),
            pair(b["timeMs"]["median"], w["timeMs"]["median"], fmt_seconds, r["timeMs"]),
            pair(b["costPerRunUsd"]["median"], w["costPerRunUsd"]["median"], fmt_usd, r["costUsd"])))
    tb, tw = totals["without"], totals["with"]
    rows.append("| **Total** | %s | %s | %s |" % (
        pair(tb["tokens"], tw["tokens"], fmt_int, red["tokens"]),
        pair(tb["timeMs"], tw["timeMs"], fmt_seconds, red["timeMs"]),
        pair(tb["costPerRunUsd"], tw["costPerRunUsd"], fmt_usd, red["costUsd"])))
    result = cls["label"]
    if cls["unmetTargets"]:
        result += " (unmet: %s)" % ", ".join(cls["unmetTargets"])
    if cls["worseCases"]:
        result += "; worse: " + ", ".join("%s %s" % (case_label(summary["skill"], w_["case"]), w_["kpi"].replace("timeMs", "time"))
                                          for w_ in cls["worseCases"])
    tg = summary["targets"]
    lines = [
        PERF_MARKERS[0],
        "## Performance",
        "",
        "With the plugin, the same prompts took %s, %s and %s than without it (medians of %d runs per arm, summed over %d cases)." % (
            phrase(red["tokens"], "fewer tokens", "more tokens"),
            phrase(red["timeMs"], "less time", "more time"),
            phrase(red["costUsd"], "less cost", "more cost"),
            summary["runsPerArm"], len(summary["cases"])),
        "",
        "| Case | Tokens (without → with) | Time (without → with) | Cost per run (without → with) |",
        "|---|---:|---:|---:|",
    ] + rows + [
        "",
        "Tokens count input, cache and output over every model of the session; time is wall-clock; cost is in USD. Each case shows the median of its runs; the total adds the medians of the cases.",
        "",
        "- **Evaluated:** %s, plugin %s, model %s, effort %s, %d runs per arm." % (
            summary["date"], summary["pluginVersion"], summary["model"], effort_text(summary["effort"]), summary["runsPerArm"]),
        "- **Result:** %s; goal: at least %.1f%% fewer tokens and %.1f%% less time. **Decision:** adopt (%s)." % (
            result, tg["tokensPercent"], tg["timePercent"], decision["decisionDate"]),
        PERF_MARKERS[1],
    ]
    return "\n".join(lines)


def anchor_link(entry, types, prefix):
    """A Markdown link to the documentation of the anchor's skill."""
    anchor = entry["anchor"]
    return "[`%s`](%s%s/README.md)" % (anchor, prefix, types[anchor])


def render_validated(entry, types):
    """The Performance section of a one-type skill validated on a sample page, not measured."""
    derived = ""
    if entry["anchor"]:
        derived = ("This skill is derived from %s: it reuses that type's renderer, layout and model "
                   "conventions, whose measured performance is on its page. " % anchor_link(entry, types, "../"))
    return "\n".join([
        PERF_MARKERS[0],
        "## Performance",
        "",
        "Not measured. %sA person validated a sample page on %s (plugin %s). **Decision:** adopt (validated, "
        "not measured)." % (derived, entry["decisionDate"], entry["version"]),
        PERF_MARKERS[1],
    ])


def type_row(art_type, item, types):
    entry = item["decision"]
    if entry["validation"]:
        derived = ", derived from %s" % anchor_link(entry, types, "../") if entry["anchor"] else ""
        return "| `%s` | not measured | not measured | not measured | %s | validated %s%s |" % (
            art_type, entry["version"], entry["decisionDate"], derived)
    summary = item["summary"]
    totals, red = summary["totals"]["arms"], summary["totals"]["reduction"]
    tb, tw = totals["without"], totals["with"]
    return "| `%s` | %s | %s | %s | %s | %s |" % (
        art_type,
        pair(tb["tokens"], tw["tokens"], fmt_int, red["tokens"]),
        pair(tb["timeMs"], tw["timeMs"], fmt_seconds, red["timeMs"]),
        pair(tb["costPerRunUsd"], tw["costPerRunUsd"], fmt_usd, red["costUsd"]),
        summary["pluginVersion"], summary["date"])


def render_type_table(items, types):
    """The Performance section of a skill of several types: one row per adopted type."""
    return "\n".join([
        PERF_MARKERS[0],
        "## Performance",
        "",
        "Each measured type against the same prompts without the plugin: the medians of its test cases, "
        "added up. Tokens count input, cache and output; time is wall-clock; cost is in USD. A type reading "
        "\"not measured\" was validated by a person on a sample page.",
        "",
        "| Type | Tokens (without → with) | Time (without → with) | Cost per run (without → with) "
        "| Plugin version | Date |",
        "|---|---:|---:|---:|---|---|",
    ] + [type_row(t, items[t], types) for t in sorted(items)] + [PERF_MARKERS[1]])


def render_section(skill, items, types):
    """The Performance section of a skill from its adopted types {type: item}."""
    if [t for t, s in types.items() if s == skill] != [skill]:
        return render_type_table(items, types)
    item = items[skill]
    if item["decision"]["validation"]:
        return render_validated(item["decision"], types)
    return render_performance(item["summary"], item["decision"])


NOT_MEASURED_NOTE = ('A row reading "not measured" is a type a person validated on a sample page; one derived '
                     'from another type names it, and that type\'s figures are on its skill\'s page.')


def render_row(r, types):
    link = "| [`%s`](skills/%s/README.md) | %s" % (r["type"], types[r["type"]], r["summary"])
    if r.get("validated"):
        how = "derived from %s" % anchor_link(r, types, "skills/") if r["anchor"] else "validated"
        return "%s | not measured | not measured | %s, %s |" % (link, r["date"], how)
    return "%s | %s | %s | %s |" % (link, fmt_change(r["red"]["tokens"]), fmt_change(r["red"]["timeMs"]), r["date"])


def render_skills(rows, types):
    if not rows:
        body = "No skill has an adopted evaluation yet."
    else:
        body = SKILLS_HEADER + "\n" + "\n".join(render_row(r, types) for r in rows)
        if any(r.get("validated") for r in rows):
            body += "\n\n" + NOT_MEASURED_NOTE
    return "\n".join([SKILLS_MARKERS[0], body, SKILLS_MARKERS[1]])


# ----------------------------------------------------------------------------- files

def replace_block(path, text, markers, block):
    """The file's text with the block between the markers replaced; raises DocError without markers."""
    start, end = markers
    if text.count(start) != 1 or text.count(end) != 1 or text.index(start) > text.index(end):
        raise DocError("%s: needs exactly one pair of markers %s ... %s, in that order" % (path, start, end))
    i, j = text.index(start), text.index(end) + len(end)
    return text[:i] + block + text[j:]


def types_with_results(root):
    evals = os.path.join(root, "evals")
    if not os.path.isdir(evals):
        raise DocError("%s: no evals folder" % evals)
    return sorted(d for d in os.listdir(evals)
                  if d != "results" and os.path.isfile(os.path.join(evals, d, "RESULTS.md")))


def collect(root, types):
    """For each type with an adopted evaluation or validation: its summary (none for a validation) and
    decision. The anchor of a validation must itself be in the result."""
    found = {}
    for art_type in types_with_results(root):
        results = os.path.join(root, "evals", art_type, "RESULTS.md")
        entry = adopted_entry(results)
        if entry is None:
            continue
        if art_type not in types:
            raise DocError("%s: no skill holds assets/%s.js and assets/%s.json" % (results, art_type, art_type))
        summary = None if entry["validation"] else load_summary(
            os.path.join(root, "evals", art_type, "runs", entry["runId"] + ".json"))
        found[art_type] = {"summary": summary, "decision": entry, "results": results}
    for art_type, item in found.items():
        entry = item["decision"]
        anchor = entry["anchor"]
        if entry["validation"] and anchor and (anchor == art_type or anchor not in found):
            raise DocError("%s: the anchor `%s` of the validation of %s is not a type with an adopted entry"
                           % (item["results"], anchor, entry["date"]))
    return found


def table_row(root, art_type, item, types):
    entry = item["decision"]
    row = {"type": art_type, "summary": type_summary(root, types[art_type], art_type)}
    if entry["validation"]:
        row.update(date=entry["decisionDate"], validated=True, anchor=entry["anchor"])
    else:
        row.update(date=item["summary"]["date"], red=item["summary"]["totals"]["reduction"])
    return row


def plan(root, only):
    """The files to bring up to date: {path: new text}, from the adopted entries. `only` names a skill or a
    type: only that skill's README is written."""
    types = types_of(root)
    found = collect(root, types)
    by_skill = {}
    for art_type, item in found.items():
        by_skill.setdefault(types[art_type], {})[art_type] = item
    wanted = None
    if only:
        wanted = only if only in by_skill else types.get(only) if only in found else None
        if wanted is None:
            raise DocError("evals/%s: no adopted evaluation or validation in RESULTS.md (a `Decision:` line "
                           "starting with `adopt`)" % only)
    out = {}
    for skill, items in sorted(by_skill.items()):
        if wanted and skill != wanted:
            continue
        readme = os.path.join(root, PLUGIN, "skills", skill, "README.md")
        out[readme] = replace_block(readme, read_text(readme), PERF_MARKERS, render_section(skill, items, types))
    readme = os.path.join(root, PLUGIN, "README.md")
    rows = [table_row(root, t, found[t], types) for t in sorted(found)]
    out[readme] = replace_block(readme, read_text(readme), SKILLS_MARKERS, render_skills(rows, types))
    return out


def relative(root, path):
    return os.path.relpath(path, root)


def main(argv):
    p = argparse.ArgumentParser(prog="kpi.py doc", description=__doc__.split("\n")[0])
    p.add_argument("skill", nargs="?", help="a skill or type: only that skill's README (the skills table is always checked)")
    p.add_argument("--check", action="store_true", help="write nothing; fail naming each file that is out of date")
    p.add_argument("--root", default=os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
                   help="repository root (default: the one holding this script)")
    args = p.parse_args(argv)
    root = os.path.abspath(args.root)
    try:
        wanted = plan(root, args.skill)
        stale = [path for path, text in wanted.items() if read_text(path) != text]
    except DocError as exc:
        print("kpi.py doc: %s" % exc, file=sys.stderr)
        return 2
    if args.check:
        for path in stale:
            print("%s: out of date with the adopted evaluation; run `python3 evals/kpi.py doc`" % relative(root, path))
        return 1 if stale else 0
    for path, text in sorted(wanted.items()):
        if path in stale:
            with open(path, "w", encoding="utf-8", newline="\n") as fh:
                fh.write(text)
        print("%s: %s" % (relative(root, path), "updated" if path in stale else "unchanged"))
    return 0
