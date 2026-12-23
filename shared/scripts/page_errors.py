"""What the page assembler, its type loader and read_back.py share (python3, standard library only)."""
import os
import tempfile


class AssemblyError(Exception):
    """Carries every problem found; nothing is written."""

    status = 1

    def __init__(self, problems):
        super().__init__("; ".join(problems))
        self.problems = problems


class NoThemeError(AssemblyError):
    """No theme is named and the project has no usable record of one."""

    status = 3


def read_text(path, problems, what):
    try:
        with open(path, encoding="utf-8") as fh:
            return fh.read()
    except (OSError, UnicodeDecodeError) as exc:
        problems.append("%s: cannot read %s: %s" % (path, what, getattr(exc, "strerror", None) or exc))
        return None


def atomic_write(path, text):
    """Replace `path` with `text` whole or not at all: the text is encoded first, written to a temporary file
    beside the target and moved over it. Raises AssemblyError, leaving the target as it was."""
    try:
        data = text.encode("utf-8")
    except UnicodeEncodeError as exc:
        raise AssemblyError(["cannot write %s: the text holds a character that cannot be encoded (%s)" % (path, exc.reason)])
    folder = os.path.dirname(os.path.abspath(path))
    tmp = None
    try:
        os.makedirs(folder, exist_ok=True)
        fd, tmp = tempfile.mkstemp(dir=folder, prefix=".%s." % os.path.basename(path), suffix=".tmp")
        with os.fdopen(fd, "wb") as fh:
            fh.write(data)
        if os.path.exists(path):
            os.chmod(tmp, os.stat(path).st_mode & 0o7777)
        else:
            umask = os.umask(0)
            os.umask(umask)
            os.chmod(tmp, 0o666 & ~umask)
        os.replace(tmp, path)
        tmp = None
    except OSError as exc:
        raise AssemblyError(["cannot write %s: %s" % (path, exc.strerror or exc)])
    finally:
        if tmp and os.path.exists(tmp):
            os.unlink(tmp)
