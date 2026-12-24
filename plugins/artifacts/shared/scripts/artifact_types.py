"""The artifact types of the plugin and their parts (python3, standard library only).

A type is described once, in skills/<skill>/assets/<type>.json, beside its renderer <type>.js:
    summary   one line: what it draws and from what
    models    the suffix of its model files (".usecase.uml.json")
    scripts   the external scripts it needs, by name in shared/libraries.json
    shared    files under shared/ that several types use, in the order they are inlined
    styles    stylesheets under shared/ that several types use, in the order they are inlined
    languages the codes of the interface languages, the first the default; the model's meta.lang picks one
    edits     what a viewer may change on the page: {kind: {"list": path of a list in the model, "fields": [...],
              "add": true, "remove": true}}; add and remove, false when absent, let elements be added and removed.
              The page (shared/page/edit.js) and shared/scripts/read_back.py read the same entry. A type
              that names it lists shared/page/edit.js in "shared"; no other type carries editing code.
Its validator is scripts/<type with hyphens as underscores>_model.py; a stylesheet assets/<type>.css of its
own is inlined after the shared ones.
"""
import importlib.util
import json
import os
import re

from page_errors import AssemblyError, read_text

ALLOWED_CDN = {
    "cdn.jsdelivr.net": re.compile(r"^/npm/(@[^/@]+/)?[^/@]+@\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?/"),
    "cdnjs.cloudflare.com": re.compile(r"^/ajax/libs/[^/]+/\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?/"),
    "unpkg.com": re.compile(r"^/(@[^/@]+/)?[^/@]+@\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?/"),
}


def find_types(root):
    """{type: skill folder}: every skills/<skill>/assets/<type>.js that is not a helper of another type."""
    skills = os.path.join(root, "skills")
    found = {}
    for skill in sorted(os.listdir(skills)) if os.path.isdir(skills) else []:
        assets = os.path.join(skills, skill, "assets")
        for name in sorted(os.listdir(assets)) if os.path.isdir(assets) else []:
            art_type, ext = os.path.splitext(name)
            if ext == ".js" and (art_type == skill or os.path.isfile(os.path.join(assets, art_type + ".json"))):
                found.setdefault(art_type, os.path.join(skills, skill))
    return found


def read_manifest(type_dir, art_type, problems):
    """The type's assets/<type>.json as a dictionary; empty when there is none or it cannot be used."""
    path = os.path.join(type_dir, "assets", "%s.json" % art_type)
    if not os.path.isfile(path):
        return {}
    text = read_text(path, problems, "the type manifest")
    try:
        data = json.loads(text) if text else {}
    except ValueError as exc:
        problems.append("%s: not valid JSON, or not an object: %s" % (path, exc))
        return {}
    if not isinstance(data, dict):
        problems.append("%s: not valid JSON, or not an object" % path)
        return {}
    return data


def infer_type(root, model_path):
    """The type whose model suffix is the longest one the file name ends with."""
    name = os.path.basename(model_path)
    suffixes = {}
    for art_type, type_dir in find_types(root).items():
        suffix = read_manifest(type_dir, art_type, []).get("models")
        if isinstance(suffix, str) and suffix:
            suffixes[suffix] = art_type
    matches = [s for s in suffixes if name.endswith(s)]
    if not matches:
        raise AssemblyError(["%s: the file name does not tell the artifact type (known suffixes: %s); name the "
                             "type with --type" % (model_path, ", ".join(sorted(suffixes)))])
    return suffixes[max(matches, key=len)]


def type_folder(root, art_type):
    found = find_types(root)
    if art_type not in found:
        raise AssemblyError(["unknown artifact type \"%s\" (known: %s)" % (art_type, ", ".join(sorted(found)))])
    return found[art_type]


def load_validator(type_dir, art_type, problems):
    """The type's validator module: validate(model) lists errors, an optional warnings(model) findings."""
    module_name = "%s_model" % art_type.replace("-", "_")  # a hyphenated type is an importable module
    path = os.path.join(type_dir, "scripts", "%s.py" % module_name)
    if not os.path.isfile(path):
        problems.append("%s: the artifact type has no validator" % path)
        return None
    spec = importlib.util.spec_from_file_location(module_name, path)
    module = importlib.util.module_from_spec(spec)
    try:
        spec.loader.exec_module(module)
    except Exception as exc:  # a broken validator must be reported, not crash the assembler
        problems.append("%s: cannot load the validator: %s" % (path, exc))
        return None
    if not callable(getattr(module, "validate", None)):
        problems.append("%s: the validator has no validate(model) function" % path)
        return None
    return module


def read_renderer(type_dir, art_type, problems):
    """The renderer's text: helper files assets/<type>-*.js in name order, then assets/<type>.js."""
    assets = os.path.join(type_dir, "assets")
    names = []
    if os.path.isdir(assets):
        names = sorted(n for n in os.listdir(assets) if n.startswith(art_type + "-") and n.endswith(".js"))
    names.append("%s.js" % art_type)
    parts = [read_text(os.path.join(assets, n), problems, "the renderer") for n in names]
    return None if None in parts else "\n".join(parts)


def check_external_scripts(scripts, problems):
    out = []
    for i, s in enumerate(scripts):
        src = s.get("src", "") if isinstance(s, dict) else ""
        m = re.match(r"^https://([^/]+)(/.*)$", src)
        if not m or m.group(1) not in ALLOWED_CDN:
            problems.append("external script %d (%s): must be an https URL on %s" % (i, src, ", ".join(sorted(ALLOWED_CDN))))
            continue
        if not ALLOWED_CDN[m.group(1)].match(m.group(2)):
            problems.append("external script %d (%s): the URL must name an exact version" % (i, src))
            continue
        out.append(s)
    return out


def shared_script_path(base, art_type, name, problems, ext=".js", what="script"):
    """The real path of a shared script (or stylesheet), or None after reporting why it cannot be used."""
    if not isinstance(name, str) or not name or os.path.isabs(name):
        problems.append("type %s: shared %s %r is not a relative path inside shared/" % (art_type, what, name))
        return None
    full = os.path.realpath(os.path.join(base, name))
    if os.path.commonpath([base, full]) != base:
        problems.append("type %s: shared %s \"%s\" leaves the shared/ folder" % (art_type, what, name))
    elif not name.endswith(ext):
        problems.append("type %s: shared %s \"%s\" is not a %s file" % (art_type, what, name, ext))
    elif not os.path.isfile(full):
        problems.append("type %s: shared %s \"%s\" does not exist" % (art_type, what, name))
    else:
        return full
    return None


def read_shared_scripts(root, art_type, names, problems):
    """The text of the shared scripts a type names, in the order named, or None after reporting every
    problem found (each names the type and the file)."""
    if not isinstance(names, list):
        problems.append("type %s: \"shared\" in assets/%s.json must be a list of file paths" % (art_type, art_type))
        return None
    base = os.path.realpath(os.path.join(root, "shared"))
    paths = [shared_script_path(base, art_type, n, problems) for n in names]
    if None in paths:
        return None
    texts = [read_text(p, problems, "the shared script") for p in paths]
    return None if None in texts else texts


def read_type_styles(root, type_dir, art_type, manifest, problems):
    """The stylesheets of a type as one text: the shared ones its manifest names, then assets/<type>.css.
    Empty when it has none."""
    names = manifest.get("styles", [])
    if not isinstance(names, list):
        problems.append("type %s: \"styles\" in assets/%s.json must be a list of file paths" % (art_type, art_type))
        return ""
    base = os.path.realpath(os.path.join(root, "shared"))
    paths = [shared_script_path(base, art_type, n, problems, ".css", "stylesheet") for n in names]
    own = os.path.join(type_dir, "assets", "%s.css" % art_type)
    if os.path.isfile(own):
        paths.append(own)
    texts = [read_text(p, problems, "the type stylesheet") for p in paths if p]
    return "\n".join(t for t in texts if t is not None)


def page_meta(manifest, art_type, problems):
    """What the page needs of the type's metadata, as a dictionary: languages and edits. Empty for a type
    that has neither. Checks their shapes and that editing code and `edits` go together."""
    out = {}
    langs = manifest.get("languages")
    if langs is not None:
        if not (isinstance(langs, list) and langs and all(isinstance(c, str) and re.match(r"^[a-z]{2}$", c) for c in langs)):
            problems.append("type %s: \"languages\" must be a list of two-letter codes" % art_type)
        else:
            out["languages"] = langs
    edits = manifest.get("edits")
    if edits is not None:
        ok = isinstance(edits, dict) and edits and all(
            isinstance(v, dict) and isinstance(v.get("list"), str) and v["list"]
            and isinstance(v.get("fields"), list) and v["fields"] and all(isinstance(f, str) for f in v["fields"])
            and all(isinstance(v.get(k, False), bool) for k in ("add", "remove"))
            for v in edits.values())
        if not ok:
            problems.append("type %s: \"edits\" must map each kind to {\"list\": path, \"fields\": [names]}, "
                            "with \"add\" and \"remove\" true or false" % art_type)
        else:
            out["edits"] = edits
    has_code = "page/edit.js" in (manifest.get("shared") or [])
    if has_code and "edits" not in out:
        problems.append("type %s: shared/page/edit.js is listed but the metadata has no \"edits\"" % art_type)
    if "edits" in out and not has_code:
        problems.append("type %s: the metadata has \"edits\" but does not list shared/page/edit.js" % art_type)
    return out


def resolve_scripts(root, art_type, names, problems):
    """The external scripts of a type: a name is looked up in shared/libraries.json, an object is taken as is."""
    if not isinstance(names, list):
        problems.append("type %s: \"scripts\" in assets/%s.json must be a list" % (art_type, art_type))
        return []
    libraries = None
    out = []
    for entry in names:
        if not isinstance(entry, str):
            out.append(entry)
            continue
        if libraries is None:
            path = os.path.join(root, "shared", "libraries.json")
            text = read_text(path, problems, "the library list")
            try:
                libraries = dict(json.loads(text)) if text else {}
            except (ValueError, TypeError) as exc:
                problems.append("%s: not valid JSON, or not an object: %s" % (path, exc))
                libraries = {}
        if entry in libraries:
            out.append(libraries[entry])
        else:
            problems.append("type %s: external script \"%s\" is not in shared/libraries.json" % (art_type, entry))
    return check_external_scripts(out, problems)
