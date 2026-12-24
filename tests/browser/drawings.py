#!/usr/bin/env python3
"""Compare the drawings of every fixture before and after a change (not a structural test: it needs
playwright and Google Chrome, and the network for elkjs).

    drawings.py save <file>       draw every fixture and sample, write the serialized drawings
    drawings.py compare <file>    draw them again and list the drawings that differ from <file>

Each model is drawn twice: with the layout library and with it blocked (the grid fallback). A page
script error is reported and fails the run, and so is a notice in a run with the library (the layout
fell back to the grid). Exit status: 0 same, 1 differences or errors, 2 usage.
"""
import asyncio
import glob
import json
import os
import subprocess
import sys
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
PLUGIN = os.path.join(ROOT, "plugins", "artifacts")
PAGES_AT_ONCE = 6
SERIALIZE = """() => {
  const svg = document.querySelector('#drawing svg');
  if (!svg) return null;
  const copy = svg.cloneNode(true);
  copy.removeAttribute('width'); copy.removeAttribute('height');
  return copy.outerHTML;
}"""
NOTICES = "() => Array.from(document.querySelectorAll('.notice')).map((e) => e.textContent.slice(0, 120))"


def models():
    """(type, model path) of every valid fixture and every sample model."""
    out = []
    for path in sorted(glob.glob(os.path.join(ROOT, "tests", "fixtures", "*", "valid", "*.json"))):
        kind = os.path.basename(os.path.dirname(os.path.dirname(path)))
        if kind == "erd" or kind.startswith("uml-"):
            out.append((kind, path))
    for path in sorted(glob.glob(os.path.join(ROOT, "evals", "*", "sample", "*.json"))):
        kind = os.path.basename(os.path.dirname(os.path.dirname(path)))
        if kind == "uml-communication-diagram" and path.endswith(".sequence.uml.json"):
            kind = "uml-sequence-diagram"
        if kind == "erd" or kind.startswith("uml-"):  # a board has no drawing
            out.append((kind, path))
    return out


def build(kind, model, out):
    asm = os.path.join(PLUGIN, "shared", "scripts", "artifact_page.py")
    done = subprocess.run([sys.executable, asm, "--type", kind, "--model", model, "--theme", "default", "--out", out],
                          capture_output=True, text=True)
    return None if done.returncode == 0 else done.stderr.strip()


async def draw(context, gate, page_path, notices=False):
    async with gate:
        page = await context.new_page()
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)[:300]))
        try:
            await page.goto("file://" + page_path)
            await page.wait_for_function("() => document.querySelector('#drawing svg') || document.querySelector('#errors').textContent", timeout=20000)
            await page.wait_for_timeout(250)
            svg = await page.evaluate(SERIALIZE)
            if svg is not None and notices:
                errors += ["notice: " + n for n in await page.evaluate(NOTICES)]
            if svg is None:
                errors.append(await page.evaluate("() => document.querySelector('#errors').textContent"))
            return svg, errors
        except Exception as exc:  # reported with the drawing it belongs to
            return None, errors + [str(exc)[:300]]
        finally:
            await page.close()


async def draw_all():
    from playwright.async_api import async_playwright
    drawings, problems = {}, []
    with tempfile.TemporaryDirectory() as tmp:
        jobs = []
        for i, (kind, model) in enumerate(models()):
            out = os.path.join(tmp, "%d.html" % i)
            failure = build(kind, model, out)
            name = os.path.relpath(model, ROOT)
            if failure:
                problems.append("%s: %s" % (name, failure))
            else:
                jobs.append((name, out))
        async with async_playwright() as p:
            browser = await p.chromium.launch(channel="chrome")
            gate = asyncio.Semaphore(PAGES_AT_ONCE)
            online = await browser.new_context(viewport={"width": 1200, "height": 800})
            grid = await browser.new_context(viewport={"width": 1200, "height": 800})
            await grid.route("https://**/*", lambda route: route.abort())
            for label, context in (("", online), (" [grid]", grid)):
                results = await asyncio.gather(*(draw(context, gate, out, label == "") for _, out in jobs))
                for (name, _), (svg, errors) in zip(jobs, results):
                    problems += ["%s%s: %s" % (name, label, e) for e in errors]
                    if svg is not None:
                        drawings[name + label] = svg
            await browser.close()
    return drawings, problems


def main(argv):
    if len(argv) != 2 or argv[0] not in ("save", "compare"):
        print(__doc__, file=sys.stderr)
        return 2
    drawings, problems = asyncio.run(draw_all())
    if argv[0] == "save":
        with open(argv[1], "w", encoding="utf-8") as fh:
            json.dump(drawings, fh)
    else:
        with open(argv[1], encoding="utf-8") as fh:
            before = json.load(fh)
        for name in sorted(before):
            if name not in drawings:
                problems.append("%s: no longer drawn" % name)
            elif drawings[name] != before[name]:
                problems.append("%s: the drawing differs" % name)
        new = sorted(set(drawings) - set(before))
        if new:
            print("new, not compared: %d" % len(new))
    for problem in problems:
        print(problem)
    print("%d drawings, %d problem(s)" % (len(drawings), len(problems)))
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
