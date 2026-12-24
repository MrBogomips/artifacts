#!/usr/bin/env python3
"""Geometric checks of the structure types (component, deployment, composite structure): needs playwright
and Google Chrome, and the network for elkjs. Not a structural test; run it by hand.

    structure.py [type ...]     every valid fixture and the sample of each type, drawn with the layout
                                library, and again without it for the first check

Checks, each over the drawing's own geometry:
  orthogonal   no connector segment is neither horizontal nor vertical (the arcs of balls, sockets and
               line hops are not segments), with and without the layout library
  notices      a run with the library shows no notice (a notice means the layout fell back to the grid)
  labels       no label (connector, end or terminal label) overlaps a node, a port or another label, and no
               connector or container border runs through one
  delegations  no delegation runs through a container that holds neither of its ends
  parallel     (reported, not failed) connectors that run side by side closer than two arrowheads

Exit status: 0 no problem, 1 problems or page errors.
"""
import asyncio
import glob
import os
import subprocess
import sys
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
PLUGIN = os.path.join(ROOT, "plugins", "artifacts")
TYPES = ("uml-component-diagram", "uml-deployment-diagram", "uml-composite-structure-diagram", "uml-timing-diagram")

PROBE = """() => {
  const svg = document.querySelector('#drawing svg');
  if (!svg) return null;
  const p = window.Artifact.uml && window.Artifact.uml.last;
  const unit = (window.Artifact.uml && window.Artifact.uml.geometry) ? window.Artifact.uml.geometry().unit : 8;
  const segments = [], crossings = [];
  const holds = (a, b) => { for (let q = b.parent; q; q = q.parent) if (q === a) return true; return false; };
  ((p && p.rels) || []).forEach((r) => {
    const pts = r.route || r.points || [];
    for (let k = 0; k + 1 < pts.length; k++) segments.push({ rel: r.id, a: [pts[k].x, pts[k].y], b: [pts[k + 1].x, pts[k + 1].y] });
    if (r.kind !== 'delegation') return;
    (p.zones || []).forEach((z) => {
      if (holds(z, r.from) || holds(z, r.to)) return;
      for (let k = 0; k + 1 < pts.length; k++) {
        const x1 = Math.min(pts[k].x, pts[k + 1].x), x2 = Math.max(pts[k].x, pts[k + 1].x), y1 = Math.min(pts[k].y, pts[k + 1].y), y2 = Math.max(pts[k].y, pts[k + 1].y);
        if (x2 > z.x + 2 && x1 < z.x + z.w - 2 && y2 > z.y + 2 && y1 < z.y + z.h - 2) { crossings.push('delegation ' + r.id + ' runs through the container ' + (z.label || z.id)); return; }
      }
    });
  });
  const box = (el) => { const b = el.getBBox(); return { x: b.x, y: b.y, w: b.width, h: b.height }; };
  const along = (el) => {
    const out = [], len = el.getTotalLength();
    for (let d = 0; d <= len; d += 2) { const q = el.getPointAtLength(d); out.push([q.x, q.y]); }
    return out;
  };
  const labels = Array.from(svg.querySelectorAll('text.edge-label')).map((el) => ({ text: el.textContent, ...box(el) }));
  const solids = Array.from(svg.querySelectorAll('rect.node, ellipse.node, path.band')).map((el) => ({ cls: el.getAttribute('class'), ...box(el) }));
  const lines = Array.from(svg.querySelectorAll('path.edge')).map((el) => ({ what: 'connector', pts: along(el) }));
  svg.querySelectorAll('g').forEach((g) => {
    if (!g.querySelector(':scope > .zone, :scope > .frame')) return;
    g.querySelectorAll(':scope > .node-outline, :scope > .frame').forEach((el) => { if (el.getTotalLength) lines.push({ what: 'container border', pts: along(el) }); });
  });
  const notices = Array.from(document.querySelectorAll('.notice')).map((e) => e.textContent);
  return { unit, segments, labels, solids, lines, crossings, notices };
}"""


def build(kind, model, out):
    asm = os.path.join(PLUGIN, "shared", "scripts", "artifact_page.py")
    done = subprocess.run([sys.executable, asm, "--type", kind, "--model", model, "--theme", "default", "--out", out],
                          capture_output=True, text=True)
    return None if done.returncode == 0 else done.stderr.strip()


def models(kinds):
    out = []
    for kind in kinds:
        found = sorted(glob.glob(os.path.join(ROOT, "tests", "fixtures", kind, "valid", "*.json")))
        found += sorted(glob.glob(os.path.join(ROOT, "evals", kind, "sample", "*.json")))
        out += [(kind, m) for m in found]
    return out


def overlap(a, b, slack=0.5):
    return min(a["x"] + a["w"], b["x"] + b["w"]) - max(a["x"], b["x"]) > slack and \
        min(a["y"] + a["h"], b["y"] + b["h"]) - max(a["y"], b["y"]) > slack


def inside(a, b, slack=0.5):
    return a["x"] >= b["x"] - slack and a["y"] >= b["y"] - slack and a["x"] + a["w"] <= b["x"] + b["w"] + slack and a["y"] + a["h"] <= b["y"] + b["h"] + slack


def skewed(data):
    out = []
    for s in data["segments"]:
        if abs(s["a"][0] - s["b"][0]) > 0.5 and abs(s["a"][1] - s["b"][1]) > 0.5:
            out.append("connector %s has a diagonal segment %s -> %s" % (s["rel"], [round(v) for v in s["a"]], [round(v) for v in s["b"]]))
    return out


def covered(data):
    out, labels = [], data["labels"]
    for i, lab in enumerate(labels):
        for s in data["solids"]:
            if overlap(lab, s):
                out.append("label %r overlaps a node at %d,%d" % (lab["text"], s["x"], s["y"]))
        for other in labels[i + 1:]:
            if overlap(lab, other):
                out.append("label %r overlaps the label %r" % (lab["text"], other["text"]))
    return out


def struck(data):
    """labels that a line runs through: any connector (the label's own too) or the border of a container"""
    out = []
    for lab in data["labels"]:
        x1, y1, x2, y2 = lab["x"] + 0.5, lab["y"] + 0.5, lab["x"] + lab["w"] - 0.5, lab["y"] + lab["h"] - 0.5
        for line in data["lines"]:
            if any(x1 < x < x2 and y1 < y < y2 for x, y in line["pts"]):
                out.append("label %r is struck by a %s" % (lab["text"], line["what"]))
                break
    return out


def side_by_side(data):
    """pairs of parallel segments that overlap along their run and lie closer than two arrowheads"""
    out, lim, segs = [], 2 * data["unit"], data["segments"]
    for i, a in enumerate(segs):
        for b in segs[i + 1:]:
            if a["rel"] == b["rel"]:
                continue
            for axis in (0, 1):
                o = 1 - axis
                if abs(a["a"][axis] - a["b"][axis]) > 0.5 or abs(b["a"][axis] - b["b"][axis]) > 0.5:
                    continue
                gap = abs(a["a"][axis] - b["a"][axis])
                lo = max(min(a["a"][o], a["b"][o]), min(b["a"][o], b["b"][o]))
                hi = min(max(a["a"][o], a["b"][o]), max(b["a"][o], b["b"][o]))
                if 0.5 < gap < lim and hi - lo > lim:
                    out.append("connectors %s and %s run %dpx apart" % (a["rel"], b["rel"], round(gap)))
    return out


async def probe(context, path):
    page = await context.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)[:300]))
    try:
        await page.goto("file://" + path)
        await page.wait_for_function("() => document.querySelector('#drawing svg') || document.querySelector('#errors').textContent", timeout=20000)
        await page.wait_for_timeout(250)
        data = await page.evaluate(PROBE)
        if data is None:
            errors.append(await page.evaluate("() => document.querySelector('#errors').textContent"))
        return data, errors
    except Exception as exc:
        return None, errors + [str(exc)[:300]]
    finally:
        await page.close()


async def run(kinds):
    from playwright.async_api import async_playwright
    problems, notes = [], []
    with tempfile.TemporaryDirectory() as tmp:
        jobs = []
        for i, (kind, model) in enumerate(models(kinds)):
            out = os.path.join(tmp, "%d.html" % i)
            name = os.path.relpath(model, ROOT)
            failure = build(kind, model, out)
            if failure:
                problems.append("%s: %s" % (name, failure))
            else:
                jobs.append((name, out))
        async with async_playwright() as p:
            browser = await p.chromium.launch(channel="chrome")
            online = await browser.new_context(viewport={"width": 1500, "height": 1000})
            offline = await browser.new_context(viewport={"width": 1500, "height": 1000})
            await offline.route("https://**/*", lambda route: route.abort())
            for label, context in ((" [library]", online), (" [grid]", offline)):
                for name, out in jobs:
                    data, errors = await probe(context, out)
                    problems += ["%s%s: %s" % (name, label, e) for e in errors]
                    if data is None:
                        continue
                    found = skewed(data) + (covered(data) + struck(data) + data["crossings"] + ["notice: " + n for n in data["notices"]] if label == " [library]" else [])
                    problems += ["%s%s: %s" % (name, label, f) for f in found]
                    if label == " [library]":
                        notes += ["%s: %s" % (name, f) for f in side_by_side(data)]
            await browser.close()
    return problems, notes, len(jobs)


def main(argv):
    kinds = [k for k in argv] or list(TYPES)
    for k in kinds:
        if k not in TYPES:
            print(__doc__, file=sys.stderr)
            return 2
    problems, notes, count = asyncio.run(run(kinds))
    for line in problems:
        print(line)
    for line in notes:
        print("note: " + line)
    print("%d models, %d problem(s), %d note(s)" % (count, len(problems), len(notes)))
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
