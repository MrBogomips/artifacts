#!/usr/bin/env python3
"""Geometric checks of the flow types (state machine, activity, interaction overview): needs playwright and
Google Chrome, and the network for elkjs. Not a structural test; run it by hand.

    flow.py [type ...] [--themes default,alt,faces]

Every valid fixture and the sample of each type is drawn with the layout library, in each theme and in the board's
faces (Georgia and Courier, which the theme's text widths do not predict), and these rules
are checked over the drawing's own geometry:
  orthogonal  no connector segment is neither horizontal nor vertical
  border      a label lies inside a container (composite state, region, lane) or outside it, never across its border
  labels      no label overlaps a node, another label or a connector that is not its own
  writing     no connector runs through the name or the activities of a composite state or a region's label
  nodes       no connector runs through a state or node that is not one of its ends
  jogs        no jog shorter than 14px inside a connector
  inside      a transition to or from an entry or exit point, or between states of one composite state, stays
              inside the composite state (the end on the border point excepted)
  edge        a connector ends on the outline of a circle (an entry or exit point, a history, a junction...)
              at one of its four axis points, so that it comes in square
  regions     a label of a transition between states of one region stays inside the region
  parallel    runs of different connectors closer than two arrowheads side by side, or on one line with less
              than that between them, look like one (the ends of connectors at one node are excepted)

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
TYPES = {
    "uml-state-machine-diagram": ".state.uml.json",
    "uml-activity-diagram": ".activity.uml.json",
    "uml-interaction-overview-diagram": ".overview.uml.json",
}

PROBE = """() => {
  const p = Artifact.uml.last, out = [], unit = Artifact.uml.geometry().unit, JOG = 14, D = 2 * unit;
  if (!p) return ['no drawing'];
  const BORDER = { entryPoint: 1, exitPoint: 1 };
  const nm = (e) => e.name || e.id || e.label;
  const box = (n) => ({ x: n.x, y: n.y, w: n.w + (n.padR || 0), h: n.h });
  const hit = (a, b, k) => Math.max(a.x, b.x) > k.x + 0.5 && Math.min(a.x, b.x) < k.x + k.w - 0.5 && Math.max(a.y, b.y) > k.y + 0.5 && Math.min(a.y, b.y) < k.y + k.h - 0.5;
  const over = (a, b) => a.x < b.x + b.w - 0.5 && a.x + a.w > b.x + 0.5 && a.y < b.y + b.h - 0.5 && a.y + a.h > b.y + 0.5;
  const routes = p.rels.filter((r) => !r.self && r.points && r.points.length > 1);
  const label = (r) => r.from.name + ' > ' + r.to.name;
  /* orthogonal, jogs */
  routes.forEach((r) => {
    const pts = r.points;
    for (let i = 0; i + 1 < pts.length; i++) {
      if (Math.abs(pts[i].x - pts[i + 1].x) > 0.6 && Math.abs(pts[i].y - pts[i + 1].y) > 0.6) out.push('orthogonal: ' + label(r) + ' has a diagonal segment');
    }
    for (let i = 1; i + 2 < pts.length; i++) {
      const d = Math.abs(pts[i].x - pts[i + 1].x) + Math.abs(pts[i].y - pts[i + 1].y);
      if (d > 0.3 && d < JOG) out.push('jogs: ' + label(r) + ' has a jog of ' + Math.round(d) + 'px');
    }
  });
  /* labels */
  const labs = [];
  p.rels.forEach((r) => ['from', 'to', 'center'].forEach((k) => { if (r.labels && r.labels[k] && r.labels[k].at) labs.push({ r, k, at: r.labels[k].at }); }));
  labs.forEach((l) => {
    const who = 'label of ' + label(l.r) + ' (' + l.k + ')';
    p.nodes.forEach((n) => { if (over(l.at, box(n))) out.push('labels: ' + who + ' overlaps ' + nm(n)); });
    labs.forEach((m) => { if (m !== l && over(l.at, m.at)) out.push('labels: ' + who + ' overlaps the label of ' + label(m.r)); });
    routes.forEach((r) => {
      if (r === l.r) return;
      for (let i = 0; i + 1 < r.points.length; i++) if (hit(r.points[i], r.points[i + 1], l.at)) { out.push('labels: ' + who + ' is struck by ' + label(r)); break; }
    });
  });
  /* border: a label lies inside a container or outside it, never across its border */
  labs.forEach((l) => p.zones.forEach((z) => {
    const zb = { x: z.x, y: z.y, w: z.w, h: z.h };
    if (!over(l.at, zb)) return;
    const a = l.at, within = a.x >= z.x - 0.5 && a.y >= z.y - 0.5 && a.x + a.w <= z.x + z.w + 0.5 && a.y + a.h <= z.y + z.h + 0.5;
    if (!within) out.push('border: the label of ' + label(l.r) + ' (' + l.k + ') crosses the border of ' + nm(z));
  }));
  /* writing, nodes */
  routes.forEach((r) => {
    for (let i = 0; i + 1 < r.points.length; i++) {
      const a = r.points[i], b = r.points[i + 1];
      p.nodes.forEach((n) => { if (n !== r.from && n !== r.to && hit(a, b, box(n))) out.push('nodes: ' + label(r) + ' runs through ' + nm(n)); });
      p.zones.forEach((z) => (z.avoid || []).forEach((w) => {
        if (hit(a, b, { x: z.x + w.x, y: z.y + w.y, w: w.w, h: w.h })) out.push('writing: ' + label(r) + ' runs through the writing of ' + nm(z));
      }));
    }
  });
  /* inside: transitions that belong to one composite state */
  const holders = (e) => { const o = []; for (let q = e.isZone ? e.parent : (e.host || e.zone); q; q = q.parent) if (!q.region) o.push(q); return o; };
  routes.forEach((r) => {
    if (!p.zones.some((z) => !z.region && z.regions)) return;
    const a = holders(r.from), b = holders(r.to), c = a.find((z) => b.indexOf(z) >= 0);
    if (!c) return;
    const fb = BORDER[r.from.kind] && r.from.host, tb = BORDER[r.to.kind] && r.to.host;
    r.points.forEach((q, k) => {
      if ((k === 0 && fb) || (k === r.points.length - 1 && tb)) return;
      if (q.x < c.x - 0.5 || q.x > c.x + c.w + 0.5 || q.y < c.y - 0.5 || q.y > c.y + c.h + 0.5) out.push('inside: ' + label(r) + ' leaves ' + nm(c));
    });
  });
  /* edge: a connector meets a circle at an axis point, on the outline */
  routes.forEach((r) => {
    [[r.from, r.points[0]], [r.to, r.points[r.points.length - 1]]].forEach(([n, q]) => {
      if (n.isZone || !n.pseudo || Math.abs(n.w - n.h) > 0.5 || n.kind === 'fork' || n.kind === 'join' || /decision|choice|merge/.test(n.kind)) return;
      const rad = n.w / 2, cx = n.x + rad, cy = n.y + rad, dx = q.x - cx, dy = q.y - cy;
      const axis = (Math.abs(dx) < 0.6 || Math.abs(dy) < 0.6), d = Math.hypot(dx, dy);
      if (!axis || Math.abs(d - rad) > 1.5) out.push('edge: ' + label(r) + ' does not meet ' + nm(n) + ' square on its outline');
    });
  });
  /* regions: a label stays in its region */
  p.zones.filter((z) => z.region).forEach((z) => {
    p.rels.forEach((r) => {
      if (r.self || r.from.isZone || r.to.isZone || !r.labels || !r.labels.center || !r.labels.center.at) return;
      const inside = (e) => { for (let q = e.zone; q; q = q.parent) if (q === z) return true; return false; };
      if (!inside(r.from) || !inside(r.to)) return;
      const l = r.labels.center.at;
      if (l.x < z.x - 0.5 || l.x + l.w > z.x + z.w + 0.5) out.push('regions: the label of ' + label(r) + ' leaves the region ' + nm(z));
    });
  });
  /* parallel: runs of different connectors */
  const segs = [];
  routes.forEach((r) => {
    const pts = r.points;
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i], b = pts[i + 1], vert = Math.abs(a.x - b.x) < 0.6;
      if (!vert && Math.abs(a.y - b.y) >= 0.6) continue;
      segs.push({ r, vert, c: vert ? a.x : a.y, lo: vert ? Math.min(a.y, b.y) : Math.min(a.x, b.x), hi: vert ? Math.max(a.y, b.y) : Math.max(a.x, b.x),
        ends: (i === 0 ? [r.from] : []).concat(i + 2 === pts.length ? [r.to] : []) });
    }
  });
  const seen = new Set();
  segs.forEach((s, i) => segs.slice(i + 1).forEach((t) => {
    if (s.r === t.r || s.vert !== t.vert) return;
    if (s.ends.some((e) => t.ends.indexOf(e) >= 0)) return;           /* ends at one node */
    const gap = Math.abs(s.c - t.c);
    if (gap >= D - 0.5) return;
    const along = Math.min(s.hi, t.hi) - Math.max(s.lo, t.lo);   /* > 0: they overlap along the run */
    const apart = -along;
    let what = null;
    if (gap > 0.5 && along > D) what = 'run ' + Math.round(gap) + 'px apart';
    else if (gap <= 0.5 && apart < D) what = apart <= 0 ? 'overlap on one line' : 'lie on one line ' + Math.round(apart) + 'px apart';
    if (!what) return;
    const key = label(s.r) + '|' + label(t.r) + '|' + what;
    if (!seen.has(key)) { seen.add(key); out.push('parallel: ' + label(s.r) + ' and ' + label(t.r) + ' ' + what + ' (' + (s.vert ? 'x' : 'y') + '=' + Math.round(s.c) + ' ' + Math.round(s.lo) + '-' + Math.round(s.hi) + ', ' + Math.round(t.c) + ' ' + Math.round(t.lo) + '-' + Math.round(t.hi) + ')'); }
  }));
  return out;
}"""


# the faces of the board simulator (tests/browser/board.py), unlike the themes': a drawing is measured in whatever
# face the page has, so every rule must hold in these too
FACES = "Georgia, serif"
MONO = "Courier, monospace"
FACES_STYLE = ("<style>:root{--font-display:%s !important;--font-body:%s !important;--font-data:%s !important}</style>"
               % (FACES, FACES, MONO))


def build(model, theme, out):
    """theme: a theme, or 'faces' (the default theme in the board's faces)"""
    asm = os.path.join(PLUGIN, "shared", "scripts", "artifact_page.py")
    done = subprocess.run([sys.executable, asm, model, "--theme", "default" if theme == "faces" else theme, "--out", out],
                          capture_output=True, text=True, cwd=ROOT)
    if done.returncode:
        return done.stderr.strip()[:300]
    if theme == "faces":
        with open(out, encoding="utf-8") as f:
            html = f.read()
        with open(out, "w", encoding="utf-8") as f:
            f.write(html.replace("</head>", FACES_STYLE + "</head>", 1))
    return None


def models(kinds):
    out = []
    for kind in kinds:
        found = sorted(glob.glob(os.path.join(ROOT, "tests", "fixtures", kind, "valid", "*" + TYPES[kind])))
        found += sorted(glob.glob(os.path.join(ROOT, "evals", kind, "sample", "*" + TYPES[kind])))
        out += [(kind, m) for m in found]
    return out


async def probe(browser, path):
    page = await browser.new_page(viewport={"width": 1400, "height": 900})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)[:300]))
    try:
        await page.goto("file://" + path)
        await page.wait_for_function("() => document.querySelector('#drawing svg') || document.querySelector('#errors').textContent", timeout=25000)
        await page.wait_for_timeout(300)
        notice = await page.evaluate("() => Array.from(document.querySelectorAll('.notice')).map((e) => e.textContent).join(' ')")
        found = await page.evaluate(PROBE)
        if notice:
            found.append("notice: " + notice)
        return found, errors
    except Exception as exc:
        return None, errors + [str(exc)[:300]]
    finally:
        await page.close()


async def run(kinds, themes):
    from playwright.async_api import async_playwright
    bad = 0
    with tempfile.TemporaryDirectory() as tmp:
        async with async_playwright() as p:
            browser = await p.chromium.launch(channel="chrome")
            for n, (kind, model) in enumerate(models(kinds)):
                for theme in themes:
                    name = "%s [%s]" % (os.path.relpath(model, ROOT), theme)
                    out = os.path.join(tmp, "%d-%s.html" % (n, theme))
                    failure = build(model, theme, out)
                    found, errors = (["build: " + failure], []) if failure else await probe(browser, out)
                    found = (found if found is not None else ["no drawing"]) + ["page error: " + e for e in errors]
                    if found:
                        bad += len(found)
                        print("PROBLEM " + name)
                        for line in found[:12]:
                            print("    " + line)
                    else:
                        print("ok      " + name)
            await browser.close()
    print("problems: %d" % bad)
    return 1 if bad else 0


if __name__ == "__main__":
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    themes = ["default", "alt", "faces"]
    if "--themes" in sys.argv:
        themes = sys.argv[sys.argv.index("--themes") + 1].split(",")
        args = [a for a in args if a != sys.argv[sys.argv.index("--themes") + 1]]
    kinds = args or list(TYPES)
    sys.exit(asyncio.run(run(kinds, themes)))
