/* UML use case diagram renderer: draws a use case diagram model as ellipses (a use case: its name
   centred, the stereotype chips above it, below a rule its extension points), actors (the stick figure
   the sequence diagram draws, or a header-band box carrying the «actor» chip) outside every subject, and
   one zone per subject, joined by associations, «include» and «extend» dependencies and generalizations,
   with the legend, the counts line and the relationships table. Registered with the page core
   (shared/page/core.js) under the type "uml-use-case-diagram"; the layout and the notation it shares
   with the other UML types are in shared/uml/ (uml-layout.js, uml-notation.js and the driver
   uml-diagram.js, loaded before this file). Only what is the use case diagram's own is here: the model preparation, the ellipse, the actor
   figure's node, the fitting of connector ends to an ellipse, the legend, the table and the view options.
   The page offers three levels of detail (view option), each of which draws the diagram again. No style
   value lives here: roles come from page.css classes and the shared primitives, sizes derive from the
   theme's geometry tokens. */
(function () {
  'use strict';
  var A = window.Artifact;
  var U = A.uml;

  var HM = A.headerMetrics; /* proportions of the header-band node: owned by the shared primitive */
  var CM = A.chipMetrics;
  var G = null;             /* geometry of this drawing, from the theme's tokens (see U.geometry) */
  var plural = U.plural, guillemets = U.guillemets, multWords = U.multWords;

  var DETAILS = ['all', 'no-points', 'names'];
  var KIND_ORDER = ['association', 'include', 'extend', 'generalization'];
  var KIND_VERBS = { association: 'is associated with', include: 'includes', extend: 'extends', generalization: 'specializes' };
  var KIND_WORDS = { association: 'association', include: guillemets('include'), extend: guillemets('extend'), generalization: 'generalization' };
  var KIND_LEGEND = {
    association: 'Association: the actor takes part in the use case',
    include: guillemets('include') + ': the use case always uses the other',
    extend: guillemets('extend') + ': the use case optionally adds to the other, under a condition',
    generalization: 'Generalization: the child specializes its parent'
  };
  var NAME_WIDTH = 24;      /* in units: a use case name wraps at this width ... */
  var NAME_LINES = 3;       /* ... into at most this many lines, the rest elided */
  var POINTS_HEADING = 'extension points';

  /* ---------- model preparation ---------- */

  function chipsOf(list) {
    return (list || []).map(function (s) { return { label: guillemets(s), role: 'stereotype' }; });
  }

  /* An actor: in no subject, in the neutral role with a solid outline (standing outside the system is
     what an actor is, so the dashed "outside every group" outline would mislabel it). */
  function actorNode(a) {
    var figure = a.notation !== 'box';
    var chips = (figure ? [] : [guillemets('actor')]).concat((a.stereotypes || []).map(guillemets)).map(function (l) { return { label: l, role: 'stereotype' }; });
    return { name: a.id, title: a.name, titleItalic: !!a.abstract, kind: figure ? 'figure' : 'box', src: a, group: 'neutral',
      ungrouped: false, chips: chips, rows: [], rowHeights: [], rules: [], zone: null, padTop: 0, padR: 0, generic: 0, loop: null };
  }

  function useCaseNode(u, groupNo, hasSubjects, view) {
    var sid = u.subject && groupNo[u.subject] ? u.subject : null;
    return { name: u.id, title: u.name, titleItalic: !!u.abstract, kind: 'usecase', src: u, sid: sid,
      group: sid ? groupNo[sid] : (hasSubjects ? 'neutral' : 0), ungrouped: hasSubjects && !sid,
      chips: chipsOf(u.stereotypes), points: view.detail === 'all' ? (u.extensionPoints || []) : [],
      zone: null, padTop: 0, padR: 0, generic: 0, loop: null };
  }

  function prepare(model, view) {
    var subjects = model.subjects || [], hasSubjects = subjects.length > 0, groupNo = {}, zones = [], zoneById = {};
    subjects.forEach(function (s, i) { groupNo[s.id] = i + 1; });
    var actors = model.actors.map(actorNode);
    var useCases = model.useCases.map(function (u) { return useCaseNode(u, groupNo, hasSubjects, view); });
    var nodes = actors.concat(useCases), byId = {};
    nodes.forEach(function (n) { byId[n.name] = n; });
    subjects.forEach(function (s, i) {
      var inside = useCases.filter(function (n) { return n.sid === s.id; });
      if (!inside.length) return;
      var z = { id: s.id, label: s.name, group: i + 1, nodes: inside };
      inside.forEach(function (n) { n.zone = z; });
      zones.push(z);
      zoneById[s.id] = z;
    });
    var rels = (model.relationships || []).map(function (r, i) { return prepareRel(r, 'r' + i, byId, view); });
    return { nodes: nodes, actors: actors, useCases: useCases, rels: rels, zones: zones, zoneById: zoneById, byId: byId, hasSubjects: hasSubjects };
  }

  /* An association is drawn from its actor to its use case, whichever order the model wrote it in, so
     actors take the first layers; the multiplicity belongs to the end it was written at. */
  function prepareRel(r, id, byId, view) {
    var from = byId[r.from], to = byId[r.to], fromM = r.fromMultiplicity, toM = r.toMultiplicity;
    if (r.kind === 'association' && from.kind === 'usecase') { var t = from; from = to; to = t; t = fromM; fromM = toM; toM = t; }
    var shape = { from: null, to: null }, u = G.unit;
    if (r.kind === 'include' || r.kind === 'extend') shape.to = 'arrow';
    else if (r.kind === 'generalization') shape.to = 'triangle';
    var showMult = view.detail !== 'names';
    var text = null;
    if (r.kind === 'include' || r.kind === 'extend') {
      text = guillemets(r.kind) + (r.kind === 'extend' && r.condition && showMult ? ' [' + r.condition + ']' : '') + (r.label ? ' ' + r.label : '');
    } else if (r.label) text = r.label;
    return { id: id, src: r, kind: r.kind, from: from, to: to, self: false, shape: shape,
      dashed: r.kind === 'include' || r.kind === 'extend', reach: { from: 0, to: shape.to ? u * U.REACH[shape.to] : 0 },
      labels: { from: showMult && fromM ? U.endLabel({ multiplicity: fromM }) : null,
        to: showMult && toM ? U.endLabel({ multiplicity: toM }) : null, center: text ? U.plainLabel(text) : null },
      mults: { from: fromM, to: toM } };
  }

  /* ---------- measuring ---------- */

  function lineHeight() { return Math.round(G.unit * 1.75); }

  /* a use case name wrapped at NAME_WIDTH units into at most NAME_LINES lines, the rest elided */
  function wrapName(name, cls) {
    var maxW = G.unit * NAME_WIDTH, lines = [], cur = '';
    name.split(/\s+/).forEach(function (w) {
      var t = cur ? cur + ' ' + w : w;
      if (cur && A.textWidth(t, cls) > maxW) { lines.push(cur); cur = w; } else cur = t;
    });
    if (cur) lines.push(cur);
    if (lines.length > NAME_LINES) {
      var last = lines.slice(NAME_LINES - 1).join(' ');
      while (last.length > 1 && A.textWidth(last + '…', cls) > maxW) last = last.slice(0, -1).replace(/\s+$/, '');
      lines = lines.slice(0, NAME_LINES - 1).concat([last + '…']);
    }
    return lines;
  }

  function chipsWidth(chips) {
    var w = 0;
    chips.forEach(function (c, i) { w += A.chipWidth(c.label) + (i ? CM.gap : 0); });
    return w;
  }

  function nameClass(n) { return 't-label' + (n.titleItalic ? ' t-italic' : ''); }

  /* A use case: the content block (the chips line, the name lines and, under a rule, the heading and the
     extension points) is circumscribed by an ellipse whose axes are the square root of two times the
     block's half sizes plus half a unit, so every corner of the block lies inside the outline. n.w and
     n.h are the ellipse's bounding box, which is what the layout sees. */
  function measureUseCase(n) {
    var u = G.unit, lh = lineHeight(), cls = nameClass(n);
    n.lines = wrapName(n.title, cls);
    var W = chipsWidth(n.chips), H = 0;
    n.lines.forEach(function (l) { W = Math.max(W, A.textWidth(l, cls)); });
    n.chipsH = n.chips.length ? CM.height + Math.round(G.pad) : 0;
    n.nameH = n.lines.length * lh;
    H = n.chipsH + n.nameH;
    n.ruleGap = 0; n.pointsH = 0;
    if (n.points.length) {
      W = Math.max(W, A.textWidth(POINTS_HEADING, 't-data'));
      n.points.forEach(function (p) { W = Math.max(W, A.textWidth(p, 't-data')); });
      n.ruleGap = Math.round(u * 0.5);
      n.pointsH = (n.points.length + 1) * HM.row;
      H += n.ruleGap + n.pointsH;
    }
    n.blockH = H;
    var a = Math.SQRT2 * W / 2 + u / 2, b = Math.SQRT2 * H / 2 + u / 2;
    n.w = Math.ceil(Math.max(2 * a, 10 * u));
    n.h = Math.ceil(Math.max(2 * b, 4 * u));
  }

  function measureBox(n) { U.sizeNode(n); }

  function measure(n) {
    if (n.kind === 'usecase') measureUseCase(n);
    else if (n.kind === 'figure') U.sizeActorNode(n, nameClass(n));
    else measureBox(n);
  }

  /* ---------- drawing ---------- */

  function drawChips(g, chips, cx, cy) {
    var x = cx - chipsWidth(chips) / 2;
    chips.forEach(function (c) { g.appendChild(A.chip(x, cy, c.label, c.role)); x += A.chipWidth(c.label) + CM.gap; });
  }

  /* the half width of an ellipse of half axes a, b at height dy from its centre */
  function chordHalf(a, b, dy) { return a * Math.sqrt(Math.max(0, 1 - (dy / b) * (dy / b))); }

  function drawUseCase(layer, n) {
    var lh = lineHeight(), a = n.w / 2, b = n.h / 2, cx = n.x + a, cy = n.y + b, dash = n.ungrouped ? ' ungrouped' : '';
    var g = A.el('g', { 'class': 'node-group usecase ' + A.groupClass(n.group) });
    g.appendChild(A.el('ellipse', { 'class': 'node' + dash, cx: cx, cy: cy, rx: a, ry: b }));
    var y = cy - n.blockH / 2;
    if (n.chips.length) { drawChips(g, n.chips, cx, y + CM.height / 2); y += n.chipsH; }
    n.lines.forEach(function (l) {
      g.appendChild(A.text(cx, y + lh / 2 + 0.5, l, nameClass(n), { 'text-anchor': 'middle' }));
      y += lh;
    });
    if (n.points.length) {
      y += n.ruleGap / 2;
      var hw = chordHalf(a, b, y - cy);
      g.appendChild(A.el('line', { 'class': 'node-rule', x1: cx - hw, x2: cx + hw, y1: y, y2: y }));
      y += n.ruleGap / 2;
      g.appendChild(A.text(cx, y + HM.row / 2 + 0.5, POINTS_HEADING, 't-data t-italic', { 'text-anchor': 'middle' }));
      y += HM.row;
      n.points.forEach(function (p) {
        g.appendChild(A.text(cx, y + HM.row / 2 + 0.5, p, 't-data', { 'text-anchor': 'middle' }));
        y += HM.row;
      });
    }
    g.appendChild(A.el('ellipse', { 'class': 'node-outline' + dash, cx: cx, cy: cy, rx: a, ry: b }));
    layer.appendChild(g);
    n.el = g;
  }

  function drawActor(layer, n) {
    if (n.kind === 'figure') U.drawActorNode(layer, n, nameClass(n)); else U.drawNode(layer, n);
  }

  /* ---------- connector ends meet the outline ---------- */

  /* where along its side an end at node c may sit: [lo, hi], and whether ends keep a step apart. A use
     case takes the middle half of a side, where the ellipse is deepest below the box's side; an actor's
     figure takes ends on its head (top) or beside its body (left, right); under it, ends stay on the
     box, at its name. */
  function endRange(c, side) {
    var u = G.unit, cx = c.x + c.w / 2, cy = c.y + c.h / 2;
    if (c.kind === 'usecase') {
      return side === 'T' || side === 'B' ? { lo: cx - c.w / 4, hi: cx + c.w / 4 } : { lo: cy - c.h / 4, hi: cy + c.h / 4 };
    }
    if (side === 'T') return { lo: c.x + u * 0.5, hi: c.x + c.w - u * 0.5 };
    return { lo: c.y + u * 0.25, hi: c.y + c.h - G.endInset };
  }

  /* the end's coordinate across its side, once it sits at `t` along it */
  function depthAt(c, side, t) {
    var a = c.w / 2, b = c.h / 2, cx = c.x + a, cy = c.y + b;
    if (c.kind === 'usecase') {
      if (side === 'T') return cy - b * Math.sqrt(Math.max(0, 1 - Math.pow((t - cx) / a, 2)));
      if (side === 'B') return cy + b * Math.sqrt(Math.max(0, 1 - Math.pow((t - cx) / a, 2)));
      var dx = a * Math.sqrt(Math.max(0, 1 - Math.pow((t - cy) / b, 2)));
      return side === 'L' ? cx - dx : cx + dx;
    }
    return U.actorDepth(c, side, t);
  }

  /* the boxes of the subjects' labels, which a connector run keeps off */
  function labelBoxes(p) {
    var ZM = A.zoneMetrics, c = G.pad * 2;
    return p.zones.map(function (z) {
      return { x: z.x + ZM.labelX - c, y: z.y + ZM.labelY - G.labelH / 2 - c, w: Math.ceil(A.textWidth(z.label, 'zone-label')) + 2 * c, h: G.labelH + 2 * c };
    });
  }

  /* does the vertical run at x between y1 and y2 cross a box */
  function runHits(boxes, x, y1, y2) {
    var lo = Math.min(y1, y2), hi = Math.max(y1, y2);
    return boxes.some(function (b) { return x > b.x && x < b.x + b.w && hi > b.y && lo < b.y + b.h; });
  }

  /* An end at the top or bottom of a use case whose run into the node crosses a subject's label moves
     along the side to the nearest place clear of it: first within the middle half, then, failing that,
     anywhere the ellipse is not too shallow. */
  function clearLabel(c, side, t, run, boxes) {
    var a = c.w / 2, cx = c.x + a, y2 = side === 'T' ? c.y : c.y + c.h;
    if (!runHits(boxes, t, run, y2)) return t;
    var cands = [];
    boxes.forEach(function (b) { cands.push(b.x + b.w + 1, b.x - 1); });
    cands = cands.filter(function (x) { return Math.abs(x - cx) <= a - G.endInset && !runHits(boxes, x, run, y2); });
    cands.sort(function (u, v) { return Math.abs(u - t) - Math.abs(v - t); });
    return cands.length ? cands[0] : t;
  }

  /* A route that runs out, steps over by a hair and comes back (out along x, a short step in y, back
     along x; or the same in the other axis) draws a doubled line with a stub: the two long runs are
     joined at the first one's start instead. Only a step of up to two connector steps is taken out, and
     the new route lies inside the old one's box. */
  function unspur(pts) {
    var changed = true, lim = G.step * 2;
    function turn(i, m, o) {   /* runs along m, steps along o, runs back along m */
      var a = pts[i], b = pts[i + 1], c = pts[i + 2], d = pts[i + 3];
      if (Math.abs(a[o] - b[o]) > 0.5 || Math.abs(b[m] - c[m]) > 0.5 || Math.abs(c[o] - d[o]) > 0.5) return false;
      if ((b[m] - a[m]) * (d[m] - c[m]) >= 0 || Math.abs(c[o] - a[o]) > lim) return false;
      if (Math.abs(c[o] - a[o]) < 0.5) { pts.splice(i + 1, 2); return true; }
      var np = {}; np[m] = a[m]; np[o] = c[o];
      pts.splice(i + 1, 2, np);
      return true;
    }
    while (changed) {
      changed = false;
      for (var i = 0; i + 3 < pts.length && !changed; i++) changed = turn(i, 'x', 'y') || turn(i, 'y', 'x');
    }
  }

  /* After the layout, which saw every node as its bounding box: bring each connector end at a use case
     onto the ellipse's outline, and each at an actor's figure onto the figure. Several ends at the top
     of a figure run down side by side and meet at its head in a short jog. */
  function fitEnds(p) {
    var groups = {}, labels = labelBoxes(p);
    p.rels.forEach(function (r) { if (r.points) unspur(r.points); });
    p.rels.forEach(function (r) {
      if (!r.points || r.points.length < 2) return;
      [[r.from, false], [r.to, true]].forEach(function (q) {
        var c = q[0];
        if (c.kind === 'box') return;
        var pt = q[1] ? r.points[r.points.length - 1] : r.points[0], side = U.sideAt(c, pt);
        if (!side || (c.kind === 'figure' && side === 'B')) return;
        var key = c.name + '|' + side;
        (groups[key] = groups[key] || { c: c, side: side, items: [] }).items.push({ r: r, last: q[1], t: side === 'T' || side === 'B' ? pt.x : pt.y });
      });
    });
    Object.keys(groups).forEach(function (k) {
      var gr = groups[k], c = gr.c, side = gr.side, vertical = side === 'L' || side === 'R', u = G.unit;
      gr.items.sort(function (a, b) { return a.t - b.t; });
      var ts = U.spreadEnds(gr.items.map(function (it) { return it.t; }), endRange(c, side), G.step);
      var head = c.kind === 'figure' && side === 'T', n = gr.items.length, cx = c.x + c.w / 2;
      /* The ends that carry a triangle (generalizations into one parent) share one triangle, UML's shared
         target style: they meet at the head's top, only the first keeps its mark. The others spread. */
      var marked = [], plain = [];
      gr.items.forEach(function (it) { (head && it.r.shape[it.last ? 'to' : 'from'] === 'triangle' ? marked : plain).push(it); });
      marked.forEach(function (it, k) { if (k) { it.r.shape[it.last ? 'to' : 'from'] = null; it.r.reach[it.last ? 'to' : 'from'] = 0; } });
      gr.items.forEach(function (it, i) {
        var pts = it.r.points, idx = it.last ? pts.length - 1 : 0, nxt = pts[idx === 0 ? 1 : pts.length - 2];
        var isMarked = marked.indexOf(it) >= 0, pi = plain.indexOf(it), np = plain.length;
        var t = ts[i], headX = isMarked ? cx : np > 1 ? cx + (pi / (np - 1) - 0.5) * u * 0.6 : Math.max(cx - u * 0.3, Math.min(cx + u * 0.3, t));
        if (head && n === 1) t = headX;
        else if (c.kind === 'usecase' && !vertical) t = clearLabel(c, side, t, nxt.y, labels);
        U.moveAlong(pts, idx, vertical, t);
        idx = it.last ? pts.length - 1 : 0;
        var end = pts[idx];
        if (head) {
          var jog = isMarked ? Math.round(u * 1.5) : Math.round(u * 0.75), dx = headX - cx, r = u / 2;
          end.y = c.y + r - Math.sqrt(Math.max(0, r * r - dx * dx));
          if (Math.abs(headX - t) > 0.5 && pts[idx === 0 ? 1 : pts.length - 2].y < c.y - jog - 2) {
            var yj = c.y - jog, a1 = { x: headX, y: yj }, a2 = { x: t, y: yj };
            end.x = headX;
            if (idx === 0) pts.splice(1, 0, a1, a2); else pts.splice(pts.length - 1, 0, a2, a1);
          } else if (isMarked && Math.abs(headX - t) > 0.5) { /* no room for the jog: the end keeps its own triangle */
            it.r.shape[it.last ? 'to' : 'from'] = 'triangle';
            it.r.reach[it.last ? 'to' : 'from'] = u * U.REACH.triangle;
          }
        } else end[vertical ? 'x' : 'y'] = depthAt(c, side, t);
      });
    });
  }

  /* ---------- the cards under the drawing ---------- */

  var sampleSvg = U.sampleSvg, textSample = U.textSample, chipSample = U.chipSample, swatch = U.swatch;

  /* a sample drawn in the neutral role, as an actor is */
  function neutral(svg) { svg.setAttribute('class', 'g-neutral'); return svg; }

  /* the use case's ellipse, optionally with the rule of its extension-point compartment */
  function ellipseSample(withRule) {
    var w = G.sampleW, h = G.sampleH, s = A.px('--stroke'), rx = w / 2 - s, ry = h / 2 - s, kids = [];
    kids.push(A.el('ellipse', { 'class': 'node', cx: w / 2, cy: h / 2, rx: rx, ry: ry }));
    if (withRule) {
      var y = h / 2 + ry * 0.25, hw = chordHalf(rx, ry, y - h / 2);
      kids.push(A.el('line', { 'class': 'node-rule', x1: w / 2 - hw, x2: w / 2 + hw, y1: y, y2: y }));
    }
    kids.push(A.el('ellipse', { 'class': 'node-outline', cx: w / 2, cy: h / 2, rx: rx, ry: ry }));
    return sampleSvg(w, h, kids);
  }

  /* an actor drawn as a box: the header-band node, small */
  function boxSample() {
    var w = Math.round(G.unit * 4.5), h = G.sampleH, s = A.px('--stroke'), r = A.smallRadius(), band = Math.round(h * 0.5);
    var x = s, y = s, bw = w - 2 * s, bh = h - 2 * s;
    var bandD = 'M' + x + ' ' + (y + band) + 'V' + (y + r) + 'Q' + x + ' ' + y + ' ' + (x + r) + ' ' + y + 'H' + (x + bw - r) + 'Q' + (x + bw) + ' ' + y + ' ' + (x + bw) + ' ' + (y + r) + 'V' + (y + band) + 'Z';
    return sampleSvg(w, h, [A.el('g', { 'class': 'g-neutral' }, [
      A.el('rect', { 'class': 'node', x: x, y: y, width: bw, height: bh, rx: r, ry: r }),
      A.el('path', { 'class': 'band', d: bandD }),
      A.el('line', { 'class': 'node-rule', x1: x, x2: x + bw, y1: y + band, y2: y + band }),
      A.el('rect', { 'class': 'node-outline', x: x, y: y, width: bw, height: bh, rx: r, ry: r })])]);
  }

  /* what the drawing uses, for the legend */
  function usage(p, view) {
    var u = { kinds: {}, figure: false, box: false, points: false, abstractUc: false, abstractActor: false, mults: false,
      outside: false, stereo: [], stereoSeen: {} };
    p.rels.forEach(function (r) {
      u.kinds[r.kind] = true;
      if (r.labels.from || r.labels.to) u.mults = true;
    });
    p.nodes.forEach(function (n) {
      n.chips.forEach(function (c) { if (!u.stereoSeen[c.label]) { u.stereoSeen[c.label] = true; u.stereo.push(c.label); } });
      if (n.kind === 'figure') u.figure = true;
      if (n.kind === 'box') u.box = true;
      if (n.kind === 'usecase') {
        if (n.points.length) u.points = true;
        if (n.ungrouped) u.outside = true;
      }
      if (n.titleItalic) { if (n.kind === 'usecase') u.abstractUc = true; else u.abstractActor = true; }
    });
    return u;
  }

  function buildLegend(p, view) {
    var u = usage(p, view);
    var nodes = [], rel = [], groups = [], marks = [];
    if (u.figure) nodes.push({ sample: neutral(U.actorSample()), text: 'An actor: a role outside the system' });
    if (u.box) nodes.push({ sample: boxSample(), text: 'An actor drawn as a box, usually a system' });
    var memW = Math.ceil(A.textWidth('name', 't-label t-italic')) + 4;
    if (u.abstractActor) nodes.push({ sample: textSample(memW, 'name', 't-label t-italic'), text: 'Italic: an abstract actor' });
    nodes.push({ sample: ellipseSample(false), text: 'A use case: something an actor gets done' });
    if (u.points) nodes.push({ sample: ellipseSample(true), text: 'Under the rule: the extension points where another use case may extend it' });
    if (u.abstractUc) nodes.push({ sample: textSample(memW, 'name', 't-label t-italic'), text: 'Italic: an abstract use case' });
    p.zones.forEach(function (z) { groups.push({ sample: swatch(z.group, false), text: z.label }); });
    if (p.hasSubjects && u.outside) groups.push({ sample: swatch(0, true), text: 'Outside every subject' });
    KIND_ORDER.forEach(function (k) {
      if (!u.kinds[k]) return;
      var shape = k === 'generalization' ? 'triangle' : (k === 'association' ? null : 'arrow');
      rel.push({ sample: U.lineSample(shape, k === 'include' || k === 'extend'), text: KIND_LEGEND[k] });
    });
    if (u.mults) {
      var mw = Math.ceil(A.textWidth('0..*', 't-data')) + 2;
      marks.push({ sample: textSample(mw, '0..*', 't-data'), text: 'At an association end: how many (1, 0..1, 0..*, 1..*)' });
    }
    var chipW = 0;
    u.stereo.forEach(function (l) { chipW = Math.max(chipW, A.chipWidth(l)); });
    u.stereo.forEach(function (l) {
      marks.push({ sample: chipSample(l, chipW), text: l === guillemets('actor') ? 'An actor drawn as a box' : 'Stereotype' });
    });
    return [{ title: 'Nodes', items: nodes }, { title: 'Relationships', items: rel }, { title: 'Groups', items: groups },
      { title: 'Marks', items: marks }];
  }

  function endWords(r) {
    var out = [];
    if (r.mults.from) out.push(r.from.title + ': ' + multWords(r.mults.from));
    if (r.mults.to) out.push(r.to.title + ': ' + multWords(r.mults.to));
    if (r.kind === 'extend') {
      if (r.src.condition) out.push('when ' + r.src.condition);
      if (r.src.extensionPoint) out.push('at ' + r.src.extensionPoint);
    }
    if (r.src.label) out.push(r.src.label);
    return out.join('; ');
  }

  function buildDetails(p) {
    var rows = p.rels.map(function (r) {
      var pill = A.h('span', 'pill' + (r.dashed ? ' dashed' : ''), KIND_WORDS[r.kind]);
      return { link: r.id, cells: [A.h('span', 'cell-data', r.from.title), pill, A.h('span', 'cell-data', r.to.title), endWords(r)] };
    });
    return { title: 'Relationships', columns: ['From', 'Kind', 'To', 'Details'], rows: rows };
  }

  function buildCounts(p) {
    var parts = [];
    if (p.zones.length) parts.push(plural(p.zones.length, 'subject'));
    parts.push(plural(p.actors.length, 'actor'), plural(p.useCases.length, 'use case'));
    var counts = {}, per = [];
    p.rels.forEach(function (r) { counts[r.kind] = (counts[r.kind] || 0) + 1; });
    KIND_ORDER.forEach(function (k) { if (counts[k]) per.push(plural(counts[k], k)); });
    parts.push(plural(p.rels.length, 'relationship') + (per.length ? ' (' + per.join(', ') + ')' : ''));
    return parts;
  }

  /* ---------- view options ---------- */

  function registerOptions() {
    A.viewOptions([
      { id: 'detail', type: 'choice', label: 'Detail', value: 'all', options: [
        { value: 'all', label: 'All details', key: '1' },
        { value: 'no-points', label: 'No extension points', key: '2' },
        { value: 'names', label: 'Names only', key: '3' }] }
    ]);
  }

  /* ---------- the page ---------- */

  /* A generalization between actors orders nothing for the layout: the shared layout would put the child
     on a later layer than its parent, below every subject, and run its connector around them. Its kind
     is hidden from the layout while it runs. */
  function holdActorGeneralizations(p, run) {
    var held = p.rels.filter(function (r) { return r.kind === 'generalization' && r.from.kind !== 'usecase'; });
    held.forEach(function (r) { r.kind = 'actor-generalization'; });
    function restore(v) { held.forEach(function (r) { r.kind = 'generalization'; }); return v; }
    return run(p).then(restore, function (e) { restore(); throw e; });
  }

  function drawElements(layer, p) {
    p.useCases.forEach(function (n) { drawUseCase(layer, n); });
    p.actors.forEach(function (n) { drawActor(layer, n); });
  }

  U.diagram({
    type: 'uml-use-case-diagram',
    title: 'UML use case diagram',
    notices: {
      failed: 'the elements are arranged in a grid that keeps each use case in its subject.',
      unavailable: 'the elements are arranged in a grid that keeps each use case in its subject and the connectors are simple paths.'
    },
    start: function (model, geometry) {
      G = geometry;
      registerOptions();
      return { detail: DETAILS.indexOf(A.view.detail) >= 0 ? A.view.detail : 'all' };
    },
    prepare: prepare,
    measure: function (p) { p.nodes.forEach(measure); },
    around: holdActorGeneralizations,
    fit: fitEnds,
    layers: [{ cls: 'zones', draw: U.drawZones }, { cls: 'edges', draw: U.drawEdges }, { cls: 'elements', draw: drawElements }],
    node: function (n) {
      var kind = n.kind === 'usecase' ? 'Use case ' : 'Actor ';
      return { id: n.name, ref: n.name, label: kind + n.title, aria: kind + n.title + ': pin its highlight' };
    },
    link: function (r) { return { label: r.from.title + ' ' + KIND_VERBS[r.kind] + ' ' + r.to.title }; },
    counts: buildCounts,
    legend: buildLegend,
    table: buildDetails
  });
})();
