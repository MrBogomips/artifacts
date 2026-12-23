#!/usr/bin/env python3
"""Assemble an artifact page (python3, standard library only).

    artifact_page.py <model> [--theme <name|file>] [--out <file>] [--type <type>]

The type is the one whose model suffix the file name ends with, the longest winning, unless --type names
it (`--model <file>` is accepted for the positional model). The theme is the one named, else the one the
project records (project_theme.py). The page is written to --out, else beside the model with the final
`.json` of its name replaced by `.html`; the command prints its path, then `theme: <name|file>`,
then one `warning: ` line per finding of the type's validator (points to decide, not errors).

The validator of the type checks the model, the theme is checked against the default theme's token set,
and ONE html file is written with the theme, page styles, scripts and the model inlined. Nothing is
written unless every check passes; on failure every problem is printed. Exit status: 0 written, 1 a
problem, 2 a usage error, 3 no theme named and none usable recorded (see references/theme-choice.md).

Inlining order: theme style first (an @import, when the theme has one, must open its stylesheet), page
style, the type's styles (the shared ones of its "styles" list, then assets/<type>.css), core.js, chrome.js,
board.js, the type's external scripts, the type's shared scripts (the "shared" list of its manifest, in the
order named), the type renderer (its helper files first, in name order, then <type>.js), the part of the
type's metadata the page reads (languages, edits), for a type that saves its page the shell it is made
from, the model as JSON, then the boot call. A theme may name system fonts only and import nothing; one
that loads fonts loads them from Google Fonts only.

Every style, script and model block has a fixed id, so that shared/page/save.js can write the same document
again from a changed model and the page's own parts, never from the live page.
"""
import argparse
import html
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import artifact_types  # noqa: E402
import model_checks  # noqa: E402
import project_theme  # noqa: E402
import theme_tokens  # noqa: E402
from page_errors import AssemblyError, NoThemeError, atomic_write, read_text  # noqa: E402

THEME_NAME = re.compile(r"^[a-z0-9][a-z0-9-]*$")
PLACEHOLDER = re.compile(r"\{\{([A-Z_]+)\}\}")
CHOICE_RULES = os.path.join(os.path.dirname(HERE), "references", "theme-choice.md")


def resolve_theme(root, theme):
    """(path, display name) of a theme given by shipped name or by file path."""
    if THEME_NAME.match(theme) and os.path.sep not in theme:
        shipped = os.path.join(root, "shared", "themes", theme + ".css")
        if os.path.isfile(shipped):
            return shipped, theme
        if not os.path.isfile(theme):
            known = sorted(f[:-4] for f in os.listdir(os.path.join(root, "shared", "themes")) if f.endswith(".css"))
            raise AssemblyError(["theme \"%s\" is neither a shipped theme (%s) nor a file" % (theme, ", ".join(known))])
    if os.path.isfile(theme):
        return theme, theme
    raise AssemblyError(["theme file %s does not exist" % theme])


def recorded_theme():
    """The theme of the project's record, or NoThemeError when there is none that can be used."""
    try:
        value = project_theme.recorded_theme(project_theme.project_root())
    except (project_theme.ThemeError, OSError) as exc:
        value, why = None, str(exc)
    else:
        why = "no theme was named and the project records none"
    if value is None:
        raise NoThemeError(["%s; follow %s" % (why, CHOICE_RULES)])
    return value


def script_tag(s):
    attrs = ' src="%s"' % html.escape(s["src"], quote=True)
    if s.get("integrity"):
        attrs += ' integrity="%s" crossorigin="anonymous"' % html.escape(s["integrity"], quote=True)
    return "<script%s></script>" % attrs


def safe_inline(text, closer, label, problems):
    if re.search(r"</\s*%s" % closer, text, re.I):
        problems.append("%s contains </%s, which cannot be inlined" % (label, closer))
    return text


def json_for_script(model):
    """JSON safe inside <script type=application/json>: no early close, no HTML comment opener."""
    text = json.dumps(model, ensure_ascii=False, indent=1, sort_keys=False, allow_nan=False)
    return (text.replace("<", "\\u003c").replace(">", "\\u003e").replace("&", "\\u0026")
            .replace("\u2028", "\\u2028").replace("\u2029", "\\u2029"))


def shell_json(shell):
    """The page template as JSON for the Save code: its placeholders are written so that none appears as such
    in the finished page ("{{" as "\\u007b{"), and the JSON gives the template back whole."""
    return json_for_script(shell).replace("{{", "\\u007b{")


def saving_blocks(shell, script_tags):
    """What save.js writes the page again from: the shell, and the external script tags exactly as they are
    in the page (it takes nothing of the live page, where a host may have added scripts of its own)."""
    return (block('<script type="application/json" id="shell">', shell_json(shell))
            + block('<script type="application/json" id="externals">', json_for_script(script_tags)))


def model_title(model):
    """The title of a model: its own `title`, or `meta.title` for a type whose model has a meta section."""
    if isinstance(model.get("title"), str):
        return model["title"]
    meta = model.get("meta")
    if isinstance(meta, dict) and isinstance(meta.get("title"), str):
        return meta["title"]
    return ""


def page_language(meta, model):
    """The language of the page: the model's meta.lang when the type lists it, else the type's first."""
    langs = meta.get("languages") or ["en"]
    asked = (model.get("meta") or {}).get("lang") if isinstance(model.get("meta"), dict) else None
    return asked if asked in langs else langs[0]


def block(open_tag, text):
    """One inlined block, in the form save.js writes it again."""
    return "%s\n%s\n</%s>\n" % (open_tag, text, "style" if open_tag.startswith("<style") else "script")


def assemble(root, art_type, model_path, theme, problems=None, findings=None):
    """Return the page as text, or raise AssemblyError with every problem. The validator's findings on a
    valid model (points for a person to decide) are added to the list `findings`."""
    problems = [] if problems is None else problems
    type_dir = artifact_types.type_folder(root, art_type)

    # model
    model = None
    raw = read_text(model_path, problems, "the model")
    if raw is not None:
        try:
            model = model_checks.load_json(raw)
        except ValueError as exc:
            problems.append("%s: the model is not valid JSON: %s" % (model_path, exc))
        if model is not None and not isinstance(model, dict):
            problems.append("%s: the model must be a JSON object" % model_path)
            model = None
        if model is not None:
            # values no page can carry, whatever the type's validator checks
            found = []
            model_checks.scan_values(model, "model", found)
            problems.extend("%s: %s" % (model_path, f) for f in found)
            if found:
                model = None
    validator = artifact_types.load_validator(type_dir, art_type, problems)
    if model is not None and validator is not None:
        try:
            errors = validator.validate(model)
            problems.extend("%s: %s" % (model_path, err) for err in errors)
            if not errors and findings is not None and hasattr(validator, "warnings"):
                findings.extend(validator.warnings(model))
        except Exception as exc:  # a model of a shape the validator did not expect is a problem, not a crash
            problems.append("%s: the validator could not read this model (%s: %s)" % (model_path, type(exc).__name__, exc))

    # theme
    theme_text = None
    try:
        theme_path, theme_name = resolve_theme(root, theme)
    except AssemblyError as exc:
        problems.extend(exc.problems)
        theme_path = None
    if theme_path:
        theme_text = read_text(theme_path, problems, "the theme")
        default_text = read_text(os.path.join(root, "shared", "themes", "default.css"), problems, "the default theme")
        if theme_text is not None and default_text is not None:
            for p in theme_tokens.missing_tokens(default_text, theme_text):
                problems.append("theme %s: %s" % (theme_path, p))

    # parts
    page_part = lambda name, what: read_text(os.path.join(root, "shared", "page", name), problems, what)
    shell = page_part("shell.html", "the page shell")
    page_css = page_part("page.css", "the page styles")
    core_js = page_part("core.js", "the page core")
    chrome_js = page_part("chrome.js", "the page chrome")
    board_js = page_part("board.js", "the question page bridge")
    type_js = artifact_types.read_renderer(type_dir, art_type, problems)
    manifest = artifact_types.read_manifest(type_dir, art_type, problems)
    scripts = artifact_types.resolve_scripts(root, art_type, manifest.get("scripts", []), problems)
    shared_names = manifest.get("shared", [])
    shared_parts = artifact_types.read_shared_scripts(root, art_type, shared_names, problems)
    type_css = artifact_types.read_type_styles(root, type_dir, art_type, manifest, problems)
    type_meta = artifact_types.page_meta(manifest, art_type, problems)

    if problems or None in (shell, page_css, core_js, chrome_js, board_js, type_js, shared_parts, theme_text, model):
        raise AssemblyError(problems)
    if not isinstance(model, dict):
        raise AssemblyError(["%s: the model must be a JSON object" % model_path])

    for text, closer, label in ((theme_text, "style", "the theme"), (page_css, "style", "page.css"),
                                (core_js, "script", "core.js"), (chrome_js, "script", "chrome.js"),
                                (board_js, "script", "board.js"),
                                (type_js, "script", "the renderer"), (type_css, "style", "the type styles")):
        safe_inline(text, closer, label, problems)
    for name, text in zip(shared_names, shared_parts):
        safe_inline(text, "script", "shared/%s" % name, problems)
    if problems:
        raise AssemblyError(problems)

    title = model_title(model)
    desc = model.get("description") if isinstance(model.get("description"), str) else ""
    saves = "page/save.js" in shared_names
    values = {
        "LANG": html.escape(page_language(type_meta, model), quote=True),
        "TITLE": html.escape(title),
        "TYPE": html.escape(art_type, quote=True),
        "DESCRIPTION": ('      <p class="page-desc">%s</p>' % html.escape(desc)) if desc else "",
        "THEME_CSS": theme_text,
        "PAGE_CSS": page_css,
        "CORE_JS": core_js,
        "CHROME_JS": chrome_js,
        "BOARD_JS": board_js,
        "EXTERNAL_SCRIPTS": "\n".join(script_tag(s) for s in scripts),
        "TYPE_JS": "\n".join(shared_parts + [type_js]),
        "TYPE_STYLE": block('<style id="type">', type_css) if type_css else "",
        "TYPE_META_BLOCK": block('<script type="application/json" id="type-meta">', json_for_script(type_meta)) if type_meta else "",
        "SHELL_BLOCK": saving_blocks(shell, [script_tag(x) for x in scripts]) if saves else "",
        "MODEL_JSON": json_for_script(model),
    }
    unknown = sorted(set(PLACEHOLDER.findall(shell)) - set(values))
    if unknown:
        raise AssemblyError(["shell.html uses unknown placeholders: %s" % ", ".join(unknown)])
    # one pass: substituted content is never scanned again for placeholders
    return PLACEHOLDER.sub(lambda m: values[m.group(1)], shell)


def parse_args(argv):
    p = argparse.ArgumentParser(description="Assemble an artifact page from a data model.")
    p.add_argument("model_file", nargs="?", metavar="model", help="the model file")
    p.add_argument("--model", help="the model file (same as the positional argument)")
    p.add_argument("--type", help="artifact type (default: from the model file's name)")
    p.add_argument("--theme", help="a shipped theme name (default, alt) or a theme file (default: the project's record)")
    p.add_argument("--out", help="the output html file (default: beside the model, .json replaced by .html)")
    p.add_argument("--plugin-root", default=os.path.dirname(os.path.dirname(HERE)),
                   help="the plugin root (default: derived from this script's location)")
    args = p.parse_args(argv)
    if (args.model_file is None) == (args.model is None):
        p.error("name one model file")
    args.model = args.model or args.model_file
    return args


def output_path(model, out):
    """Where the page goes; refuses the model itself."""
    if not out:
        out = (model[:-len(".json")] if model.endswith(".json") else model) + ".html"
    out = os.path.abspath(out)
    if os.path.exists(out) and os.path.exists(model) and os.path.samefile(out, model):
        raise AssemblyError(["%s is the model itself: name another file with --out" % out])
    return out


def write_page(out, page):
    atomic_write(out, page)


def printable():
    """Whatever the terminal's encoding, a message is printed (an escape in place of a character it lacks)."""
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            stream.reconfigure(errors="backslashreplace")


def main(argv):
    printable()
    args = parse_args(argv)
    findings = []
    try:
        art_type = args.type or artifact_types.infer_type(args.plugin_root, args.model)
        out = output_path(args.model, args.out)
        theme = args.theme or recorded_theme()
        write_page(out, assemble(args.plugin_root, art_type, args.model, theme, findings=findings))
    except AssemblyError as exc:
        for problem in exc.problems:
            print("error: %s" % problem, file=sys.stderr)
        print("no page written (%d problem%s)" % (len(exc.problems), "" if len(exc.problems) == 1 else "s"),
              file=sys.stderr)
        return exc.status
    except Exception as exc:  # last resort: a model of an unforeseen shape ends in a message, never a traceback
        print("error: unexpected failure (%s: %s); the model may have a shape this version cannot read" % (type(exc).__name__, exc),
              file=sys.stderr)
        print("no page written (1 problem)", file=sys.stderr)
        return 1
    print(out)
    print("theme: %s" % theme)
    for finding in findings:
        print("warning: %s" % finding)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
