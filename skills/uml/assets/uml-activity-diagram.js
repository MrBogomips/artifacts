/* UML activity diagram renderer: draws an activity model as action nodes (a rounded node with the name
   centred, a rake for a call of a behavior, pins on the top and bottom border), send signal and accept
   event pentagons, the time event hourglass, object nodes, the control glyphs of the shared flow notation
   (initial, final, flow final, decision, merge, fork, join), interruptible regions as dashed boundaries
   and partitions as lanes (columns with a header, each node centred in its lane), joined by flows
   labelled "[guard] {weight}", with the legend, the counts line and the flows table. Registered with the
   page core under the type "uml-activity-diagram"; the layout and the notation it shares with the other
   UML types are in shared/uml/ (uml-layout.js, uml-notation.js, uml-flow.js and the driver
   uml-diagram.js, loaded before this file). Without partitions the layout is the shared one (elkjs,
   layered top to bottom). With partitions elkjs places the rows, then each node is centred in its lane
   and the connectors are routed again with the shared router. The page offers three levels of detail
   (view option), each of which draws the diagram again. No style value lives here: roles come from
   page.css classes and the shared primitives, sizes derive from the theme's geometry tokens. */
(function () {
  'use strict';
  var A = window.Artifact;
  var U = A.uml, F = U.flow;

  var HM = A.headerMetrics, CM = A.chipMetrics;
  var G = null;
  var plural = U.plural, guillemets = U.guillemets;

  var DETAILS = ['all', 'no-pins', 'names'];
  var ACTIONS = { action: 'Action', call: 'Call behavior', send: 'Send signal', accept: 'Accept event', time: 'Time event', object: 'Object' };
  var WORDS = { action: 'Action', call: 'Call of', send: 'Send signal', accept: 'Accept event', time: 'Time event', object: 'Object node' };
  var NAME_WIDTH = 16;     /* in units: a name wraps at this width ... */
  var NAME_LINES = 3;      /* ... into at most this many lines */

  /* ---------- model preparation ---------- */

  function lineHeight() { return Math.round(G.unit * 1.75); }

  function prepare(model, view) {
    var parts = model.partitions || [], lanes = parts.map(function (pt, i) { return { id: pt.id, name: pt.name, group: i + 1, nodes: [] }; });
    var laneBy = Object.create(null), byId = Object.create(null), nodes = [], zones = [], zoneById = Object.create(null), regionOf = Object.create(null);
    lanes.forEach(function (l) { laneBy[l.id] = l; });
    (model.regions || []).forEach(function (rg) {
      var z = { id: rg.id, name: rg.id, label: rg.name || '', title: rg.name || 'Interruptible region', src: rg, isZone: true, region: true, nodes: [], parent: null,
        padTop: 0, padR: 0, generic: 0, group: 'neutral' };
      zones.push(z); zoneById[z.id] = z;
      (rg.nodes || []).forEach(function (id) { regionOf[id] = z; });
    });
    model.nodes.forEach(function (s) {
      var kind = s.kind || 'action', lane = s.partition ? laneBy[s.partition] : null;
      var chips = view.detail === 'names' ? [] : (s.stereotypes || []).map(function (x) { return { label: guillemets(x), role: 'stereotype' }; });
      var n = { name: s.id, title: s.name || F.WORDS[kind] || kind, kind: kind, src: s, group: lane ? lane.group : 0, ungrouped: false, chips: chips,
        zone: regionOf[s.id] || null, lane: lane, padTop: 0, padR: 0, generic: 0, loop: null, pseudo: F.isGlyph(kind), degree: 0, rows: [], rowHeights: [], rules: [], pinTop: 0, pinBot: 0, pinsIn: { slots: [], w: 0 }, pinsOut: { slots: [], w: 0 },
        inputs: view.detail === 'all' ? (s.inputs || []) : [], outputs: view.detail === 'all' ? (s.outputs || []) : [], showState: view.detail !== 'names' };
      if (n.zone) n.zone.nodes.push(n);
      if (lane) lane.nodes.push(n);
      nodes.push(n); byId[s.id] = n;
    });
    var rels = (model.flows || []).map(function (f, i) { return prepareRel(f, 'r' + i, byId); });
    rels.forEach(function (r) { [r.from, r.to].forEach(function (e) { if (F.isBar(e.kind)) e.degree += 1; }); });
    return { elkOptions: F.ELK_OPTIONS, labelsInside: true, nodes: nodes, rels: rels, zones: zones, zoneById: zoneById, byId: byId, lanes: lanes, hasLanes: lanes.length > 0 };
  }

  function prepareRel(f, id, byId) {
    var text = F.flowText(f);
    var r = { id: id, src: f, kind: f.interrupting ? 'interrupting' : (f.kind || 'control'), from: byId[f.from], to: byId[f.to], self: false,
      dashed: false, labels: { from: null, to: null, center: text ? U.plainLabel(text) : null }, fromPin: f.fromPin, toPin: f.toPin };
    F.flowEnds(r);
    return r;
  }

  /* ---------- measuring ---------- */

  var PIN = function () { return Math.round(G.unit * 1.1); };

  function pinSlots(names) {
    var ps = PIN(), out = [], x = 0;
    names.forEach(function (nm) {
      var w = Math.ceil(Math.max(ps + G.unit, A.textWidth(nm, 't-data') + G.unit));
      out.push({ name: nm, w: w, x: x });
      x += w;
    });
    return { slots: out, w: x };
  }

  function measureText(n) {
    var u = G.unit, lh = lineHeight(), cls = 't-label', pad = Math.round(u * 1.25), ps = PIN();
    n.lines = F.wrap(n.title, cls, u * NAME_WIDTH, NAME_LINES);
    n.stateLine = n.kind === 'object' && n.src.state && n.showState ? '[' + n.src.state + ']' : '';
    var textW = 0;
    n.lines.forEach(function (l) { textW = Math.max(textW, A.textWidth(l, cls)); });
    if (n.stateLine) textW = Math.max(textW, A.textWidth(n.stateLine, 't-data'));
    textW = Math.max(textW, F.chipsWidth(n.chips));
    n.tip = n.kind === 'send' || n.kind === 'accept' ? Math.round(u * 1.25) : 0;
    n.pinsIn = pinSlots(n.inputs); n.pinsOut = pinSlots(n.outputs);
    n.chipsH = n.chips.length ? CM.height + Math.round(G.pad) : 0;
    n.pinTop = n.inputs.length ? Math.round(ps / 2 + lh) : 0;
    n.pinBot = n.outputs.length ? Math.round(ps / 2 + lh) : 0;
    var content = n.chipsH + n.lines.length * lh + (n.stateLine ? lh : 0);
    n.contentH = content;
    n.w = Math.ceil(Math.max(u * 8, textW + 2 * pad + n.tip + (n.kind === 'call' ? u * 3 : 0), Math.max(n.pinsIn.w, n.pinsOut.w) + 2 * u));
    n.h = Math.ceil(Math.max(u * 4, n.pinTop + n.pinBot + content + 2 * Math.round(u * 0.9)));
  }

  function measureTime(n) {
    var u = G.unit, lh = lineHeight();
    n.lines = F.wrap(n.title, 't-label', u * NAME_WIDTH, NAME_LINES);
    var textW = 0;
    n.lines.forEach(function (l) { textW = Math.max(textW, A.textWidth(l, 't-label')); });
    n.glyphW = Math.round(u * 1.8); n.glyphH = Math.round(u * 2.4);
    n.w = Math.ceil(Math.max(n.glyphW + u, textW + u));
    n.h = n.glyphH + Math.round(u * 0.5) + n.lines.length * lh;
    n.pinsIn = n.pinsOut = { slots: [], w: 0 }; n.pinTop = n.pinBot = 0;
  }

  function measure(p) {
    p.nodes.forEach(function (n) {
      if (n.pseudo) F.size(n);
      else if (n.kind === 'time') measureTime(n);
      else measureText(n);
    });
    p.zones.forEach(function (z) {
      z.headRoom = z.label ? G.labelH + Math.round(G.pad * 2) + Math.round(G.unit * 0.5) : Math.round(G.unit * 1.5);
      z.pad = Math.round(G.unit * 1.5);
      z.minW = Math.ceil(A.textWidth(z.label, 't-data') + 2 * G.unit);
      z.avoid = z.label ? [{ x: G.unit, y: Math.round(G.unit * 0.5), w: Math.ceil(A.textWidth(z.label, 't-data')) + G.unit, h: G.labelH }] : [];
    });
  }

  /* ---------- the lanes ---------- */

  function overlapsY(a, b, gap) { return !(a.y >= b.y + b.h + gap || a.y + a.h + gap <= b.y); }

  function nodeBox(n) {
    var ps = PIN() / 2;
    return { x: n.x, w: n.w + n.padR, y: n.y - (n.pinTop ? ps : 0), h: n.h + (n.pinTop ? ps : 0) + (n.pinBot ? ps : 0) };
  }

  /* After the layout, which gave every node its row: each lane takes its nodes in one column, or in as
     many columns as it has nodes that share rows; the nodes are centred in their column, the interruptible
     regions are fitted to their nodes and every connector is routed again. */
  function placeLanes(p, size) {
    var u = G.unit, margin = G.margin, padX = Math.round(u * 2.5), gapX = Math.round(u * 3), gapY = Math.round(u * 2);
    var headH = HM.band, top = Math.round(margin / 2), minLane = Math.round(u * 14), x = margin;
    p.lanes.forEach(function (lane) {
      var ns = lane.nodes.slice().sort(function (a, b) { return a.y - b.y || a.x - b.x; }), cols = [];
      ns.forEach(function (n) {
        var box = nodeBox(n), put = null;
        cols.some(function (c) {
          if (c.nodes.every(function (m) { return !overlapsY(box, nodeBox(m), gapY); })) { put = c; return true; }
          return false;
        });
        if (!put) { put = { nodes: [], mean: 0 }; cols.push(put); }
        put.nodes.push(n);
      });
      cols.forEach(function (c) {
        c.mean = c.nodes.reduce(function (s, n) { return s + n.x + n.w / 2; }, 0) / c.nodes.length;
        c.w = Math.max.apply(null, c.nodes.map(function (n) { return n.w + n.padR; }));
      });
      cols.sort(function (a, b) { return a.mean - b.mean; });
      var inner = cols.reduce(function (s, c) { return s + c.w; }, 0) + (cols.length - 1) * gapX;
      lane.w = Math.ceil(Math.max(minLane, inner + 2 * padX, A.textWidth(lane.name, 't-label') + 2 * u));
      lane.x = x; x += lane.w;
      var cx = lane.x + (lane.w - inner) / 2;
      cols.forEach(function (c) {
        c.nodes.forEach(function (n) { n.x = cx + (c.w - n.w - n.padR) / 2; });
        cx += c.w + gapX;
      });
    });
    p.zones.forEach(function (z) { /* an interruptible region lies in one lane: its nodes' box, with room */
      var xs = z.nodes.map(function (n) { return n.x; }), xe = z.nodes.map(function (n) { return n.x + n.w + n.padR; });
      if (!xs.length) return;
      z.x = Math.min.apply(null, xs) - z.pad; z.w = Math.max.apply(null, xe) - Math.min.apply(null, xs) + 2 * z.pad;
    });
    var dy = headH - top + Math.round(margin / 2), bottom = 0;   /* the first row clears the lane header as the rows clear each other */
    U.shiftAll(p, 0, dy);
    p.nodes.forEach(function (n) { bottom = Math.max(bottom, n.y + n.h + n.pinBot); });
    p.zones.forEach(function (z) { bottom = Math.max(bottom, z.y + z.h); });
    var laneH = Math.ceil(bottom + margin - top);
    p.lanes.forEach(function (lane) { lane.y = top; lane.h = laneH; });
    F.routeFlows(p);
    var right = x + margin - Math.round(margin / 2);
    return { width: Math.max(size.width, right), height: Math.max(size.height + dy, top + laneH + Math.round(margin / 2)) };
  }

  function around(p, run) {
    if (!p.hasLanes) return run(p);
    return run(p).then(function (size) { return placeLanes(p, size); });
  }

  /* ---------- pins ---------- */

  /* where a pin of node n sits: the centre of its square on the top (input) or bottom (output) border */
  function pinAt(n, name, output) {
    var set = output ? n.pinsOut : n.pinsIn, ps = PIN();
    for (var i = 0; i < set.slots.length; i++) {
      if (set.slots[i].name === name) {
        return { x: n.x + (n.w - set.w) / 2 + set.slots[i].x + set.slots[i].w / 2, y: output ? n.y + n.h : n.y, ps: ps };
      }
    }
    return null;
  }

  /* An end named at a pin lies on the pin's square, from above for an input pin, from below for an output
     pin; a connector that reaches its node from another side keeps its end. */
  function fitPins(p) {
    p.rels.forEach(function (r) {
      if (!r.points || r.points.length < 2) return;
      [[r.from, r.fromPin, true], [r.to, r.toPin, false]].forEach(function (q) {
        var n = q[0], pin = q[1] && pinAt(n, q[1], q[2]);
        if (!pin) return;
        var pts = r.points, idx = q[2] ? 0 : pts.length - 1, side = U.sideAt(n, pts[idx]);
        if (side !== (q[2] ? 'B' : 'T')) return;
        U.moveAlong(pts, idx, false, pin.x);
        idx = q[2] ? 0 : pts.length - 1;
        pts[idx].y = pin.y + (q[2] ? pin.ps / 2 : -pin.ps / 2);
      });
    });
  }

  function fit(p) { fitPins(p); F.diamondCorners(p); F.fitEnds(p); F.straighten(p); F.separateRuns(p); }

  /* ---------- drawing ---------- */

  function polygon(pts, cls, extra) {
    var a = { 'class': cls, points: pts.map(function (q) { return q.join(','); }).join(' '), 'stroke-linejoin': 'round' };
    Object.keys(extra || {}).forEach(function (k) { a[k] = extra[k]; });
    return A.el('polygon', a);
  }

  function shape(n, cls) {
    var x = n.x, y = n.y, w = n.w, h = n.h, t = n.tip, r = A.px('--radius');
    if (n.kind === 'send') return polygon([[x, y], [x + w - t, y], [x + w, y + h / 2], [x + w - t, y + h], [x, y + h]], cls);
    if (n.kind === 'accept') return polygon([[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x + t, y + h / 2]], cls);
    return A.el('rect', { 'class': cls, x: x, y: y, width: w, height: h, rx: n.kind === 'object' ? 0 : r, ry: n.kind === 'object' ? 0 : r });
  }

  function rake(g, x, y) { /* x, y: the lower right corner of the icon */
    var u = G.unit, w = u * 1.1, h = u * 1.2, cx = x - w / 2, bar = y - h * 0.45;
    g.appendChild(A.el('path', { 'class': 'notation', d: 'M' + cx + ' ' + (y - h) + 'V' + bar + 'M' + (cx - w / 2) + ' ' + bar + 'H' + (cx + w / 2) +
      'M' + (cx - w / 2) + ' ' + bar + 'V' + y + 'M' + cx + ' ' + bar + 'V' + y + 'M' + (cx + w / 2) + ' ' + bar + 'V' + y }));
  }

  function drawPins(g, n) {
    var ps = PIN(), lh = lineHeight();
    [[n.pinsIn, false], [n.pinsOut, true]].forEach(function (q) {
      var set = q[0], output = q[1];
      set.slots.forEach(function (s) {
        var c = pinAt(n, s.name, output);
        g.appendChild(A.el('rect', { 'class': 'node', x: c.x - ps / 2, y: c.y - ps / 2, width: ps, height: ps }));
        g.appendChild(A.el('rect', { 'class': 'node-outline', x: c.x - ps / 2, y: c.y - ps / 2, width: ps, height: ps }));
        g.appendChild(A.text(c.x, output ? c.y - ps / 2 - lh / 2 + 1 : c.y + ps / 2 + lh / 2, s.name, 't-data', { 'text-anchor': 'middle', 'dominant-baseline': 'central' }));
      });
    });
  }

  function drawText(layer, n) {
    var lh = lineHeight(), g = A.el('g', { 'class': 'node-group act ' + A.groupClass(n.group) });
    g.appendChild(A.el('rect', { 'class': 'row-bg', x: n.x, y: n.y - n.pinTop / 2, width: n.w, height: n.h + n.pinTop / 2 + n.pinBot / 2 }));
    g.appendChild(shape(n, 'node'));
    var cx = n.x + (n.kind === 'accept' ? n.tip : 0) + (n.w - n.tip) / 2 - (n.kind === 'call' ? G.unit : 0);
    var y = n.y + n.pinTop + (n.h - n.pinTop - n.pinBot - n.contentH) / 2;
    if (n.chips.length) { F.drawChips(g, n.chips, cx, y + CM.height / 2); y += n.chipsH; }
    n.lines.forEach(function (l) { g.appendChild(A.text(cx, y + lh / 2 + 0.5, l, 't-label', { 'text-anchor': 'middle' })); y += lh; });
    if (n.stateLine) g.appendChild(A.text(cx, y + lh / 2 + 0.5, n.stateLine, 't-data', { 'text-anchor': 'middle' }));
    if (n.kind === 'call') rake(g, n.x + n.w - G.unit * 0.9, n.y + n.h - G.unit * 0.6);
    g.appendChild(shape(n, 'node-outline'));
    drawPins(g, n);
    layer.appendChild(g);
    n.el = g;
  }

  function drawTime(layer, n) {
    var lh = lineHeight(), cx = n.x + n.w / 2, gw = n.glyphW, gh = n.glyphH, x = cx - gw / 2, y = n.y;
    var g = A.el('g', { 'class': 'node-group act ' + A.groupClass(n.group) });
    g.appendChild(A.el('rect', { 'class': 'row-bg', x: n.x, y: n.y, width: n.w, height: n.h }));
    var pts = [[x, y], [x + gw, y], [x, y + gh], [x + gw, y + gh]];
    g.appendChild(polygon(pts, 'node'));
    g.appendChild(polygon(pts, 'node-outline'));
    var ty = y + gh + Math.round(G.unit * 0.5);
    n.lines.forEach(function (l) { g.appendChild(A.text(cx, ty + lh / 2 + 0.5, l, 't-label', { 'text-anchor': 'middle' })); ty += lh; });
    layer.appendChild(g);
    n.el = g;
  }

  function drawElements(layer, p) {
    p.nodes.forEach(function (n) {
      if (n.pseudo) F.drawGlyph(layer, n); else if (n.kind === 'time') drawTime(layer, n); else drawText(layer, n);
    });
  }

  function drawLanes(layer, p) {
    p.lanes.forEach(function (l) {
      var g = A.el('g', { 'class': 'lane ' + A.groupClass(l.group) });
      g.appendChild(A.el('rect', { 'class': 'zone', x: l.x, y: l.y, width: l.w, height: l.h }));
      g.appendChild(A.el('rect', { 'class': 'lane-head', x: l.x, y: l.y, width: l.w, height: HM.band }));
      g.appendChild(A.el('line', { 'class': 'node-rule', x1: l.x, x2: l.x + l.w, y1: l.y + HM.band, y2: l.y + HM.band }));
      g.appendChild(A.text(l.x + l.w / 2, l.y + HM.band / 2 + 0.5, l.name, 't-label', { 'text-anchor': 'middle' }));
      layer.appendChild(g);
    });
  }

  /* an interruptible region: the boundary role, its name in the data face at the top left; a node of the
     highlight, answering at its name and outline */
  function drawRegions(layer, p) {
    p.zones.forEach(function (z) {
      var r = A.px('--radius'), g = A.el('g', { 'class': 'node-group region g-neutral' });
      var rect = A.el('rect', { 'class': 'boundary', x: z.x, y: z.y, width: z.w, height: z.h, rx: r, ry: r, 'pointer-events': 'none' });
      g.appendChild(rect);
      if (z.label) {
        g.appendChild(A.el('rect', { 'class': 'row-bg', x: z.x, y: z.y, width: Math.ceil(A.textWidth(z.label, 't-data')) + 2 * G.unit, height: z.headRoom }));
        g.appendChild(A.text(z.x + G.unit, z.y + G.unit * 0.5 + G.labelH / 2, z.label, 't-data', { 'text-anchor': 'start', 'dominant-baseline': 'central' }));
      }
      g.appendChild(A.el('rect', { 'class': 'node-outline', x: z.x, y: z.y, width: z.w, height: z.h, rx: r, ry: r, 'stroke-dasharray': '5 4', 'pointer-events': 'stroke' }));
      layer.appendChild(g);
      z.el = g;
    });
  }

  function drawEdges(layer, p) {
    p.rels.forEach(function (r) {
      r.linked = U.drawConnector(layer, r);
      if (r.kind === 'interrupting') F.bolt(r.linked[0], r.route);
    });
  }

  /* ---------- the cards under the drawing ---------- */

  var sampleSvg = U.sampleSvg, chipSample = U.chipSample, swatch = U.swatch;

  function neutral(svg) { svg.setAttribute('class', 'g-neutral'); return svg; }

  function nodeSample(kind) {
    var w = Math.round(G.unit * 4.5), h = G.sampleH, s = A.px('--stroke'), t = Math.round(G.unit * 0.9), r = A.smallRadius(), g = A.el('g');
    var n = { kind: kind, x: s, y: s, w: w - 2 * s, h: h - 2 * s, tip: t };
    if (kind === 'time') {
      var gw = Math.round(G.unit * 1.4), gh = h - 2 * s, x = (w - gw) / 2;
      var pts = [[x, s], [x + gw, s], [x, s + gh], [x + gw, s + gh]];
      g.appendChild(polygon(pts, 'node')); g.appendChild(polygon(pts, 'node-outline'));
    } else if (kind === 'object') {
      g.appendChild(A.el('rect', { 'class': 'node', x: s, y: s, width: n.w, height: n.h })); g.appendChild(A.el('rect', { 'class': 'node-outline', x: s, y: s, width: n.w, height: n.h }));
    } else if (kind === 'send' || kind === 'accept') {
      g.appendChild(shape(n, 'node')); g.appendChild(shape(n, 'node-outline'));
    } else {
      g.appendChild(A.el('rect', { 'class': 'node', x: s, y: s, width: n.w, height: n.h, rx: r, ry: r }));
      if (kind === 'call') rake(g, w - s - 4, h - s - 3);
      g.appendChild(A.el('rect', { 'class': 'node-outline', x: s, y: s, width: n.w, height: n.h, rx: r, ry: r }));
    }
    return neutral(sampleSvg(w, h, [g]));
  }

  function pinSample() {
    var ps = PIN(), s = A.px('--stroke'), w = ps + 2 * s;
    return neutral(sampleSvg(w, w, [A.el('rect', { 'class': 'node', x: s, y: s, width: ps, height: ps }), A.el('rect', { 'class': 'node-outline', x: s, y: s, width: ps, height: ps })]));
  }

  function boundarySample() {
    var w = Math.round(G.unit * 4), h = Math.round(G.unit * 2.5), s = A.px('--stroke');
    return sampleSvg(w, h, [A.el('rect', { 'class': 'boundary', x: s, y: s, width: w - 2 * s, height: h - 2 * s, rx: A.smallRadius() })]);
  }

  function boltSample() {
    var w = G.sampleW, h = G.sampleH, g = A.el('g');
    g.appendChild(A.el('line', { 'class': 'edge', x1: 0, y1: h / 2, x2: w - G.unit, y2: h / 2 }));
    F.bolt(g, [{ x: 0, y: h / 2 }, { x: w * 2, y: h / 2 }]);
    return sampleSvg(w, h, [g]);
  }

  function usage(p) {
    var u = { kinds: Object.create(null), glyphs: Object.create(null), order: [], stereo: [], seen: Object.create(null), pins: false, state: false, weight: false, guard: false, interrupting: false };
    p.nodes.forEach(function (n) {
      if (n.pseudo) { if (!u.glyphs[n.kind]) { u.glyphs[n.kind] = true; u.order.push(n.kind); } return; }
      u.kinds[n.kind] = true;
      if (n.inputs.length || n.outputs.length) u.pins = true;
      n.chips.forEach(function (c) { if (!u.seen[c.label]) { u.seen[c.label] = true; u.stereo.push(c.label); } });
      if (n.stateLine) u.state = true;
    });
    p.rels.forEach(function (r) { if (r.src.weight) u.weight = true; if (r.src.guard) u.guard = true; if (r.kind === 'interrupting') u.interrupting = true; });
    return u;
  }

  var NODE_LEGEND = {
    action: 'An action: a step that does something',
    call: 'A call of a behavior: the action runs another activity',
    send: 'Send signal: the activity sends a signal to something outside it',
    accept: 'Accept event: the activity waits for an event',
    time: 'Time event: the activity waits for a moment or a delay',
    object: 'An object node: data that the flow carries'
  };
  var NODE_ORDER = ['action', 'call', 'send', 'accept', 'time', 'object'];
  var GLYPH_ORDER = ['initial', 'final', 'flowFinal', 'decision', 'merge', 'fork', 'join'];

  function buildLegend(p, view) {
    var u = usage(p), nodes = [], rel = [], groups = [], marks = [];
    NODE_ORDER.forEach(function (k) { if (u.kinds[k]) nodes.push({ sample: nodeSample(k), text: NODE_LEGEND[k] }); });
    if (u.pins) nodes.push({ sample: pinSample(), text: 'A pin: a value an action takes in (top) or gives out (bottom)' });
    GLYPH_ORDER.forEach(function (k) { if (u.glyphs[k]) nodes.push({ sample: F.sample(k), text: F.LEGEND[k] }); });
    if (p.zones.length) nodes.push({ sample: boundarySample(), text: 'An interruptible region: a flow that leaves it by the bolt cancels what is inside' });
    p.lanes.forEach(function (l) { groups.push({ sample: swatch(l.group, false), text: l.name + ': a partition, its actions in this column' }); });
    rel.push({ sample: U.lineSample('arrow', false), text: 'Flow: control passes, or an object travels, to the next node' });
    if (u.interrupting) rel.push({ sample: boltSample(), text: 'Interrupting flow: leaves an interruptible region and stops it' });
    if (u.guard) marks.push({ sample: U.textSample(Math.ceil(A.textWidth('[guard]', 'edge-label')) + 2, '[guard]', 'edge-label'), text: 'A guard: the flow is taken when it holds' });
    if (u.weight) marks.push({ sample: U.textSample(Math.ceil(A.textWidth('{weight = 2}', 'edge-label')) + 2, '{weight = 2}', 'edge-label'), text: 'A weight: how many tokens the flow carries at once' });
    if (u.state) marks.push({ sample: U.textSample(Math.ceil(A.textWidth('[state]', 't-data')) + 2, '[state]', 't-data'), text: 'In brackets under an object: its state' });
    var chipW = 0;
    u.stereo.forEach(function (l) { chipW = Math.max(chipW, A.chipWidth(l)); });
    u.stereo.forEach(function (l) { marks.push({ sample: chipSample(l, chipW), text: 'Stereotype' }); });
    return [{ title: 'Nodes', items: nodes }, { title: 'Relationships', items: rel }, { title: 'Groups', items: groups }, { title: 'Marks', items: marks }];
  }

  function endTitle(r, side) {
    var n = side === 'from' ? r.from : r.to, pin = side === 'from' ? r.fromPin : r.toPin;
    return n.title + (pin ? '.' + pin : '');
  }

  function buildDetails(p) {
    var rows = p.rels.map(function (r) {
      var f = r.src;
      return { link: r.id, cells: [A.h('span', 'cell-data', endTitle(r, 'from')), A.h('span', 'pill', r.kind), A.h('span', 'cell-data', endTitle(r, 'to')),
        f.guard ? '[' + f.guard + ']' : '', f.weight ? String(f.weight) : ''] };
    });
    return { title: 'Flows', columns: ['From', 'Kind', 'To', 'Guard', 'Weight'], rows: rows };
  }

  function buildCounts(p) {
    var parts = [], steps = p.nodes.filter(function (n) { return !n.pseudo; }).length;
    if (p.lanes.length) parts.push(plural(p.lanes.length, 'partition'));
    parts.push(plural(steps, 'action and object node').replace('action and object nodes', 'actions and object nodes'));
    var ctrl = p.nodes.length - steps;
    if (ctrl) parts.push(plural(ctrl, 'control node'));
    if (p.zones.length) parts.push(plural(p.zones.length, 'interruptible region'));
    parts.push(plural(p.rels.length, 'flow'));
    return parts;
  }

  function registerOptions(model) {
    var hasPins = (model.nodes || []).some(function (n) { return (n.inputs || []).length || (n.outputs || []).length; });
    A.viewOptions([
      { id: 'detail', type: 'choice', label: 'Detail', value: 'all', options: [
        { value: 'all', label: 'All details', key: '1' },
        { value: 'no-pins', label: 'No pins', key: '2' },
        { value: 'names', label: 'Names only', key: '3' }] }
    ]);
    return hasPins;
  }

  /* ---------- the page ---------- */

  U.diagram({
    type: 'uml-activity-diagram',
    title: 'UML activity diagram',
    notices: {
      failed: 'the nodes are arranged in a grid.',
      unavailable: 'the nodes are arranged in a grid and the flows are simple paths.'
    },
    start: function (model, geometry) {
      G = geometry;
      registerOptions(model);
      return { detail: DETAILS.indexOf(A.view.detail) >= 0 ? A.view.detail : 'all' };
    },
    prepare: prepare,
    measure: measure,
    grid: function (p) { return p.hasLanes ? U.layoutGrid(p) : F.layoutLayers(p); },
    around: around,
    fit: fit,
    extent: function (p) { return p.lanes.map(function (l) { return { x: l.x, y: l.y, w: l.w, h: l.h }; }); },
    layers: [{ cls: 'lanes', draw: function (layer, p) { drawLanes(layer, p); } }, { cls: 'regions', draw: drawRegions },
      { cls: 'edges', draw: drawEdges }, { cls: 'elements', draw: drawElements }],
    node: function (n) {
      var word = n.isZone ? 'Interruptible region ' : n.pseudo ? '' : (WORDS[n.kind] || 'Node') + ' ';
      var name = n.isZone ? (n.label || n.name) : n.title;
      return { id: n.name, ref: n.name, label: (n.pseudo ? n.title : word + name), aria: (n.pseudo ? n.title : word + name) + ': pin its highlight' };
    },
    link: function (r) { return { label: endTitle(r, 'from') + ' flows to ' + endTitle(r, 'to') + (r.src.guard ? ' when ' + r.src.guard : '') }; },
    counts: buildCounts,
    legend: buildLegend,
    table: buildDetails
  });
})();
