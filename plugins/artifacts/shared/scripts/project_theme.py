#!/usr/bin/env python3
"""The theme of a project's artifacts, recorded in the project's instructions file.

Usage:
    project_theme.py get
    project_theme.py set <theme>

The record is one list item, `- artifacts theme: <theme>`, under a `## Artifacts` heading of
`AGENTS.md` (else `CLAUDE.md`, else a new `CLAUDE.md`) at the project root. <theme> is a shipped theme
name (`default`, `alt`) or the path of a theme file relative to the project root. The project root is the
root of the working directory's git repository, or the working directory outside a repository.

get   prints the value to pass to artifact_page.py --theme (a shipped name as is, a path made absolute
      from the project root) and exits 0. Exits 3 and prints nothing when no line is recorded; exits 1
      and says why when the line names a file that does not exist.
set   validates <theme> (a shipped name, or an existing file inside the project root), then adds or
      replaces the line and prints the file written. Exits 1 and says why when it cannot. It does not
      check the theme's tokens: the page assembler does, and `set` runs after a page was produced.

Standard library only. A symbolic link is never written through: its target is written, and only when
the target lies inside the project root.
"""
import os
import re
import subprocess
import sys

KEY = "artifacts theme:"
LINE_RE = re.compile(r"^\s*[-*+]\s+artifacts theme:[ \t]*(\S.*?)\s*$")
HEADING_RE = re.compile(r"^##[ \t]+Artifacts[ \t]*$")
ANY_HEADING_RE = re.compile(r"^#{1,2}[ \t]")
ITEM_RE = re.compile(r"^[-*+][ \t]")
FENCE_RE = re.compile(r"^\s*(```|~~~)")
INSTRUCTION_FILES = ("AGENTS.md", "CLAUDE.md")
EXIT_ABSENT = 3


class ThemeError(Exception):
    """A problem reported to the user; the script exits 1."""


def project_root():
    cwd = os.getcwd()
    try:
        out = subprocess.run(["git", "rev-parse", "--show-toplevel"], cwd=cwd, capture_output=True,
                             text=True, check=True).stdout.strip()
        if out:
            return os.path.realpath(out)
    except (OSError, subprocess.CalledProcessError):
        pass
    return os.path.realpath(cwd)


def shipped_themes():
    plugin = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    folder = os.path.join(plugin, "shared", "themes")
    try:
        return sorted(f[:-4] for f in os.listdir(folder) if f.endswith(".css"))
    except OSError:
        return ["default", "alt"]


def read_text(path):
    with open(path, encoding="utf-8", newline="") as fh:
        return fh.read()


def find_recorded(root):
    """(file path, line index, value) of the first recorded line in AGENTS.md then CLAUDE.md, or None."""
    for name in INSTRUCTION_FILES:
        path = os.path.join(root, name)
        if not os.path.isfile(path):
            continue
        try:
            lines = read_text(path).splitlines()
        except (OSError, UnicodeDecodeError):
            continue
        for index, line in enumerate(lines):
            match = LINE_RE.match(line)
            if match:
                return path, index, match.group(1).strip("`").strip()
    return None


def recorded_theme(root):
    """The theme the project records, as artifact_page.py --theme takes it (a shipped name as is, a path
    made absolute from the root), or None; ThemeError when the record names a file that does not exist."""
    found = find_recorded(root)
    if not found:
        return None
    value = found[2]
    if value in shipped_themes():
        return value
    path = value if os.path.isabs(value) else os.path.join(root, value)
    if not os.path.isfile(path):
        raise ThemeError("the project theme line in %s names %s, which does not exist; "
                         "ask the user for a theme" % (found[0], path))
    return os.path.abspath(path)


def cmd_get(root):
    value = recorded_theme(root)
    if value is None:
        return EXIT_ABSENT
    print(value)
    return 0


def validated_value(root, theme):
    """The text to record for <theme>: a shipped name, or a path inside the project relative to its root."""
    if theme in shipped_themes():
        return theme
    candidates = [theme] if os.path.isabs(theme) else [os.path.abspath(theme), os.path.join(root, theme)]
    for candidate in candidates:
        if os.path.isfile(candidate):
            real = os.path.realpath(candidate)
            if os.path.commonpath([root, real]) != root:
                raise ThemeError("the theme file %s is outside the project (%s): it cannot be recorded; "
                                 "keep the theme file inside the project to record it" % (theme, root))
            relative = os.path.relpath(os.path.abspath(candidate), root)
            return relative.replace(os.sep, "/")
    raise ThemeError("%s is neither a shipped theme (%s) nor an existing theme file"
                     % (theme, ", ".join(shipped_themes())))


def write_target(root, path):
    """The real file to write for an instructions file path; refuses a link that leaves the project."""
    real = os.path.realpath(path)
    if os.path.commonpath([root, real]) != root:
        raise ThemeError("%s is a link to %s, outside the project: nothing was written" % (path, real))
    if os.path.lexists(path) and not os.path.isfile(real):
        raise ThemeError("%s does not lead to a file (%s): nothing was written" % (path, real))
    return real


def eol_of(text):
    return "\r\n" if "\r\n" in text else "\n"


def insert_in_section(lines, record, eol):
    """lines (with endings) of a file that may hold a `## Artifacts` section; the lines with the record added."""
    start = None
    in_fence = False
    for index, line in enumerate(lines):
        if FENCE_RE.match(line):
            in_fence = not in_fence
        elif not in_fence and HEADING_RE.match(line.rstrip("\r\n")):
            start = index
            break
    if start is None:
        out = list(lines)
        if out and not out[-1].endswith("\n"):
            out[-1] += eol
        if out and out[-1].strip():
            out.append(eol)
        return out + ["## Artifacts" + eol, eol, record + eol]
    end = len(lines)
    in_fence = False
    for index in range(start + 1, len(lines)):
        if FENCE_RE.match(lines[index]):
            in_fence = not in_fence
        elif not in_fence and ANY_HEADING_RE.match(lines[index]):
            end = index
            break
    last_item = None
    for index in range(start + 1, end):
        if ITEM_RE.match(lines[index]):
            last_item = index
    out = list(lines)
    if last_item is not None:
        at = last_item + 1
        while at < end and lines[at].strip() and lines[at][0] in " \t":
            at += 1
    else:
        at = start + 1
        if at < end and not lines[at].strip():
            at += 1
    if at > 0 and not out[at - 1].endswith("\n"):
        out[at - 1] += eol
    new = [record + eol]
    if last_item is None and at < len(out) and out[at].strip():
        new.append(eol)
    return out[:at] + new + out[at:]


def cmd_set(root, theme):
    value = validated_value(root, theme)
    record = "- %s %s" % (KEY, value)
    found = find_recorded(root)
    if found:
        path = write_target(root, found[0])
        text = read_text(path)
        lines = text.splitlines(keepends=True)
        original = lines[found[1]]
        ending = original[len(original.rstrip("\r\n")):]
        lines[found[1]] = record + ending
        updated = "".join(lines)
    else:
        chosen = None
        for name in INSTRUCTION_FILES:
            if os.path.lexists(os.path.join(root, name)):
                chosen = os.path.join(root, name)
                break
        created = chosen is None
        if created:
            chosen = os.path.join(root, "CLAUDE.md")
        path = write_target(root, chosen)
        text = "" if created else read_text(path)
        updated = "".join(insert_in_section(text.splitlines(keepends=True), record, eol_of(text)))
        if created:
            print("created %s" % path, file=sys.stderr)
    with open(path, "w", encoding="utf-8", newline="") as fh:
        fh.write(updated)
    print(path)
    return 0


def main(argv):
    if len(argv) == 2 and argv[1] == "get":
        action = "get"
    elif len(argv) == 3 and argv[1] == "set" and argv[2]:
        action = "set"
    else:
        print(__doc__.strip().split("\n\n")[1], file=sys.stderr)
        return 2
    try:
        root = project_root()
        return cmd_get(root) if action == "get" else cmd_set(root, argv[2])
    except (ThemeError, OSError, UnicodeDecodeError) as exc:
        print("project_theme: %s" % exc, file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main(sys.argv))
