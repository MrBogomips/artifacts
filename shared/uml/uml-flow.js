/* UML flow notation, shared by the types that draw a flow of control (state machine, activity,
   interaction overview): the control glyphs (initial and final nodes, choice, decision, merge, junction,
   fork and join bars, history, entry and exit points, terminate, flow final), their sizes, their drawing
   and their legend samples, and the words of a flow's label. Loaded after uml-layout.js and
   uml-notation.js and before the type's own renderer (assets/<type>.json lists them under "shared");
   registers on Artifact.uml.flow. Every glyph is drawn with existing roles: the node body and outline
   (a ring, a diamond), the connector head's ground (a solid mark), the notation stroke (a cross). No
   style value lives here: sizes derive from the theme's --arrowhead unit (U.G.unit). */
(function () {
  'use strict';
  var A = window.Artifact;
  var U = (A.uml = A.uml || {});
  var F = (U.flow = U.flow || {});

  /* the glyphs, as [width, height] in --arrowhead units; a bar's length is set by its degree */
  var GLYPHS = {
    initial: [2, 2], final: [2.5, 2.5], flowFinal: [2.25, 2.25], terminate: [2, 2],
    choice: [4, 3], decision: [4, 3], merge: [4, 3], junction: [1.25, 1.25],
    shallowHistory: [2.5, 2.5], deepHistory: [2.5, 2.5], entryPoint: [1.75, 1.75], exitPoint: [1.75, 1.75],
    fork: [7, 0.75], join: [7, 0.75]
  };
  var BAR_MIN = 7;          /* the shortest bar, in units */

  /* the layout options a flow asks of elkjs: cycles are broken by a depth-first walk from the first node,
     so a flow that loops back keeps its start at the top and only the loop's own flow runs upward */
  F.ELK_OPTIONS = { 'elk.layered.cycleBreaking.strategy': 'DEPTH_FIRST' };

  F.isGlyph = function (kind) { return GLYPHS.hasOwnProperty(kind); };
  F.isBar = function (kind) { return kind === 'fork' || kind === 'join'; };

  /* what a screen reader and the highlight call each glyph */
  F.WORDS = {
    initial: 'Initial node', final: 'Final node', flowFinal: 'Flow final', terminate: 'Terminate',
    choice: 'Choice', decision: 'Decision', merge: 'Merge', junction: 'Junction',
    shallowHistory: 'Shallow history', deepHistory: 'Deep history', entryPoint: 'Entry point', exitPoint: 'Exit point',
    fork: 'Fork', join: 'Join'
  };

  /* What each glyph means, for the legend. */
  F.LEGEND = {
    initial: 'Initial: where the flow starts',
    final: 'Final: the end of the flow (of the whole activity)',
    flowFinal: 'Flow final: the end of one flow only',
    terminate: 'Terminate: stops the machine at once',
    choice: 'Choice: the guards are evaluated when the flow arrives',
    decision: 'Decision: one of the guarded flows is taken',
    merge: 'Merge: the flows that arrive continue as one',
    junction: 'Junction: flows join or split with no decision of their own',
    shallowHistory: 'Shallow history: re-enters the last substate of the composite state',
    deepHistory: 'Deep history: re-enters the last configuration, at any depth',
    entryPoint: 'Entry point: a way into a composite state',
    exitPoint: 'Exit point: a way out of a composite state',
    fork: 'Fork: one flow splits into parallel flows',
    join: 'Join: parallel flows wait for each other and continue as one'
  };

  /* The size of a glyph node n (n.kind, and n.degree for a bar: the most connectors at one side).
     Sets n.w, n.h and clears the room around it. */
  F.size = function (n) {
    var u = U.G.unit, g = GLYPHS[n.kind];
    n.w = Math.round(g[0] * u);
    n.h = Math.round(g[1] * u);
    if (F.isBar(n.kind)) {
      var len = Math.round(Math.max(BAR_MIN * u, ((n.degree || 0) + 1) * U.G.step));
      if (n.vertical) { n.w = n.h; n.h = len; } else n.w = len;   /* a bar lies across the flow */
    }
    n.padTop = 0; n.padR = 0; n.generic = 0;
  };

  /* Turn the bars of drawing p to lie across a flow that runs in direction `dir` ('DOWN' or 'RIGHT'). */
  F.orient = function (p, dir) {
    p.nodes.forEach(function (n) {
      if (!F.isBar(n.kind)) return;
      n.vertical = dir === 'RIGHT';
      F.size(n);
    });
  };

  function cross(g, cx, cy, d) {
    g.appendChild(A.el('line', { 'class': 'notation', x1: cx - d, y1: cy - d, x2: cx + d, y2: cy + d }));
    g.appendChild(A.el('line', { 'class': 'notation', x1: cx - d, y1: cy + d, x2: cx + d, y2: cy - d }));
  }

  /* a solid mark with the outline a highlight strokes */
  function solid(g, tag, attrs) {
    var s = A.el(tag, attrs); s.setAttribute('class', 'edge-head');
    var o = A.el(tag, attrs); o.setAttribute('class', 'node-outline');
    g.appendChild(s); g.appendChild(o);
  }

  /* Draw the glyph of n (n.kind, n.x, n.y, n.w, n.h) into the group `g`, in the node roles of the group
     the caller set on g. */
  F.glyph = function (g, n) {
    var u = U.G.unit, cx = n.x + n.w / 2, cy = n.y + n.h / 2, r = n.w / 2, k = n.kind;
    if (k === 'initial') { solid(g, 'circle', { cx: cx, cy: cy, r: r }); return; }
    if (k === 'junction') { solid(g, 'circle', { cx: cx, cy: cy, r: r }); return; }
    if (F.isBar(k)) { solid(g, 'rect', { x: n.x, y: n.y, width: n.w, height: n.h, rx: Math.min(n.w, n.h) / 2 }); return; }
    if (k === 'final') {
      g.appendChild(A.el('circle', { 'class': 'node', cx: cx, cy: cy, r: r }));
      g.appendChild(A.el('circle', { 'class': 'edge-head', cx: cx, cy: cy, r: r - u * 0.5 }));
      g.appendChild(A.el('circle', { 'class': 'node-outline', cx: cx, cy: cy, r: r }));
      return;
    }
    if (k === 'choice' || k === 'decision' || k === 'merge') {
      var pts = [[cx, n.y], [n.x + n.w, cy], [cx, n.y + n.h], [n.x, cy]].map(function (q) { return q.join(','); }).join(' ');
      g.appendChild(A.el('polygon', { 'class': 'node', points: pts, 'stroke-linejoin': 'round' }));
      g.appendChild(A.el('polygon', { 'class': 'node-outline', points: pts, 'stroke-linejoin': 'round' }));
      return;
    }
    if (k === 'terminate') { cross(g, cx, cy, r * 0.8); return; }
    g.appendChild(A.el('circle', { 'class': 'node', cx: cx, cy: cy, r: r }));
    if (k === 'shallowHistory' || k === 'deepHistory') {
      g.appendChild(A.text(cx, cy + 0.5, k === 'deepHistory' ? 'H*' : 'H', 't-frame', { 'text-anchor': 'middle', 'dominant-baseline': 'central' }));
    } else if (k === 'flowFinal') cross(g, cx, cy, r * 0.5);
    else if (k === 'exitPoint') cross(g, cx, cy, r * 0.5);
    g.appendChild(A.el('circle', { 'class': 'node-outline', cx: cx, cy: cy, r: r }));
  };

  /* A glyph node: a transparent hit area over its box and the glyph, in the node-group of n.group. Kept
     as n.el. */
  F.drawGlyph = function (layer, n) {
    var g = A.el('g', { 'class': 'node-group ctrl ' + A.groupClass(n.group) });
    g.appendChild(A.el('rect', { 'class': 'row-bg', x: n.x, y: n.y, width: n.w, height: n.h }));
    F.glyph(g, n);
    layer.appendChild(g);
    n.el = g;
    return g;
  };

  /* a glyph for a legend card, in the neutral role */
  F.sample = function (kind) {
    var s = A.px('--stroke'), n = { kind: kind, degree: 0 };
    F.size(n);
    if (F.isBar(kind)) n.w = Math.round(U.G.unit * 3.5);
    n.x = s; n.y = s;
    var g = A.el('g', { 'class': 'g-neutral' });
    F.glyph(g, n);
    var w = Math.max(n.w + 2 * s, U.G.unit * 4), h = Math.max(n.h + 2 * s, U.G.sampleH);
    g.setAttribute('transform', 'translate(' + (w - n.w - 2 * s) / 2 + ',' + (h - n.h - 2 * s) / 2 + ')');
    return U.sampleSvg(w, h, [g]);
  };

  /* ---------- the words of a flow ---------- */

  /* "trigger [guard] / effect": each part when present */
  F.transitionText = function (t) {
    var s = t.trigger || '';
    if (t.guard) s += (s ? ' ' : '') + '[' + t.guard + ']';
    if (t.effect) s += (s ? ' ' : '') + '/ ' + t.effect;
    return s;
  };

  /* An open arrowhead flow from r.from to r.to: its end shape and reach, for a connector that carries
     no other mark. */
  F.flowEnds = function (r) {
    var u = U.G.unit;
    r.shape = { from: null, to: 'arrow' };
    r.reach = { from: 0, to: u * U.REACH.arrow };
  };

  /* the zigzag of an interrupting flow, a small bolt across the middle of its longest run, drawn into the
     connector's group (the notation stroke) */
  F.bolt = function (g, pts) {
    var best = -1, len = 0, k, u = U.G.unit;
    for (k = 0; k + 1 < pts.length; k++) {
      var d = Math.abs(pts[k + 1].x - pts[k].x) + Math.abs(pts[k + 1].y - pts[k].y);
      if (d > len) { len = d; best = k; }
    }
    if (best < 0 || len < u * 4) return;
    var a = pts[best], b = pts[best + 1], dx = Math.sign(b.x - a.x), dy = Math.sign(b.y - a.y);
    var mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, nx = -dy, ny = dx, h = u * 0.9, l = u * 0.9;
    function at(along, side) { return (mx + dx * along + nx * side) + ',' + (my + dy * along + ny * side); }
    g.appendChild(A.el('polyline', { 'class': 'notation', fill: 'none', points: [at(-l, 0), at(-l * 0.2, h), at(l * 0.2, -h), at(l, 0)].join(' ') }));
  };
  /* ---------- text ---------- */

  /* `text` wrapped at `maxW` pixels, measured in the text role `cls`, into at most `maxLines` lines, the
     rest elided with an ellipsis */
  F.wrap = function (text, cls, maxW, maxLines) {
    var lines = [], cur = '';
    String(text).split(/\s+/).forEach(function (w) {
      var t = cur ? cur + ' ' + w : w;
      if (cur && A.textWidth(t, cls) > maxW) { lines.push(cur); cur = w; } else cur = t;
    });
    if (cur) lines.push(cur);
    if (lines.length > maxLines) {
      var last = lines.slice(maxLines - 1).join(' ');
      while (last.length > 1 && A.textWidth(last + '\u2026', cls) > maxW) last = last.slice(0, -1).replace(/\s+$/, '');
      lines = lines.slice(0, maxLines - 1).concat([last + '\u2026']);
    }
    return lines;
  };

  /* the width of the chips in a row */
  F.chipsWidth = function (chips) {
    var w = 0;
    chips.forEach(function (c, i) { w += A.chipWidth(c.label) + (i ? A.chipMetrics.gap : 0); });
    return w;
  };

  /* chips centred on cx at the height cy, drawn into the group g */
  F.drawChips = function (g, chips, cx, cy) {
    var x = cx - F.chipsWidth(chips) / 2;
    chips.forEach(function (c) { g.appendChild(A.chip(x, cy, c.label, c.role)); x += A.chipWidth(c.label) + A.chipMetrics.gap; });
  };

  /* "[guard] {weight = n}": the label of an activity or overview flow */
  F.flowText = function (f) {
    var s = f.guard ? '[' + f.guard + ']' : '';
    if (f.weight) s += (s ? ' ' : '') + '{weight = ' + f.weight + '}';
    return s;
  };

  /* ---------- routing the flows between placed nodes ---------- */

  /* the height for the horizontal run of a Z route from pa down to pb: the one nearest `want` where
     neither the vertical runs nor the horizontal one touch a node that is not the flow's own */
  function clearY(p, r, pa, pb, want) {
    var G = U.G;
    var m = Math.ceil(G.edgeNode / 2), others = p.nodes.filter(function (n) { return n !== r.from && n !== r.to; });
    var cands = [want];
    others.forEach(function (n) { cands.push(n.y + n.h + (n.pinBot || 0) + G.unit * 1.5, n.y - (n.pinTop || 0) - G.unit * 1.5); });
    cands = cands.filter(function (y) { return y > pa.y + G.stub && y < pb.y - G.stub; })
      .sort(function (a, b) { return Math.abs(a - want) - Math.abs(b - want); });
    function hits(a, b) {
      return others.some(function (n) { return U.segmentHits(a, b, { x: n.x - m, y: n.y - m, w: n.w + n.padR + 2 * m, h: n.h + 2 * m }); });
    }
    for (var i = 0; i < cands.length; i++) {
      var y = cands[i];
      if (!hits(pa, { x: pa.x, y: y }) && !hits({ x: pa.x, y: y }, { x: pb.x, y: y }) && !hits({ x: pb.x, y: y }, pb)) return y;
    }
    return want;
  }

  /* a first route for every flow, ends spread along their sides, then the shared router mends the ones that
     cross a node or share a run */
  F.routeFlows = function (p, only, sparse) {
    var G = U.G, ends = Object.create(null), step = G.step, inset = G.endInset, laneCount = Object.create(null);
    var items = [];
    (only || p.rels).forEach(function (r) {
      if (r.self) return;
      var a = r.from, b = r.to, kind;
      if (b.y >= a.y + a.h - 1) kind = 'down'; else if (b.y + b.h <= a.y + 1) kind = 'up'; else kind = 'across';
      var sa, sb;
      if (kind === 'down') { sa = 'B'; sb = 'T'; } else if (kind === 'up') { sa = 'R'; sb = 'R'; } else if (b.x > a.x) { sa = 'R'; sb = 'L'; } else { sa = 'L'; sb = 'R'; }
      var it = { r: r, kind: kind, sa: sa, sb: sb };
      items.push(it);
      [[a, sa, 'a', b], [b, sb, 'b', a]].forEach(function (q) {
        var k = q[0].name + '|' + q[1];
        (ends[k] = ends[k] || { c: q[0], side: q[1], list: [] }).list.push({ it: it, end: q[2], other: q[3] });
      });
    });
    Object.keys(ends).forEach(function (k) {
      var e = ends[k], c = e.c, horizontalSide = e.side === 'T' || e.side === 'B';
      e.list.sort(function (m, n) { return horizontalSide ? m.other.x + m.other.w / 2 - (n.other.x + n.other.w / 2) : m.other.y - n.other.y; });
      var lo = horizontalSide ? c.x + inset : c.y + inset, hi = horizontalSide ? c.x + c.w - inset : c.y + c.h - inset;
      if (hi < lo) lo = hi = (lo + hi) / 2;
      var mid = (lo + hi) / 2, ts = U.spreadEnds(e.list.map(function () { return mid; }), { lo: lo, hi: hi }, step);
      if (e.list.length > 1) ts = U.spreadEnds(e.list.map(function (m, i) { return lo + (hi - lo) * (i + 0.5) / e.list.length; }), { lo: lo, hi: hi }, step);
      e.list.forEach(function (m, i) { m.it['t' + m.end] = ts[i]; });
    });
    function at(c, side, t) {
      if (side === 'T') return { x: t, y: c.y };
      if (side === 'B') return { x: t, y: c.y + c.h };
      return { x: side === 'L' ? c.x : c.x + c.w, y: t };
    }
    items.forEach(function (it) {
      var r = it.r, pa = at(r.from, it.sa, it.ta), pb = at(r.to, it.sb, it.tb), n = (laneCount[it.kind] = (laneCount[it.kind] || 0) + 1) - 1, pts;
      if (it.kind === 'down') {
        var my = Math.abs(pa.x - pb.x) < 0.5 ? null : clearY(p, r, pa, pb, (pa.y + pb.y) / 2 + (n % 3 - 1) * step);
        pts = my === null ? [pa, pb] : [pa, { x: pa.x, y: my }, { x: pb.x, y: my }, pb];
      } else if (it.kind === 'up') {
        var xr = Math.max(r.from.x + r.from.w + r.from.padR, r.to.x + r.to.w + r.to.padR) + Math.round(G.unit * 3) + n * step;
        pts = [pa, { x: xr, y: pa.y }, { x: xr, y: pb.y }, pb];
      } else {
        var mx = (pa.x + pb.x) / 2 + (n % 3 - 1) * step;
        pts = [pa, { x: mx, y: pa.y }, { x: mx, y: pb.y }, pb];
      }
      r.points = pts.filter(function (q, i) { return !i || Math.abs(q.x - pts[i - 1].x) > 0.01 || Math.abs(q.y - pts[i - 1].y) > 0.01; });
    });
    U.avoidWriting(p, true, sparse !== false);
  };


  /* ---------- a layered layout with no library ---------- */

  /* Nodes in layers top to bottom, for a flow drawn when elkjs could not be loaded: a node's layer is the
     length of the longest path to it from a start (a flow that closes a loop is cut where a depth-first
     walk finds it), the nodes of a layer sit side by side in the order of their predecessors, each near
     them. Interruptible regions (flat zones with .nodes) are fitted to their nodes. Connectors are routed
     by F.routeFlows. Returns the drawing's size, as a layout does. */
  F.layoutLayers = function (p) {
    var G = U.G, margin = G.margin, nodes = p.nodes, succ = Object.create(null), hasIn = Object.create(null), state = Object.create(null), post = [], back = Object.create(null), layer = Object.create(null), i;
    nodes.forEach(function (n) { succ[n.name] = []; });
    p.rels.forEach(function (r) { if (!r.self) { succ[r.from.name].push(r); hasIn[r.to.name] = true; } });
    function visit(n) {
      state[n.name] = 1;
      succ[n.name].forEach(function (r) {
        if (state[r.to.name] === 1) back[r.id] = true; else if (!state[r.to.name]) visit(r.to);
      });
      state[n.name] = 2; post.push(n);
    }
    nodes.filter(function (n) { return !hasIn[n.name]; }).concat(nodes).forEach(function (n) { if (!state[n.name]) visit(n); });
    post.reverse().forEach(function (n) {
      layer[n.name] = layer[n.name] || 0;
      succ[n.name].forEach(function (r) {
        if (!back[r.id]) layer[r.to.name] = Math.max(layer[r.to.name] || 0, layer[n.name] + 1);
      });
    });
    var layers = [];
    nodes.forEach(function (n) { (layers[layer[n.name]] = layers[layer[n.name]] || []).push(n); });
    var preds = Object.create(null);
    p.rels.forEach(function (r) { if (!r.self && !back[r.id]) (preds[r.to.name] = preds[r.to.name] || []).push(r.from); });
    var gapX = Math.round(G.unit * 6), widthOf = function (n) { return n.w + (n.padR || 0); }, cx = Object.create(null);
    layers.forEach(function (ns, k) {
      var want = Object.create(null);
      ns.forEach(function (n, j) {
        var ps = preds[n.name] || [], sum = 0;
        ps.forEach(function (q) { sum += cx[q.name]; });
        want[n.name] = k && ps.length ? sum / ps.length : j * (widthOf(n) + gapX);
      });
      ns.sort(function (a, b) { return want[a.name] - want[b.name]; });
      var right = -Infinity;
      ns.forEach(function (n) {
        var left = Math.max(want[n.name] - widthOf(n) / 2, right + gapX);
        cx[n.name] = left + widthOf(n) / 2; right = left + widthOf(n);
      });
    });
    var minX = Infinity, maxX = -Infinity;
    nodes.forEach(function (n) { minX = Math.min(minX, cx[n.name] - widthOf(n) / 2); maxX = Math.max(maxX, cx[n.name] + widthOf(n) / 2); });
    var y = margin, bottom = margin;
    layers.forEach(function (ns) {
      var h = 0, top;
      ns.forEach(function (n) { h = Math.max(h, n.h + (n.pinTop || 0) / 2 + (n.pinBot || 0) / 2); });
      ns.forEach(function (n) { n.x = margin + cx[n.name] - minX - widthOf(n) / 2; n.y = y + (h - n.h) / 2; });
      bottom = y + h;
      y += h + G.layerGap + G.labelH;
    });
    (p.zones || []).forEach(function (z) {
      if (!z.nodes || !z.nodes.length) return;
      var x1 = Infinity, x2 = -Infinity, y1 = Infinity, y2 = -Infinity;
      z.nodes.forEach(function (n) { x1 = Math.min(x1, n.x); x2 = Math.max(x2, n.x + widthOf(n)); y1 = Math.min(y1, n.y); y2 = Math.max(y2, n.y + n.h); });
      var pad = z.pad === undefined ? A.zoneMetrics.pad : z.pad;
      z.x = x1 - pad; z.w = x2 - x1 + 2 * pad; z.y = y1 - (z.headRoom === undefined ? A.zoneMetrics.padTop : z.headRoom); z.h = y2 - z.y + pad;
    });
    F.routeFlows(p);
    var size = { width: margin * 2 + maxX - minX, height: bottom + margin };
    (p.zones || []).forEach(function (z) { size.width = Math.max(size.width, z.x + z.w + margin); size.height = Math.max(size.height, z.y + z.h + margin); });
    return size;
  };

  /* ---------- connector ends meet the glyph's outline ---------- */

  var DIAMOND = { choice: true, decision: true, merge: true };

  /* the end's coordinate across its side, once it sits at `t` along it, for a diamond of box c */
  function diamondDepth(c, side, t) {
    var a = c.w / 2, b = c.h / 2, cx = c.x + a, cy = c.y + b;
    if (side === 'T') return cy - b * Math.max(0, 1 - Math.abs(t - cx) / a);
    if (side === 'B') return cy + b * Math.max(0, 1 - Math.abs(t - cx) / a);
    var dx = a * Math.max(0, 1 - Math.abs(t - cy) / b);
    return side === 'L' ? cx - dx : cx + dx;
  }

  /* After a layout, which saw every glyph as its bounding box: bring each connector end at a glyph onto
     its outline. A circle takes the end at the point of its outline that faces the run, its centre line;
     a diamond takes the ends of one side within the middle half of the side, a connector step apart, on
     the outline. A bar keeps its ends. `p.rels` run from r.from to r.to in r.points. */
  F.fitEnds = function (p) {
    var groups = Object.create(null), G = U.G;
    p.rels.forEach(function (r) {
      if (r.self || !r.points || r.points.length < 2) return;
      [[r.from, false], [r.to, true]].forEach(function (q) {
        var c = q[0];
        if (!c.pseudo || c.isZone || F.isBar(c.kind) || !F.isGlyph(c.kind)) return;
        var pts = r.points, idx = q[1] ? pts.length - 1 : 0, pt = pts[idx], side = U.sideAt(c, pt);
        if (!side) return;
        var key = c.name + '|' + side;
        (groups[key] = groups[key] || { c: c, side: side, items: [] }).items.push({ r: r, idx: q[1] ? -1 : 0, t: side === 'T' || side === 'B' ? pt.x : pt.y });
      });
    });
    Object.keys(groups).forEach(function (k) {
      var gr = groups[k], c = gr.c, side = gr.side, vertical = side === 'L' || side === 'R', cx = c.x + c.w / 2, cy = c.y + c.h / 2;
      gr.items.sort(function (a, b) { return a.t - b.t; });
      var ts;
      if (DIAMOND[c.kind]) {
        var mid = vertical ? cy : cx, half = (vertical ? c.h : c.w) / 4;
        ts = U.spreadEnds(gr.items.map(function (it) { return it.t; }), { lo: mid - half, hi: mid + half }, G.step);
      } else ts = gr.items.map(function () { return vertical ? cy : cx; });
      gr.items.forEach(function (it, i) {
        var pts = it.r.points, idx = it.idx < 0 ? pts.length - 1 : 0;
        U.moveAlong(pts, idx, vertical, ts[i]);
        idx = it.idx < 0 ? pts.length - 1 : 0;
        if (DIAMOND[c.kind]) pts[idx][vertical ? 'x' : 'y'] = diamondDepth(c, side, ts[i]);
      });
    });
  };
  /* ---------- corners of a diamond, straight runs ---------- */

  /* does the run a-b touch a node that is not an end of flow r, or the writing of a container (its name, its
     activities, a region's label)? */
  function blocked(p, r, a, b) {
    var m = Math.ceil(U.G.edgeNode / 2);
    return p.nodes.some(function (n) {
      return n !== r.from && n !== r.to && U.segmentHits(a, b, { x: n.x - m, y: n.y - m, w: n.w + (n.padR || 0) + 2 * m, h: n.h + 2 * m });
    }) || p.zones.some(function (z) {
      return (z.avoid || []).some(function (w) { return U.segmentHits(a, b, { x: z.x + w.x, y: z.y + w.y, w: w.w, h: w.h }); });
    });
  }

  /* The flows that leave a decision or a choice leave from its corners: the one that goes to a node on the
     left from the left corner, the one that goes to a node on the right from the right corner, the others
     from the bottom, so that two guards never start from the same point. Run before F.fitEnds. */
  F.diamondCorners = function (p) {
    var G = U.G;
    p.nodes.forEach(function (c) {
      if (!c.pseudo || (c.kind !== 'decision' && c.kind !== 'choice')) return;
      var outs = p.rels.filter(function (r) { return r.from === c && !r.self && r.points && r.points.length >= 3; });
      if (outs.length < 2) return;
      var cy = c.y + c.h / 2, used = {};
      outs.sort(function (a, b) { return a.points[a.points.length - 1].x - b.points[b.points.length - 1].x; });
      outs.forEach(function (r) {
        var pts = r.points, n = pts.length, pb = pts[n - 1];
        if (Math.abs(pts[n - 2].x - pb.x) > 0.5 || pb.y < cy + G.step) return;
        var side = pb.x < c.x - G.step ? 'L' : pb.x > c.x + c.w + G.step ? 'R' : null;
        if (!side || used[side]) return;
        var corner = { x: side === 'L' ? c.x : c.x + c.w, y: cy }, bend = { x: pb.x, y: cy };
        if (blocked(p, r, corner, bend) || blocked(p, r, bend, pb)) return;
        used[side] = true;
        r.points = [corner, bend, pb];
      });
    });
  };

  /* where an end may sit along its side of c: [lo, hi] */
  function endRange(c, side) {
    var vertical = side === 'L' || side === 'R', a = vertical ? c.y : c.x, len = vertical ? c.h : c.w, inset = U.G.endInset;
    if (c.pseudo && !c.isZone && !F.isBar(c.kind)) {
      var mid = a + len / 2, half = DIAMOND[c.kind] ? len / 4 : 0;
      return { lo: mid - half, hi: mid + half };
    }
    return { lo: a + inset, hi: a + len - inset };
  }

  /* A route that leaves or enters with a few pixels of jog between two parallel runs: move that end along its
     side, when the side allows it and no other end is near, so that the two runs become one. Run after
     F.fitEnds. */
  F.straighten = function (p) {
    var G = U.G, limit = Math.max(G.step * 1.5, G.unit * 1.5);
    function taken(c, side, t, skip) {
      return p.rels.some(function (o) {
        if (o === skip || o.self || !o.points) return false;
        return [[o.from, o.points[0]], [o.to, o.points[o.points.length - 1]]].some(function (q) {
          return q[0] === c && U.sideAt(c, q[1]) === side && Math.abs((side === 'T' || side === 'B' ? q[1].x : q[1].y) - t) < G.step * 0.8;
        });
      });
    }
    p.rels.forEach(function (r) {
      var pts = r.points;
      if (r.self || !pts || pts.length < 4) return;
      [false, true].forEach(function (atEnd) {
        pts = r.points;
        var v = atEnd ? pts.slice().reverse() : pts.slice();   /* v[0] is the end looked at */
        if (v.length < 4) return;
        var c = atEnd ? r.to : r.from, side = U.sideAt(c, v[0]);
        if (!side) return;
        var across = side === 'T' || side === 'B' ? 'x' : 'y', along = across === 'x' ? 'y' : 'x';
        /* v[0]-v[1] runs out of the side, v[1]-v[2] is the jog, v[2]-v[3] runs on in the same direction */
        if (Math.abs(v[0][across] - v[1][across]) > 0.5 || Math.abs(v[1][along] - v[2][along]) > 0.5 || Math.abs(v[2][across] - v[3][across]) > 0.5) return;
        var d = Math.abs(v[2][across] - v[1][across]);
        if (d < 0.3 || d > limit) return;
        var t = v[2][across], rg = endRange(c, side);
        if (t < rg.lo - 0.01 || t > rg.hi + 0.01 || taken(c, side, t, r)) {
          /* the end cannot move: the run beyond the jog moves to the end's line, if it turns away after it */
          var fixed = v[0][across];
          if (v.length < 5 || Math.abs(v[3][across] - v[4][across]) < 0.5) return;
          var a2 = { x: v[3].x, y: v[3].y };
          a2[across] = fixed;
          if ((a2[along] - v[0][along]) * (v[1][along] - v[0][along]) <= 0) return;   /* it must lie out from the side, not through the glyph */
          if (blocked(p, r, v[0], a2) || blocked(p, r, a2, v[4])) return;
          var nv2 = [v[0], a2].concat(v.slice(4));
          r.points = atEnd ? nv2.reverse() : nv2;
          return;
        }
        var e = { x: v[0].x, y: v[0].y };
        e[across] = t;
        if (DIAMOND[c.kind]) e[along] = diamondDepth(c, side, t);
        if (blocked(p, r, e, v[2]) || blocked(p, r, v[2], v[3])) return;
        var nv = [e].concat(v.slice(3));   /* the jog and the run beside it are one run now */
        r.points = atEnd ? nv.reverse() : nv;
      });
    });
  };
  /* ---------- a route kept inside a box ---------- */

  /* A new route for flow r that stays inside `box` {x, y, w, h}: orthogonal, off every node but its ends and
     off the boxes in `keepOff`, with few bends. `from` and `to` are the attachments {x, y, dx, dy} of the two
     ends (a point on the node and the unit vector out of it), or null to take any side of the node.
     Returns the points or null. */
  F.routeInside = function (p, r, box, from, to, keepOff) {
    var G = U.G, m = Math.ceil(G.edgeNode / 2), stub = G.stub, bend = G.unit * 3, i, j;
    function sides(c) {
      var out = [], b = c.y + c.h, rt = c.x + c.w, cx = c.x + c.w / 2, cy = c.y + c.h / 2;
      [[cx, c.y, 0, -1], [cx, b, 0, 1], [c.x, cy, -1, 0], [rt, cy, 1, 0]].forEach(function (q) { out.push({ x: q[0], y: q[1], dx: q[2], dy: q[3] }); });
      return out;
    }
    var obstacles = [];
    p.nodes.forEach(function (n) {
      var mine = n === r.from || n === r.to;
      obstacles.push(mine ? { x: n.x, y: n.y, w: n.w, h: n.h } : { x: n.x - m, y: n.y - m, w: n.w + (n.padR || 0) + 2 * m, h: n.h + 2 * m });
    });
    (keepOff || []).forEach(function (b) { obstacles.push({ x: b.x - m, y: b.y - m, w: b.w + 2 * m, h: b.h + 2 * m }); });
    function crossesBox(a, b, rc) {
      return Math.max(a.x, b.x) > rc.x + 0.01 && Math.min(a.x, b.x) < rc.x + rc.w - 0.01 && Math.max(a.y, b.y) > rc.y + 0.01 && Math.min(a.y, b.y) < rc.y + rc.h - 0.01;
    }
    function blockedRun(a, b) {
      if (Math.min(a.x, b.x) < box.x - 0.01 || Math.max(a.x, b.x) > box.x + box.w + 0.01 || Math.min(a.y, b.y) < box.y - 0.01 || Math.max(a.y, b.y) > box.y + box.h + 0.01) return true;
      for (var k = 0; k < obstacles.length; k++) if (crossesBox(a, b, obstacles[k])) return true;
      return false;
    }
    function stubbed(a) { return { q: a, s: { x: a.x + a.dx * stub, y: a.y + a.dy * stub } }; }
    var starts = (from ? [from] : sides(r.from)).map(stubbed), goals = (to ? [to] : sides(r.to)).map(stubbed);
    starts = starts.filter(function (a) { return !blockedRun(a.q, a.s) || a.q.forced; });
    goals = goals.filter(function (a) { return !blockedRun(a.q, a.s) || a.q.forced; });
    if (!starts.length || !goals.length) return null;
    var xs = {}, ys = {};
    function line(x, y) { xs[Math.round(x * 2)] = x; ys[Math.round(y * 2)] = y; }
    obstacles.forEach(function (o) { line(o.x, o.y); line(o.x + o.w, o.y + o.h); });
    line(box.x + G.unit, box.y + G.unit); line(box.x + box.w - G.unit, box.y + box.h - G.unit);
    starts.concat(goals).forEach(function (a) { line(a.s.x, a.s.y); line(a.q.x, a.q.y); });
    var X = Object.keys(xs).map(function (k) { return xs[k]; }).sort(function (a, b) { return a - b; });
    var Y = Object.keys(ys).map(function (k) { return ys[k]; }).sort(function (a, b) { return a - b; });
    function find(arr, v) { var lo = 0, hi = arr.length - 1; while (lo < hi) { var mid = (lo + hi) >> 1; if (arr[mid] < v - 0.25) lo = mid + 1; else hi = mid; } return lo; }
    var DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
    function dirOf(dx, dy) { for (var d = 0; d < 4; d++) if (DIRS[d][0] === dx && DIRS[d][1] === dy) return d; return -1; }
    var goalAt = Object.create(null), best = Object.create(null), open = [];
    goals.forEach(function (g) { goalAt[find(X, g.s.x) + ',' + find(Y, g.s.y) + ',' + dirOf(-g.q.dx, -g.q.dy)] = g; });
    starts.forEach(function (a) {
      var key = find(X, a.s.x) + ',' + find(Y, a.s.y) + ',' + dirOf(a.q.dx, a.q.dy);
      best[key] = { cost: stub, prev: null, start: a };
      open.push({ cost: stub, i: find(X, a.s.x), j: find(Y, a.s.y), d: dirOf(a.q.dx, a.q.dy), key: key });
    });
    var found = null;
    while (open.length) {
      var bi = 0;
      for (i = 1; i < open.length; i++) if (open[i].cost < open[bi].cost) bi = i;
      var cur = open.splice(bi, 1)[0];
      if (cur.cost > best[cur.key].cost + 1e-9) continue;
      if (goalAt[cur.key]) { found = cur; break; }
      for (var nd = 0; nd < 4; nd++) {
        if ((nd + 2) % 4 === cur.d) continue;
        var ni = cur.i + (nd === 1 ? 1 : nd === 3 ? -1 : 0), nj = cur.j + (nd === 2 ? 1 : nd === 0 ? -1 : 0);
        if (ni < 0 || nj < 0 || ni >= X.length || nj >= Y.length) continue;
        var a = { x: X[cur.i], y: Y[cur.j] }, b = { x: X[ni], y: Y[nj] };
        if (blockedRun(a, b)) continue;
        var cost = cur.cost + Math.abs(b.x - a.x) + Math.abs(b.y - a.y) + (nd === cur.d ? 0 : bend);
        var key = ni + ',' + nj + ',' + nd;
        if (best[key] === undefined || cost < best[key].cost - 1e-9) {
          best[key] = { cost: cost, prev: cur.key };
          open.push({ cost: cost, i: ni, j: nj, d: nd, key: key });
        }
      }
    }
    if (!found) return null;
    var pts = [], k = found.key;
    while (k !== null) { var e = best[k], ix = k.split(','); pts.unshift({ x: X[+ix[0]], y: Y[+ix[1]] }); if (e.prev === null) pts.unshift({ x: e.start.q.x, y: e.start.q.y }); k = e.prev; }
    var goal = goalAt[found.key];
    pts.push({ x: goal.q.x, y: goal.q.y });
    pts = pts.filter(function (q, n) { return !n || Math.abs(q.x - pts[n - 1].x) > 0.01 || Math.abs(q.y - pts[n - 1].y) > 0.01; });
    return pts.filter(function (q, n, arr) {
      if (n === 0 || n === arr.length - 1) return true;
      return !((Math.abs(arr[n - 1].x - q.x) < 0.01 && Math.abs(q.x - arr[n + 1].x) < 0.01) || (Math.abs(arr[n - 1].y - q.y) < 0.01 && Math.abs(q.y - arr[n + 1].y) < 0.01));
    });
  };

  /* ---------- a connector meets a circle square ---------- */

  /* a connector that meets a circle on its side, after a short jog, and then runs back under or over the circle
     is made to run straight to the circle's side on the line through its centre; null when it is not so */
  function squareDetour(p, r, c, v) {
    var G = U.G, cx = c.x + c.w / 2, cy = c.y + c.h / 2;
    if (Math.abs(v[0].y - v[1].y) > 0.5 || Math.abs(v[1].x - v[2].x) > 0.5 || Math.abs(v[2].y - v[3].y) > 0.5 || Math.abs(v[3].x - v[4].x) > 0.5) return null;
    if (Math.abs(v[2].y - v[1].y) > c.h + G.stub || (v[1].x - cx) * (v[3].x - cx) >= 0) return null;
    var left = v[3].x < cx, x3 = left ? Math.min(v[3].x, c.x - G.stub) : Math.max(v[3].x, c.x + c.w + G.stub);
    var e = { x: left ? c.x : c.x + c.w, y: cy }, a = { x: x3, y: cy }, b = { x: x3, y: v[4].y };
    if (blocked(p, r, e, a) || blocked(p, r, a, b) || blocked(p, r, b, { x: v[4].x + (v[4].x > b.x ? -1.5 : 1.5), y: v[4].y })) return null;
    return [e, a, b].concat(v.slice(5));
  }

  /* A connector that comes to a circle (a history, a junction, an entry point...) along its side, with a few pixels of
     jog beside it, is made to come in square: it takes the side that faces its run and meets the circle on the
     line through its centre, after a run a stub long. Run after F.fitEnds. */
  F.squareEnds = function (p) {
    var G = U.G;
    p.rels.forEach(function (r) {
      if (r.self || !r.points || r.points.length < 5) return;
      [false, true].forEach(function (atEnd) {
        var c = atEnd ? r.to : r.from;
        if (!c.pseudo || c.isZone || F.isBar(c.kind) || DIAMOND[c.kind] || c.w !== c.h) return;
        var v = atEnd ? r.points.slice().reverse() : r.points.slice(), side = U.sideAt(c, v[0]);
        if ((side === 'L' || side === 'R') && v.length >= 6 && squareDetour(p, r, c, v)) { r.points = atEnd ? squareDetour(p, r, c, v).reverse() : squareDetour(p, r, c, v); return; }
        if ((side !== 'T' && side !== 'B') || v.length < 5) return;
        if (Math.abs(v[0].x - v[1].x) > 0.5 || Math.abs(v[1].y - v[2].y) > 0.5 || Math.abs(v[2].x - v[3].x) > 0.5) return;
        var cx = c.x + c.w / 2, cy = c.y + c.h / 2, x2 = v[2].x, run = Math.abs(v[1].y - v[0].y);
        if (Math.abs(x2 - cx) > c.w / 2 + G.stub || run > c.h / 2 + G.stub * 2) return;
        var left = x2 < cx, x3 = left ? Math.min(x2, c.x - G.stub) : Math.max(x2, c.x + c.w + G.stub);
        var e = { x: left ? c.x : c.x + c.w, y: cy }, a = { x: x3, y: cy }, b = { x: x3, y: v[3].y };
        if (blocked(p, r, e, a) || blocked(p, r, a, b)) return;
        var tail = v.slice(4), nv = [e, a, b].concat(tail);
        nv = nv.filter(function (q, i, arr) {
          if (!i || i === arr.length - 1) return true;
          return !((Math.abs(arr[i - 1].x - q.x) < 0.01 && Math.abs(q.x - arr[i + 1].x) < 0.01) || (Math.abs(arr[i - 1].y - q.y) < 0.01 && Math.abs(q.y - arr[i + 1].y) < 0.01));
        });
        r.points = atEnd ? nv.reverse() : nv;
      });
    });
  };

  /* ---------- runs of different flows keep apart ---------- */

  /* Two runs of different flows that run side by side closer than two arrowheads, or that lie on one line with
     less than that between them, look like one: the run that can move (a run between two bends) moves away from
     the other until they are two arrowheads apart. Ends at one side of one node keep their own spacing. */
  F.separateRuns = function (p) {
    var D = 2 * U.G.unit;
    function segmentsOf() {
      var out = [];
      p.rels.forEach(function (r) {
        if (r.self || !r.points) return;
        for (var i = 0; i + 1 < r.points.length; i++) {
          var a = r.points[i], b = r.points[i + 1], vert = Math.abs(a.x - b.x) < 0.5;
          if (!vert && Math.abs(a.y - b.y) >= 0.5) continue;
          out.push({ r: r, i: i, vert: vert, c: vert ? a.x : a.y, lo: vert ? Math.min(a.y, b.y) : Math.min(a.x, b.x), hi: vert ? Math.max(a.y, b.y) : Math.max(a.x, b.x),
            end: i === 0 ? r.from : i + 2 === r.points.length ? r.to : null });
        }
      });
      return out;
    }
    function sameSide(s, t) {
      if (!s.end || s.end !== t.end) return false;
      var a = s.i === 0 ? s.r.points[0] : s.r.points[s.r.points.length - 1], b = t.i === 0 ? t.r.points[0] : t.r.points[t.r.points.length - 1];
      return U.sideAt(s.end, a) === U.sideAt(t.end, b);
    }
    function conflict(s, t) {
      if (s.r === t.r || s.vert !== t.vert) return false;
      var d = Math.abs(s.c - t.c);
      if (d >= D - 0.5) return false;
      var gap = Math.max(s.lo, t.lo) - Math.min(s.hi, t.hi);
      if (gap > -1 && !(d < 1 && gap < D)) return false;
      return !sameSide(s, t);
    }
    /* an end run slides along the side of its node (not a glyph: its end is fixed) */
    function tryEnd(s, other) {
      var pts = s.r.points, n = pts.length, first = s.i === 0, e = first ? s.r.from : s.r.to;
      if (n < 3 || (e.pseudo && !e.isZone)) return false;
      var ei = first ? 0 : n - 1, bi = first ? 1 : n - 2, ni = first ? 2 : n - 3, axis = s.vert ? 'x' : 'y', inset = U.G.endInset;
      var lo = e[axis] + inset, hi = e[axis] + (s.vert ? e.w : e.h) - inset, next = pts[ni], room = U.G.unit * 1.5;
      if (hi < lo) return false;
      var cands = [other.c + D, other.c - D].sort(function (a, b) { return Math.abs(a - s.c) - Math.abs(b - s.c); });
      for (var k = 0; k < cands.length; k++) {
        var nc = cands[k];
        if (nc < lo - 0.01 || nc > hi + 0.01) continue;
        if ((next[axis] - nc) * (next[axis] - s.c) <= 0 || Math.abs(next[axis] - nc) < room) continue;
        var ne = { x: pts[ei].x, y: pts[ei].y }, nb = { x: pts[bi].x, y: pts[bi].y }; ne[axis] = nc; nb[axis] = nc;
        if (blocked(p, s.r, ne, nb) || blocked(p, s.r, nb, next)) continue;
        pts[ei][axis] = nc; pts[bi][axis] = nc;
        return true;
      }
      return false;
    }
    function tryMove(s, other) {
      if (s.i === 0 || s.i + 2 >= s.r.points.length) return tryEnd(s, other);
      var pts = s.r.points, a = pts[s.i], b = pts[s.i + 1], prev = pts[s.i - 1], next = pts[s.i + 2], axis = s.vert ? 'x' : 'y';
      var dirs = Math.abs(s.c - other.c) < 0.5 ? [1, -1] : [s.c > other.c ? 1 : -1];
      for (var k = 0; k < dirs.length; k++) {
        var nc = other.c + dirs[k] * D;
        if ((prev[axis] - nc) * (prev[axis] - s.c) <= 0 || (next[axis] - nc) * (next[axis] - s.c) <= 0) continue;
        var room = U.G.unit * 1.5;   /* an end run keeps the length of an arrowhead */
        if (Math.abs(prev[axis] - nc) < room || Math.abs(next[axis] - nc) < room) continue;
        var na = { x: a.x, y: a.y }, nb = { x: b.x, y: b.y }; na[axis] = nc; nb[axis] = nc;
        if (blocked(p, s.r, prev, na) || blocked(p, s.r, na, nb) || blocked(p, s.r, nb, next)) continue;
        a[axis] = nc; b[axis] = nc;
        return true;
      }
      return false;
    }
    for (var iter = 0; iter < 12; iter++) {
      var segs = segmentsOf(), moved = false;
      for (var x = 0; x < segs.length && !moved; x++) {
        for (var y = x + 1; y < segs.length && !moved; y++) {
          if (!conflict(segs[x], segs[y])) continue;
          moved = tryMove(segs[x], segs[y]) || tryMove(segs[y], segs[x]);
        }
      }
      if (!moved) break;
    }
  };
  /* ---------- a flow does not leave a circle back along the flow that came in ---------- */

  /* A connector that leaves a circle (a junction, a history...) on the line of the connector that comes in, in
     the opposite direction, is drawn over it: it leaves by the side that faces its run instead, with a short run
     before it turns. Run before F.fitEnds. */
  F.leaveSideways = function (p) {
    var G = U.G;
    p.rels.forEach(function (r) {
      var c = r.from, pts = r.points;
      if (r.self || !pts || pts.length < 3 || c.isZone || !c.pseudo || F.isBar(c.kind) || DIAMOND[c.kind] || Math.abs(c.w - c.h) > 0.5) return;
      var a = pts[0], b = pts[1];
      if (Math.abs(a.x - b.x) > 0.5) return;
      var up = b.y < a.y, shared = p.rels.some(function (o) {
        if (o === r || o.self || o.to !== c || !o.points || o.points.length < 2) return false;
        var q = o.points[o.points.length - 1], q1 = o.points[o.points.length - 2];
        return Math.abs(q.x - a.x) < 0.5 && Math.abs(q1.x - a.x) < 0.5 && (up ? q1.y < q.y : q1.y > q.y);
      });
      if (!shared) return;
      var next = pts[2], right = next.x >= a.x, rad = c.w / 2, cy = c.y + rad;
      var xs = right ? c.x + c.w + G.stub : c.x - G.stub, e = { x: right ? c.x + c.w : c.x, y: cy }, s1 = { x: xs, y: cy }, s2 = { x: xs, y: b.y };
      if ((right && xs >= next.x - 1) || (!right && xs <= next.x + 1)) return;
      if (blocked(p, r, e, s1) || blocked(p, r, s1, s2) || blocked(p, r, s2, next)) return;
      r.points = [e, s1, s2].concat(pts.slice(2));
    });
  };
  /* ---------- a label that a connector strikes slides along its own run ---------- */

  /* The labels, then: a label that another connector runs through slides along the run of its own connector that it
     sits beside, to the nearest place where it touches no node, label or connector. */
  F.placeLabels = function (p) {
    U.placeLabels(p);
    var step = Math.max(2, Math.round(U.G.unit / 2));
    function hits(a, b, k) { return Math.max(a.x, b.x) > k.x + 0.5 && Math.min(a.x, b.x) < k.x + k.w - 0.5 && Math.max(a.y, b.y) > k.y + 0.5 && Math.min(a.y, b.y) < k.y + k.h - 0.5; }
    function over(a, b) { return a.x < b.x + b.w - 0.5 && a.x + a.w > b.x + 0.5 && a.y < b.y + b.h - 0.5 && a.y + a.h > b.y + 0.5; }
    var all = [];
    p.rels.forEach(function (r) { ['from', 'to', 'center'].forEach(function (k) { if (r.labels && r.labels[k] && r.labels[k].at) all.push({ r: r, lab: r.labels[k] }); }); });
    function crossesBorder(box) {
      return p.zones.some(function (z) {
        var inside = box.x >= z.x - 0.5 && box.y >= z.y - 0.5 && box.x + box.w <= z.x + z.w + 0.5 && box.y + box.h <= z.y + z.h + 0.5;
        return !inside && over(box, { x: z.x, y: z.y, w: z.w, h: z.h });
      });
    }
    function clear(box, owner, own) {
      if (crossesBorder(box)) return false;
      if (p.nodes.some(function (n) { return over(box, { x: n.x, y: n.y, w: n.w + (n.padR || 0), h: n.h }); })) return false;
      if (all.some(function (o) { return o.lab !== own && over(box, o.lab.at); })) return false;
      return !p.rels.some(function (r) {
        if (r.self || !r.points) return false;
        for (var i = 0; i + 1 < r.points.length; i++) if (hits(r.points[i], r.points[i + 1], box)) return true;
        return false;
      });
    }
    var pad = Math.max(2, Math.round(U.G.unit / 2));
    all.forEach(function (e) {
      var r = e.r, L = e.lab.at;
      if (r.self || !r.points || clear(L, r, e.lab)) return;
      var cands = [], cx = L.x + L.w / 2, cy = L.y + L.h / 2;
      /* beside each run of its own connector, on either side, at every place along it and just beside the others */
      for (var i = 0; i + 1 < r.points.length; i++) {
        var a = r.points[i], b = r.points[i + 1], vert = Math.abs(a.x - b.x) < 0.5;
        if (!vert && Math.abs(a.y - b.y) > 0.5) continue;
        var lo = vert ? Math.min(a.y, b.y) : Math.min(a.x, b.x), hi = vert ? Math.max(a.y, b.y) : Math.max(a.x, b.x);
        var size = vert ? L.h : L.w, from = lo + size / 2, to = hi - size / 2, along = [], c;
        if (to < from) continue;
        for (c = from; c <= to + 0.01; c += step) along.push(c);
        along.push(to);
        p.rels.forEach(function (o) {
          if (o === r || o.self || !o.points) return;
          o.points.forEach(function (q) { var d = vert ? q.y : q.x, h = size / 2 + 1; [d - h, d + h].forEach(function (v) { if (v >= from && v <= to) along.push(v); }); });
        });
        along.forEach(function (v) {
          [-1, 1].forEach(function (side) {
            var box = vert ? { x: side < 0 ? a.x - pad - L.w : a.x + pad, y: v - L.h / 2, w: L.w, h: L.h }
              : { x: v - L.w / 2, y: side < 0 ? a.y - pad - L.h : a.y + pad, w: L.w, h: L.h };
            cands.push({ box: box, d: Math.abs(box.x + box.w / 2 - cx) + Math.abs(box.y + box.h / 2 - cy) });
          });
        });
      }
      cands.sort(function (m, n) { return m.d - n.d; });
      for (var k = 0; k < cands.length; k++) if (clear(cands[k].box, r, e.lab)) { e.lab.at = cands[k].box; return; }
    });
  };
  /* ---------- a jog that is too small to read as a bend ---------- */

  /* A jog inside a connector (a short run between two parallel ones) shorter than 1.75 units looks like a flaw:
     the run on its far side moves away until the jog is 1.75 units long, if nothing is in its way. */
  F.widenJogs = function (p) {
    var want = Math.ceil(U.G.unit * 1.75) + 0.5;
    p.rels.forEach(function (r) {
      var pts = r.points;
      if (r.self || !pts) return;
      for (var i = 1; i + 3 < pts.length; i++) {
        var a = pts[i], b = pts[i + 1], vert = Math.abs(a.x - b.x) < 0.5;
        if (!vert && Math.abs(a.y - b.y) > 0.5) continue;
        var d = vert ? Math.abs(a.y - b.y) : Math.abs(a.x - b.x);
        if (d < 0.3 || d >= want - 0.5) continue;
        var axis = vert ? 'y' : 'x', dir = b[axis] > a[axis] ? 1 : -1, shift = want - d;
        var c = pts[i + 2], n1 = { x: b.x, y: b.y }, n2 = { x: c.x, y: c.y };
        if (Math.abs(b[axis] - c[axis]) > 0.5) continue;                      /* the far run is a perpendicular one */
        n1[axis] += dir * shift; n2[axis] += dir * shift;
        var after = pts[i + 3];
        if ((after[axis] - n2[axis]) * (after[axis] - c[axis]) <= 0 || Math.abs(after[axis] - n2[axis]) < U.G.unit * 1.5) continue;
        if (blocked(p, r, a, n1) || blocked(p, r, n1, n2) || blocked(p, r, n2, after)) continue;
        b[axis] = n1[axis]; c[axis] = n2[axis];
      }
    });
  };
})();
