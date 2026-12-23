/* UML structure notation, shared by the structure types (component, deployment and composite structure
   diagram): the component and artifact icons in a header band, the three-dimensional node, the
   collaboration ellipse, the terminals on the border of a node or of a container (a port, a ball for a
   provided interface, a socket for a required one), the assembly connector with its ball in its socket,
   and the delegation connector from a container's port to a part inside it. Loaded after
   uml-notation.js and before uml-diagram.js (assets/<type>.json lists them under "shared"); registers
   on Artifact.uml.structure and uses the geometry uml-layout.js derives (Artifact.uml.G).
   No style value lives here: roles come from page.css classes and the shared primitives, every size
   derives from the theme's geometry tokens (the --arrowhead unit).

   Terminals are placed after the layout, whichever layout it was (elkjs or the grid): the layout sees a
   node, not its ports, and each port goes to the side of its node where its connector arrives, the
   terminals of a side spread so that none touches another. A type gives a node or a container `terms`
   [{key, port, label, iface: {name, kind: 'ball' | 'socket'} or null, ends: []}] and a connector the
   `fromTerm` and `toTerm` it ends at; a delegation connector, whose route no layout knows, goes in
   `p.held` and is routed here, after the terminals, into p.rels. */
(function () {
  'use strict';
  var A = window.Artifact;
  var U = (A.uml = A.uml || {});
  var S = (U.structure = {});

  var HM = A.headerMetrics;
  var CM = A.chipMetrics;
  var ZM = A.zoneMetrics;

  /* ---------- sizes, in --arrowhead units ---------- */

  S.metrics = function () {
    var G = U.G, u = G.unit;
    return { port: Math.round(u * 1.5), stub: Math.round(u * 2), r: Math.round(u * 0.6), R: Math.round(u),
      iconW: Math.round(u * 2.4), iconH: Math.round(u * 1.7), depth: Math.round(u * 1.2) };
  };

  /* ---------- the icons of a header band ---------- */

  /* the component icon at x, y (top left): a box with two small tabs on its left side */
  S.iconComponent = function (g, x, y) {
    var m = S.metrics(), w = m.iconW, h = m.iconH, tab = Math.round(h * 0.28), tw = Math.round(w * 0.36), bx = x + Math.round(tw / 2);
    g.appendChild(A.el('rect', { 'class': 'notation-ring', x: bx, y: y, width: w - Math.round(tw / 2), height: h }));
    [0.2, 0.62].forEach(function (f) {
      g.appendChild(A.el('rect', { 'class': 'notation-ring', x: x, y: y + Math.round(h * f), width: tw, height: tab }));
    });
  };

  /* the artifact icon: a page with a folded corner */
  S.iconArtifact = function (g, x, y) {
    var m = S.metrics(), h = m.iconH, w = Math.round(h * 0.78), f = Math.round(h * 0.34), cx = x + Math.round((m.iconW - w) / 2);
    g.appendChild(A.el('path', { 'class': 'notation-ring', d: 'M' + cx + ' ' + y + 'H' + (cx + w - f) + 'L' + (cx + w) + ' ' + (y + f) + 'V' + (y + h) + 'H' + cx + 'Z' }));
    g.appendChild(A.el('path', { 'class': 'notation', d: 'M' + (cx + w - f) + ' ' + y + 'V' + (y + f) + 'H' + (cx + w) }));
  };

  /* A header-band node (n.title, n.chips, n.rows, n.rowHeights) with an icon at the right of its band:
     sized with room for the icon, the chips drawn left of it. */
  S.sizeIconNode = function (n) {
    U.sizeNode(n);
    var space = S.metrics().iconW + HM.chipInset;
    n.w = Math.max(n.w, Math.ceil(A.headerNodeMinWidth(n.title, n.chips) + space));
  };

  S.drawIconNode = function (layer, n, icon) {
    var m = S.metrics(), g = U.drawNode(layer, n);
    Array.prototype.forEach.call(g.querySelectorAll('.chip-group'), function (c) {
      c.setAttribute('transform', 'translate(' + (-(m.iconW + HM.chipInset)) + ' 0)');
    });
    icon(g, n.x + n.w - HM.chipInset - m.iconW, n.y + HM.band / 2 - m.iconH / 2);
    return g;
  };

  /* ---------- a container: a zone-ground body with an outline, an icon and chips at its top right ---------- */

  /* The room a container keeps above its children for its label, and the boxes connectors keep off: the
     label, and the icon and chips at the right. `z.depth3d` (a three-dimensional container) lowers the
     label by the depth of the top face. */
  S.measureContainer = function (z, label, chips, hasIcon) {
    var G = U.G, m = S.metrics(), top = z.box3d ? m.depth : 0;
    var lw = Math.ceil(A.textWidth(label.toUpperCase(), 'zone-label'));
    var cw = 0;
    chips.forEach(function (c, i) { cw += A.chipWidth(c.label) + (i ? CM.gap : 0); });
    var right = cw + (hasIcon ? m.iconW + CM.gap * 2 : 0) + (cw ? CM.gap : 0);
    z.headRoom = ZM.padTop + top + Math.round(G.unit * 2); /* room for the label of a port at the top of a part */
    z.minW = Math.ceil(ZM.labelX + lw + right + ZM.labelX + (z.box3d ? m.depth : 0));
    z.avoid = [{ x: ZM.labelX, y: top + ZM.labelY - G.labelH / 2, w: lw, h: G.labelH }];
    z.rightW = right;
  };

  /* the chips of a container, right-aligned in its label row, then its icon */
  function containerTop(g, z, label, chips, icon) {
    var m = S.metrics(), top = z.box3d ? m.depth : 0, right = z.x + z.w - (z.box3d ? m.depth : 0) - HM.chipInset;
    var cy = z.y + top + ZM.labelY;
    if (icon) { right -= m.iconW; icon(g, right, cy - m.iconH / 2); right -= CM.gap * 2; }
    var cw = 0;
    chips.forEach(function (c, i) { cw += A.chipWidth(c.label) + (i ? CM.gap : 0); });
    var x = right - cw;
    chips.forEach(function (c) { g.appendChild(A.chip(x, cy, c.label, c.role)); x += A.chipWidth(c.label) + CM.gap; });
    g.appendChild(A.text(z.x + ZM.labelX, cy, label, 'zone-label'));
  }

  /* A container: the zone's ground and border (the group's color), the node outline over it, its label,
     chips and icon. The group's <g> is appended to `layer` and kept as z.el. */
  S.drawContainer = function (layer, z, label, chips, icon) {
    var r = Math.min(A.px('--zone-radius'), z.w / 4, z.h / 4);
    var g = A.el('g', { 'class': 'fnode node-group ' + A.groupClass(z.group) });
    g.appendChild(A.el('rect', { 'class': 'zone', x: z.x, y: z.y, width: z.w, height: z.h, rx: r, ry: r }));
    g.appendChild(A.el('rect', { 'class': 'node-outline', x: z.x, y: z.y, width: z.w, height: z.h, rx: r, ry: r }));
    containerTop(g, z, label, chips, icon);
    layer.appendChild(g);
    z.el = g;
    return g;
  };

  /* ---------- the three-dimensional node ---------- */

  /* the faces of a box whose silhouette is x, y, w, h: front, top and right, `d` deep */
  function boxFaces(x, y, w, h, d) {
    function P(a) { return a.map(function (q, i) { return (i ? 'L' : 'M') + q[0] + ' ' + q[1]; }).join('') + 'Z'; }
    return {
      front: { x: x, y: y + d, w: w - d, h: h - d },
      top: P([[x, y + d], [x + d, y], [x + w, y], [x + w - d, y + d]]),
      right: P([[x + w - d, y + d], [x + w, y], [x + w, y + h - d], [x + w - d, y + h]])
    };
  }

  /* the size of a leaf box: its name and chips in a band-high front face */
  S.sizeBox3d = function (n) {
    var m = S.metrics(), G = U.G;
    n.box3d = true;
    n.chipsW = 0;
    n.chips.forEach(function (c, i) { n.chipsW += A.chipWidth(c.label) + (i ? CM.gap : 0); });
    var front = Math.max(G.minWidth, A.headerNodeMinWidth(n.title, n.chips));
    n.w = Math.ceil(front + m.depth);
    n.h = HM.band + m.depth;
    n.padTop = 0; n.padR = 0; n.generic = 0;
  };

  /* A box with its faces: the front in the node role (the zone's ground for a container), the top and
     the right face in the band role, the outline over all three; a box outside every group is dashed
     (n.ungrouped). A leaf carries its name and chips in the front face; a container (n.container) its
     label, chips and icon as a container does. The group's <g> is appended to `layer` and kept as n.el. */
  S.drawBox3d = function (layer, n, label, chips, icon) {
    var m = S.metrics(), d = m.depth, f = boxFaces(n.x, n.y, n.w, n.h, d), dash = n.ungrouped ? ' ungrouped' : '';
    var g = A.el('g', { 'class': 'fnode node-group ' + A.groupClass(n.group) });
    g.appendChild(A.el('rect', { 'class': (n.container ? 'zone' : 'node') + dash, x: f.front.x, y: f.front.y, width: f.front.w, height: f.front.h }));
    g.appendChild(A.el('path', { 'class': 'band', d: f.top }));
    g.appendChild(A.el('path', { 'class': 'band', d: f.right }));
    g.appendChild(A.el('rect', { 'class': 'node-outline' + dash, x: f.front.x, y: f.front.y, width: f.front.w, height: f.front.h }));
    g.appendChild(A.el('path', { 'class': 'node-outline' + dash, d: f.top }));
    g.appendChild(A.el('path', { 'class': 'node-outline' + dash, d: f.right }));
    if (n.container) {
      containerTop(g, n, label, chips, icon);
    } else {
      var cy = f.front.y + f.front.h / 2, x = f.front.x + f.front.w - HM.chipInset - n.chipsW;
      g.appendChild(A.text(f.front.x + HM.titleInset, cy + 0.5, label, 't-band band-text', { 'text-anchor': 'start' }));
      chips.forEach(function (c) { g.appendChild(A.chip(x, cy, c.label, c.role)); x += A.chipWidth(c.label) + CM.gap; });
    }
    layer.appendChild(g);
    n.el = g;
    return g;
  };

  /* a small box in a group's role, for a legend card */
  S.box3dSample = function (group, dashed) {
    var G = U.G, w = Math.round(G.unit * 4.5), h = Math.round(G.unit * 3), s = A.px('--stroke'), d = Math.round(G.unit * 0.8);
    var f = boxFaces(s, s, w - 2 * s, h - 2 * s, d), dash = dashed ? ' ungrouped' : '';
    return U.sampleSvg(w, h, [A.el('g', { 'class': A.groupClass(group) }, [
      A.el('rect', { 'class': 'node' + dash, x: f.front.x, y: f.front.y, width: f.front.w, height: f.front.h }),
      A.el('path', { 'class': 'band', d: f.top }), A.el('path', { 'class': 'band', d: f.right }),
      A.el('rect', { 'class': 'node-outline' + dash, x: f.front.x, y: f.front.y, width: f.front.w, height: f.front.h }),
      A.el('path', { 'class': 'node-outline' + dash, d: f.top }), A.el('path', { 'class': 'node-outline' + dash, d: f.right })])]);
  };

  /* ---------- the collaboration ellipse ---------- */

  /* An ellipse that holds `n.lines` (the name, wrapped by the type) and `n.chips`: its axes are the
     square root of two times the half sizes of the content, plus half a unit, as a use case's. */
  S.sizeEllipse = function (n, cls) {
    var G = U.G, u = G.unit, lh = Math.round(u * 1.75), W = 0;
    n.lines.forEach(function (l) { W = Math.max(W, A.textWidth(l, cls)); });
    var cw = 0;
    n.chips.forEach(function (c, i) { cw += A.chipWidth(c.label) + (i ? CM.gap : 0); });
    W = Math.max(W, cw);
    n.chipsH = n.chips.length ? CM.height + Math.round(G.pad) : 0;
    var H = n.chipsH + n.lines.length * lh;
    n.lineH = lh;
    n.w = Math.ceil(Math.max(u * 10, Math.SQRT2 * W + u));
    n.h = Math.ceil(Math.max(u * 4, Math.SQRT2 * H + u));
    n.ellipse = true;
    n.padTop = 0; n.padR = 0; n.generic = 0;
  };

  /* the ellipse of a collaboration: dashed (a collaboration is a pattern, not a thing) in its group's role */
  S.drawEllipse = function (layer, n, cls) {
    var cx = n.x + n.w / 2, cy = n.y + n.h / 2, g = A.el('g', { 'class': 'node-group ' + A.groupClass(n.group) });
    g.appendChild(A.el('ellipse', { 'class': 'node ungrouped', cx: cx, cy: cy, rx: n.w / 2, ry: n.h / 2 }));
    g.appendChild(A.el('ellipse', { 'class': 'node-outline ungrouped', cx: cx, cy: cy, rx: n.w / 2, ry: n.h / 2 }));
    var H = n.chipsH + n.lines.length * n.lineH, y = cy - H / 2;
    if (n.chips.length) {
      var cw = 0;
      n.chips.forEach(function (c, i) { cw += A.chipWidth(c.label) + (i ? CM.gap : 0); });
      var x = cx - cw / 2;
      n.chips.forEach(function (c) { g.appendChild(A.chip(x, y + CM.height / 2, c.label, c.role)); x += A.chipWidth(c.label) + CM.gap; });
      y += n.chipsH;
    }
    n.lines.forEach(function (l, i) { g.appendChild(A.text(cx, y + n.lineH * (i + 0.5) + 0.5, l, cls, { 'text-anchor': 'middle' })); });
    layer.appendChild(g);
    n.el = g;
    return g;
  };

  S.ellipseSample = function (group) {
    var G = U.G, w = Math.round(G.unit * 4.5), h = Math.round(G.unit * 2.75), s = A.px('--stroke');
    return U.sampleSvg(w, h, [A.el('g', { 'class': A.groupClass(group) }, [
      A.el('ellipse', { 'class': 'node ungrouped', cx: w / 2, cy: h / 2, rx: w / 2 - s, ry: h / 2 - s }),
      A.el('ellipse', { 'class': 'node-outline ungrouped', cx: w / 2, cy: h / 2, rx: w / 2 - s, ry: h / 2 - s })])]);
  };

  /* Where a connector end meets an ellipse node: its end is moved along its run to the outline (the layout
     saw the bounding box). */
  S.fitEllipseEnds = function (p) {
    p.rels.forEach(function (r) {
      if (r.self || !r.points || r.points.length < 2) return;
      [[r.from, 0], [r.to, r.points.length - 1]].forEach(function (e) {
        var n = e[0], idx = e[1], pt = r.points[idx];
        if (!n.ellipse) return;
        var a = n.w / 2, b = n.h / 2, cx = n.x + a, cy = n.y + b, side = U.sideAt(n, pt);
        if (side === 'L' || side === 'R') {
          var ty = Math.max(cy - b * 0.7, Math.min(cy + b * 0.7, pt.y));
          if (Math.abs(ty - pt.y) > 0.5) U.moveAlong(r.points, idx, true, ty);
          var q = r.points[idx];
          q.x = cx + (side === 'R' ? 1 : -1) * a * Math.sqrt(Math.max(0, 1 - Math.pow((q.y - cy) / b, 2)));
        } else if (side === 'T' || side === 'B') {
          var tx = Math.max(cx - a * 0.7, Math.min(cx + a * 0.7, pt.x));
          if (Math.abs(tx - pt.x) > 0.5) U.moveAlong(r.points, idx, false, tx);
          var q2 = r.points[idx];
          q2.y = cy + (side === 'B' ? 1 : -1) * b * Math.sqrt(Math.max(0, 1 - Math.pow((q2.x - cx) / a, 2)));
        }
      });
    });
  };

  /* ---------- ball, socket, port ---------- */

  var NORMAL = { L: { x: -1, y: 0 }, R: { x: 1, y: 0 }, T: { x: 0, y: -1 }, B: { x: 0, y: 1 } };

  function line(g, a, b) { g.appendChild(A.el('line', { 'class': 'notation', x1: a.x, y1: a.y, x2: b.x, y2: b.y })); }
  function along(pt, n, d) { return { x: pt.x + n.x * d, y: pt.y + n.y * d }; }

  /* a half circle of radius R on `c`, bulging toward -n (toward the owner, whose side the opening faces away from) */
  function cup(g, c, n, R) {
    var phi = Math.atan2(-n.y, -n.x), a1 = phi - Math.PI / 2, a2 = phi + Math.PI / 2;
    var p1 = { x: c.x + R * Math.cos(a1), y: c.y + R * Math.sin(a1) }, p2 = { x: c.x + R * Math.cos(a2), y: c.y + R * Math.sin(a2) };
    g.appendChild(A.el('path', { 'class': 'notation', d: 'M' + p1.x + ' ' + p1.y + 'A' + R + ' ' + R + ' 0 0 1 ' + p2.x + ' ' + p2.y }));
  }

  /* A provided interface (a ball) or a required one (a socket) that leaves `from` along the unit vector n:
     a line, then the symbol. Returns the far end of what it drew. */
  S.drawStub = function (g, from, n, kind) {
    var m = S.metrics();
    if (kind === 'ball') {
      var c = along(from, n, m.stub + m.r);
      line(g, from, along(c, n, -m.r));
      g.appendChild(A.el('circle', { 'class': 'notation-ring', cx: c.x, cy: c.y, r: m.r }));
      return along(c, n, m.r);
    }
    var apex = along(from, n, m.stub), cc = along(apex, n, m.R);
    line(g, from, apex);
    cup(g, cc, n, m.R);
    return along(cc, n, m.R);
  };

  /* the symbols of the legend cards, drawn by the drawing's own functions */
  S.stubSample = function (kind) {
    var G = U.G, m = S.metrics(), w = G.sampleW, h = G.sampleH, g = A.el('g');
    S.drawStub(g, { x: 0, y: h / 2 }, { x: 1, y: 0 }, kind);
    return U.sampleSvg(w, h, [g]);
  };

  S.assemblySample = function () {
    var G = U.G, w = G.sampleW, h = G.sampleH, g = A.el('g');
    assemblySymbol(g, { x: w / 2, y: h / 2 }, { x: 1, y: 0 });
    line(g, { x: 0, y: h / 2 }, { x: w / 2 - S.metrics().R, y: h / 2 });
    line(g, { x: w / 2 + S.metrics().r, y: h / 2 }, { x: w, y: h / 2 });
    return U.sampleSvg(w, h, [g]);
  };

  S.portSample = function () {
    var G = U.G, m = S.metrics(), w = G.sampleW, h = G.sampleH, s = A.px('--stroke'), g = A.el('g', { 'class': 'g-neutral' });
    g.appendChild(A.el('rect', { 'class': 'node', x: w / 2, y: s, width: w / 2 - s, height: h - 2 * s, rx: A.smallRadius() }));
    g.appendChild(A.el('rect', { 'class': 'node', x: w / 2 - m.port / 2, y: h / 2 - m.port / 2, width: m.port, height: m.port }));
    return U.sampleSvg(w, h, [g]);
  };

  S.iconSample = function (icon) {
    var G = U.G, m = S.metrics(), g = A.el('g');
    icon(g, (G.sampleW - m.iconW) / 2, (G.sampleH - m.iconH) / 2);
    return U.sampleSvg(G.sampleW, G.sampleH, [g]);
  };

  /* the ball in its socket of an assembly, centred on c; d: the unit vector from the requirer (the socket)
     to the provider (the ball) */
  function assemblySymbol(g, c, d) {
    var m = S.metrics();
    g.appendChild(A.el('circle', { 'class': 'notation-ring', cx: c.x, cy: c.y, r: m.r }));
    cup(g, c, { x: d.x, y: d.y }, m.R);
  }

  /* ---------- the assembly connector and the others ---------- */

  /* A connector as U.drawConnector draws it, and an assembly connector (r.assembly = {label}) with its
     ball in its socket at the middle of its longest run: the line from the requirer ends at the socket and
     the line to the provider starts at the ball, the interface's name beside it. r.symbolBox keeps the
     room it takes. Returns the elements to highlight together. */
  S.drawConnector = function (layer, r) {
    if (!r.assembly) return U.drawConnector(layer, r);
    if (!r.sym) S.placeSymbols({ rels: [r], nodes: [], zones: [] });
    var m = S.metrics(), sym = r.sym, pts = r.route, c = sym.c, d = sym.d;
    var first = pts.slice(0, sym.at + 1).concat([along(c, d, -m.R)]), second = [along(c, d, m.r)].concat(pts.slice(sym.at + 1));
    var g = A.edgePath(first, { hops: r.hops }), g2 = A.edgePath(second, { hops: r.hops });
    while (g2.firstChild) g.appendChild(g2.firstChild);
    assemblySymbol(g, c, d);
    layer.insertBefore(g, layer.firstChild);
    var els = [g];
    if (sym.label) {
      var box = sym.label, t = A.text(box.x + box.w / 2, box.y + box.h / 2, r.assembly.label, 'edge-label', { 'text-anchor': 'middle' });
      layer.appendChild(t);
      els.push(t);
    }
    ['from', 'to'].forEach(function (k) {
      var l = r.labels[k];
      if (!l || !l.at) return;
      var el = U.labelEl(l);
      layer.appendChild(el);
      els.push(el);
    });
    return els;
  };

  /* Where each assembly's symbol and name go: the symbol at the middle of the longest run of the route, the
     name above it, below it, or beside it, whichever side keeps clear of every other connector, of the
     terminals and of the nodes. Sets r.sym = {at, c, d, label} and r.symbolBox. */
  S.placeSymbols = function (p) {
    var m = S.metrics(), G = U.G;
    var solids = p.nodes.map(function (c) { return { x: c.x, y: c.y, w: c.w, h: c.h }; }), tboxes = S.terminalBoxes({ nodes: p.nodes, zones: p.zones, rels: [] });
    (p.rels || []).forEach(function (r) {
      if (!r.assembly || !r.route) return;
      var pts = r.route, bi = 0, best = -1, i;
      for (i = 0; i + 1 < pts.length; i++) {
        var len = Math.abs(pts[i + 1].x - pts[i].x) + Math.abs(pts[i + 1].y - pts[i].y);
        if (len > best) { best = len; bi = i; }
      }
      var a = pts[bi], b = pts[bi + 1], d = U.unitVector(a, b), c = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      var lw = Math.ceil(A.textWidth(r.assembly.label, 'edge-label')) + G.labelPad, label = null, cands;
      if (Math.abs(d.x) > Math.abs(d.y)) {
        cands = [{ x: c.x - lw / 2, y: c.y + m.R + G.pad, w: lw, h: G.labelH }, { x: c.x - lw / 2, y: c.y - m.R - G.pad - G.labelH, w: lw, h: G.labelH }];
      } else {
        cands = [{ x: c.x + m.R + G.pad, y: c.y - G.labelH / 2, w: lw, h: G.labelH }, { x: c.x - m.R - G.pad - lw, y: c.y - G.labelH / 2, w: lw, h: G.labelH }];
      }
      function clash(box) {
        var inner = { x: box.x + 1, y: box.y + 1, w: box.w - 2, h: box.h - 2 };
        var hit = false;
        p.rels.forEach(function (o) {
          var q = o.route || o.points || [];
          for (var k = 0; k + 1 < q.length; k++) if (hits(q[k], q[k + 1], inner, 0)) hit = true;
        });
        solids.concat(tboxes).forEach(function (s) { if (hits({ x: s.x, y: s.y }, { x: s.x + s.w, y: s.y + s.h }, inner, 0)) hit = true; });
        return hit;
      }
      for (i = 0; i < cands.length && !label; i++) if (!clash(cands[i])) label = cands[i];
      label = label || cands[0];
      r.sym = { at: bi, c: c, d: d, label: label };
      r.symbolBox = { x: Math.min(label.x, c.x - m.R), y: Math.min(label.y, c.y - m.R), w: Math.max(label.x + label.w, c.x + m.R) - Math.min(label.x, c.x - m.R),
        h: Math.max(label.y + label.h, c.y + m.R) - Math.min(label.y, c.y - m.R) };
    });
  };

  /* ---------- keeping labels clear ---------- */

  function clash(a, b) {
    return Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 0.5 && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 0.5;
  }

  /* The labels the layout put on a node, on a terminal or on another label are moved to the nearest place along
     their own connector where they touch none: beside a run, then a row or a column further out. Call it
     after U.placeLabels and S.placeSymbols. */
  S.clearLabels = function (p) {
    var G = U.G, pad = G.pad, off = G.labelH / 2 + pad, fixed = [], labs = [], lines = [], borders = [];
    p.nodes.forEach(function (c) { fixed.push({ x: c.x, y: c.y, w: c.w + (c.padR || 0), h: c.h }); });
    p.zones.forEach(function (z) {
      var top = z.box3d ? S.metrics().depth : 0;
      fixed.push({ x: z.x, y: z.y, w: ZM.labelX + Math.ceil(A.textWidth((z.label || '').toUpperCase(), 'zone-label')) + G.unit * 2, h: top + ZM.labelY + G.labelH });
      if (z.box3d) { /* the top and the right face of a box */
        fixed.push({ x: z.x + z.w - top, y: z.y, w: top, h: z.h });
        fixed.push({ x: z.x, y: z.y, w: z.w, h: top });
      }
    });
    S.terminalBoxes(p).forEach(function (b) { fixed.push(b); });
    p.zones.forEach(function (z) { borderBoxes(z).forEach(function (b) { borders.push(b); }); });
    p.rels.forEach(function (r) {
      var q = r.route || r.points || [];
      for (var k = 0; k + 1 < q.length; k++) lines.push([q[k], q[k + 1]]);
    });
    p.rels.forEach(function (r) {
      ['from', 'to', 'center'].forEach(function (k) {
        if (r.labels[k] && r.labels[k].at && !(k === 'center' && r.assembly)) labs.push({ r: r, k: k, lab: r.labels[k] });
      });
    });
    function hit(box, self) {
      var h = false;
      fixed.forEach(function (f) { if (clash(box, f)) h = true; });
      borders.forEach(function (f) { if (clash(box, f)) h = true; });
      lines.forEach(function (g) { if (lineHits(box, g[0], g[1])) h = true; });
      labs.forEach(function (o) { if (o.lab !== self && clash(box, { x: o.lab.at.x - 1, y: o.lab.at.y - 1, w: o.lab.at.w + 2, h: o.lab.at.h + 2 })) h = true; });
      return h || box.x < 0 || box.y < 0;
    }
    labs.forEach(function (e) {
      var lab = e.lab, pts = e.r.route || e.r.points || [];
      if (!hit(lab.at, lab) || pts.length < 2) return;
      var ref = e.k === 'from' ? pts[0] : e.k === 'to' ? pts[pts.length - 1] : null, best = null;
      for (var k = 0; k + 1 < pts.length; k++) {
        var a = pts[k], b = pts[k + 1], horizontal = Math.abs(a.y - b.y) < 0.5;
        [0.5, 0.35, 0.65, 0.2, 0.8, 0.08, 0.92].forEach(function (t, ti) {
          var cx = a.x + (b.x - a.x) * t, cy = a.y + (b.y - a.y) * t;
          for (var row = 0; row < 4; row++) {
            [1, -1].forEach(function (sg) {
              var c = horizontal ? { x: cx, y: cy + sg * (off + row * (G.labelH + pad)) } : { x: cx + sg * (lab.w / 2 + 2 * pad + row * (lab.w + pad)), y: cy };
              var box = { x: c.x - lab.w / 2, y: c.y - lab.h / 2, w: lab.w, h: lab.h };
              if (hit(box, lab)) return;
              var cost = row * 20 + ti + (ref ? Math.abs(c.x - ref.x) * 0.05 + Math.abs(c.y - ref.y) * 0.05 : 0);
              p.rels.forEach(function (o) {
                var q = o.route || o.points || [];
                for (var j = 0; j + 1 < q.length; j++) if (U.segmentHits(q[j], q[j + 1], box)) cost += 25;
              });
              if (!best || cost < best.cost) best = { cost: cost, box: box };
            });
          }
        });
      }
      if (best) lab.at = best.box;
    });
  };

  /* ---------- the terminals a model describes ---------- */

  /* Adds the terms to the owners. list: [{ent, id, src}] with src.ports [{id, name, provides, requires}] and
     src.provides, src.requires (interface ids); ifaces: {id: {name}}; conns: the model's connectors
     ({kind, from, to, interface}, an end `id` or `id.port`). A port is always a term; an interface that an
     assembly joins is drawn by the connector, any other one on the border of its owner. */
  S.makeTerms = function (list, ifaces, conns) {
    var joinedTo = Object.create(null), joinedFrom = Object.create(null), delegated = Object.create(null);
    conns.forEach(function (r) {
      if (r.kind === 'delegation') { delegated[r.from] = true; delegated[r.to] = true; }
      if (r.kind !== 'assembly') return;
      joinedTo[r.to + '|' + r.interface] = true;
      joinedFrom[r.from + '|' + r.interface] = true;
    });
    list.forEach(function (it) {
      var e = it.ent, c = it.src;
      (c.ports || []).forEach(function (pt) {
        var ref = it.id + '.' + pt.id, iface = null, joined = false;
        if ((pt.provides || [])[0]) { iface = { name: ifaces[pt.provides[0]].name, kind: 'ball' }; joined = !!joinedTo[ref + '|' + pt.provides[0]]; }
        else if ((pt.requires || [])[0]) { iface = { name: ifaces[pt.requires[0]].name, kind: 'socket' }; joined = !!joinedFrom[ref + '|' + pt.requires[0]]; }
        if (delegated[ref]) joined = true;
        var name = pt.name || pt.id;
        e.terms.push({ key: ref, ref: ref, port: true, name: name, iface: iface, joined: joined, owner: e,
          label: iface && !joined ? name + ' : ' + iface.name : name });
      });
      [['provides', 'ball', joinedTo], ['requires', 'socket', joinedFrom]].forEach(function (k) {
        (c[k[0]] || []).forEach(function (iid) {
          if (k[2][it.id + '|' + iid]) return;
          var nm = ifaces[iid].name;
          e.terms.push({ key: it.id + '#' + iid, ref: it.id + '#' + iid, port: false, name: nm, iface: { name: nm, kind: k[1] }, joined: false, owner: e, label: nm });
        });
      });
    });
  };

  /* the owner a connector end names, and its port's term when it names one */
  S.endOf = function (ents, ref) {
    var parts = ref.split('.'), e = ents[parts[0]], term = null;
    if (parts.length > 1) e.terms.forEach(function (t) { if (t.key === ref) term = t; });
    return { owner: e, term: term };
  };

  /* ---------- terminals ---------- */

  function sideOfEnd(o, pts, idx) {
    var side = U.sideAt(o, pts[idx]);
    if (side) return side;
    var q = pts[idx === 0 ? 1 : pts.length - 2], dx = q.x - pts[idx].x, dy = q.y - pts[idx].y;
    return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'L' : 'R') : (dy > 0 ? 'T' : 'B');
  }
  function alongOf(side, pt) { return side === 'L' || side === 'R' ? pt.y : pt.x; }
  function isVertical(side) { return side === 'L' || side === 'R'; }

  /* the border point of owner o on `side`, `off` along it from the owner's origin */
  function borderPoint(o, side, off) {
    if (side === 'L') return { x: o.x, y: o.y + off };
    if (side === 'R') return { x: o.x + o.w, y: o.y + off };
    if (side === 'T') return { x: o.x + off, y: o.y };
    return { x: o.x + off, y: o.y + o.h };
  }

  /* where the terminals of a side may sit: [lo, hi] along the side, clear of the corners and of a
     container's label */
  function sideRange(o, side) {
    var G = U.G, vertical = isVertical(side), len = vertical ? o.h : o.w, lo = G.endInset, hi = len - G.endInset;
    var m = S.metrics();
    if (o.isZone && vertical) lo = Math.max(lo, ZM.padTop);
    if (o.isZone && side === 'T') lo = Math.max(lo, ZM.labelX + Math.ceil(A.textWidth((o.label || '').toUpperCase(), 'zone-label')) + G.unit * 2);
    if (o.box3d) {
      if (side === 'T' || side === 'L') lo = Math.max(lo, m.depth + G.endInset);
      else hi = Math.min(hi, len - m.depth - G.endInset);
    }
    return { lo: lo, hi: Math.max(lo, hi) };
  }

  /* the room an item keeps along its side: before and after its position */
  function itemExtent(it, m, G) {
    if (!it.term) return { lo: G.step / 2, hi: G.step / 2 };
    var t = it.term, half = Math.max(t.port ? m.port / 2 : 0, t.iface ? m.R : 0), lab = t.label ? Math.ceil(A.textWidth(t.label, 'edge-label')) + G.labelPad : 0;
    if (isVertical(it.side)) return { lo: half + (lab ? G.labelH + G.pad : 0), hi: half };
    return { lo: half, hi: half + (lab ? G.pad + lab : 0) };
  }

  function spread(items, rg, m, G) {
    items.sort(function (a, b) { return a.t - b.t; });
    var ext = items.map(function (it) { return itemExtent(it, m, G); }), n = items.length, pos = items.map(function (it) { return it.t; }), i;
    pos[0] = Math.max(pos[0], rg.lo + ext[0].lo);
    for (i = 1; i < n; i++) pos[i] = Math.max(pos[i], pos[i - 1] + ext[i - 1].hi + ext[i].lo + G.pad);
    var top = rg.hi - ext[n - 1].hi;
    if (pos[n - 1] > top) {
      pos[n - 1] = Math.max(top, rg.lo + ext[n - 1].lo);
      for (i = n - 2; i >= 0; i--) pos[i] = Math.min(pos[i], pos[i + 1] - ext[i].hi - ext[i + 1].lo - G.pad);
    }
    items.forEach(function (it, k) { it.t = pos[k]; });
  }

  /* the default side of a terminal no connector reaches: a port at the right; a loose interface on a side
     across the flow of the layout (the top, or the right when the layout runs down), where the connectors do not
     arrive and it does not face a neighbour's and read as an assembly */
  var flow = 'RIGHT';
  function defaultSide(t) { return t.port ? 'R' : flow === 'DOWN' ? 'R' : 'T'; }

  /* the side of owner `o` nearest to the point q, and the place along it */
  function nearestSide(o, q) {
    var d = { L: q.x - o.x, R: o.x + o.w - q.x, T: q.y - o.y, B: o.y + o.h - q.y }, best = 'L';
    ['R', 'T', 'B'].forEach(function (s) { if (d[s] < d[best]) best = s; });
    return best;
  }

  /* the side of a part that faces the point q, and the place along it */
  function facingSide(o, q) {
    var dx = q.x - (o.x + o.w / 2), dy = q.y - (o.y + o.h / 2);
    return Math.abs(dx) / o.w > Math.abs(dy) / o.h ? (dx > 0 ? 'R' : 'L') : (dy > 0 ? 'B' : 'T');
  }

  function centerOf(o) { return { x: o.x + o.w / 2, y: o.y + o.h / 2 }; }

  /* whether a holds b, at any depth */
  function holds(a, b) {
    for (var q = b.parent; q; q = q.parent) if (q === a) return true;
    return false;
  }

  /* the container's end of a held (delegation) connector: the end whose owner holds the other's, by ancestry (a
     port of the nested container at the other end is reached from outside it); its port, the container, the part
     and the part's port */
  function heldParts(r) {
    var first = !!(r.fromTerm && r.fromTerm.port && r.from.isZone && holds(r.from, r.to)),
      second = !!(r.toTerm && r.toTerm.port && r.to.isZone && holds(r.to, r.from));
    if (!first && !second) return null;
    return { cont: first ? r.fromTerm : r.toTerm, contEnd: first ? r.from : r.to, other: first ? r.to : r.from, otherTerm: first ? r.toTerm : r.fromTerm };
  }

  /* the container's port that only a delegation reaches goes to the side nearest the part */
  function hintContainer(r, o) {
    var h = heldParts(r);
    if (!h || h.contEnd !== o || h.cont.hint) return;
    var c = centerOf(h.other), side = nearestSide(h.contEnd, c);
    h.cont.hint = { side: side, t: alongOf(side, c) - (isVertical(side) ? h.contEnd.y : h.contEnd.x) };
  }

  /* the part's port goes to the side that faces the container's port, once that is placed */
  function hintPart(r, o) {
    var h = heldParts(r);
    if (!h || h.other !== o || !h.otherTerm || !h.otherTerm.port || h.otherTerm.hint || !h.cont.side) return;
    var q = borderPoint(h.contEnd, h.cont.side, h.cont.off), os = facingSide(h.other, q);
    h.otherTerm.hint = { side: os, t: alongOf(os, q) - (isVertical(os) ? h.other.y : h.other.x) };
  }

  /* the room the items of a side need, and the room the side has */
  function load(items, side, o, m, G) {
    var need = 0, rg = sideRange(o, side);
    items.forEach(function (it) {
      if (it.side !== side) return;
      var e = itemExtent(it, m, G);
      need += e.lo + e.hi + G.pad;
    });
    return { need: need, room: rg.hi - rg.lo };
  }

  /* A side that cannot hold its items sends the terminals no connector reaches to the side with most room. */
  function relieve(o, items, m, G) {
    ['L', 'R', 'T', 'B'].forEach(function (side) {
      var movable = items.filter(function (it) { return it.side === side && it.term && !it.ends.length; });
      while (movable.length) {
        var l = load(items, side, o, m, G);
        if (l.need <= l.room) return;
        var it = movable.pop(), best = null, bestFree = -Infinity;
        ['T', 'B', 'L', 'R'].forEach(function (s) {
          if (s === side) return;
          var q = load(items, s, o, m, G);
          if (q.room - q.need > bestFree) { bestFree = q.room - q.need; best = s; }
        });
        it.side = best;
        it.t = (isVertical(best) ? o.y + o.h / 2 : o.x + o.w / 2);
      }
    });
  }

  function placeOwner(p, o, m) {
    var G = U.G, items = [], byTerm = [];
    p.rels.forEach(function (r) {
      if (r.self || !r.points || r.points.length < 2) return;
      [[r.from, 0, r.fromTerm], [r.to, r.points.length - 1, r.toTerm]].forEach(function (e) {
        if (e[0] !== o) return;
        var side = sideOfEnd(o, r.points, e[1]), t = alongOf(side, r.points[e[1]]), it = null;
        if (e[2]) it = items.filter(function (x) { return x.term === e[2]; })[0] || null;
        if (!it) { it = { term: e[2] || null, side: side, t: t, ends: [] }; items.push(it); if (e[2]) byTerm.push(e[2]); }
        it.ends.push({ r: r, first: e[1] === 0 });
      });
    });
    o.terms.forEach(function (term) {
      if (byTerm.indexOf(term) >= 0) return;
      var side = term.hint ? term.hint.side : defaultSide(term), len = isVertical(side) ? o.h : o.w;
      var base = isVertical(side) ? o.y : o.x;
      items.push({ term: term, side: side, t: base + (term.hint ? term.hint.t : len / 2), ends: [] });
    });
    relieve(o, items, m, G);
    ['L', 'R', 'T', 'B'].forEach(function (side) {
      var mine = items.filter(function (it) { return it.side === side; });
      if (!mine.length) return;
      var base = isVertical(side) ? o.y : o.x, rg = sideRange(o, side);
      mine.forEach(function (it) { it.t -= base; });
      spread(mine, rg, m, G);
      mine.forEach(function (it) {
        var n = NORMAL[side];
        if (it.term) { it.term.side = side; it.term.off = it.t; }
        it.ends.forEach(function (e) {
          var pts = e.r.points, want = it.t + base, at = e.first ? 0 : pts.length - 1; /* a jog may have been inserted since */
          if (Math.abs(alongOf(side, pts[at]) - want) > 0.5) U.moveAlong(pts, at, isVertical(side), want);
          if (it.term && it.term.port) {
            var q = pts[e.first ? 0 : pts.length - 1], k = m.port / 2;
            if (isVertical(side)) q.x += n.x * k; else q.y += n.y * k;
          }
        });
      });
    });
  }

  /* ---------- routing a held connector ---------- */

  function rectsOf(p) {
    var out = p.nodes.map(function (c) { return { x: c.x, y: c.y, w: c.w, h: c.h }; });
    p.zones.forEach(function (z) {
      var top = z.box3d ? S.metrics().depth : 0;
      out.push({ x: z.x, y: z.y, w: ZM.labelX + Math.ceil(A.textWidth((z.label || '').toUpperCase(), 'zone-label')) + U.G.unit * 2, h: top + ZM.labelY + U.G.labelH });
    });
    return out;
  }

  function hits(a, b, rc, m) {
    var x1 = Math.min(a.x, b.x), x2 = Math.max(a.x, b.x), y1 = Math.min(a.y, b.y), y2 = Math.max(a.y, b.y);
    return x2 > rc.x - m && x1 < rc.x + rc.w + m && y2 > rc.y - m && y1 < rc.y + rc.h + m;
  }

  /* An orthogonal route from point a, leaving along da, to point b, arriving against db (the unit vectors
     point away from their owners): a stub out of each, then the fewest bends that cross no rectangle. */
  S.orthoRoute = function (a, da, b, db, rects) {
    var G = U.G, a1 = along(a, da, G.stub), b1 = along(b, db, G.stub), m = Math.round(G.edgeNode / 2), cands = [];
    function add(mid) { cands.push([a, a1].concat(mid, [b1, b])); }
    add([]);
    add([{ x: b1.x, y: a1.y }]);
    add([{ x: a1.x, y: b1.y }]);
    var mx = (a1.x + b1.x) / 2, my = (a1.y + b1.y) / 2;
    add([{ x: mx, y: a1.y }, { x: mx, y: b1.y }]);
    add([{ x: a1.x, y: my }, { x: b1.x, y: my }]);
    function clean(pts) {
      var out = [];
      pts.forEach(function (q) {
        if (out.length && Math.abs(out[out.length - 1].x - q.x) < 0.01 && Math.abs(out[out.length - 1].y - q.y) < 0.01) return;
        out.push({ x: q.x, y: q.y });
      });
      return out.filter(function (q, i) {
        if (!i || i === out.length - 1) return true;
        return !((Math.abs(out[i - 1].x - q.x) < 0.01 && Math.abs(q.x - out[i + 1].x) < 0.01) || (Math.abs(out[i - 1].y - q.y) < 0.01 && Math.abs(q.y - out[i + 1].y) < 0.01));
      });
    }
    var best = null, bestCost = Infinity;
    cands.forEach(function (c) {
      var pts = clean(c), ok = true, cost = 0, i;
      for (i = 0; i + 1 < pts.length; i++) {
        var s = pts[i], e = pts[i + 1];
        if (Math.abs(s.x - e.x) > 0.01 && Math.abs(s.y - e.y) > 0.01) ok = false;
        cost += Math.abs(s.x - e.x) + Math.abs(s.y - e.y) + (i ? G.unit * 3 : 0);
        if (i > 0 && i + 1 < pts.length - 1) { /* the middle runs must clear every rectangle */ }
      }
      var d0 = { x: pts[1].x - pts[0].x, y: pts[1].y - pts[0].y }, dn = { x: pts[pts.length - 2].x - pts[pts.length - 1].x, y: pts[pts.length - 2].y - pts[pts.length - 1].y };
      if (d0.x * da.x + d0.y * da.y <= 0 || dn.x * db.x + dn.y * db.y <= 0) ok = false;
      for (i = 1; i + 2 < pts.length; i++) rects.forEach(function (rc) { if (hits(pts[i], pts[i + 1], rc, m)) cost += 1e4; });
      if (!ok) cost += 1e6;
      if (cost < bestCost) { bestCost = cost; best = pts; }
    });
    return best;
  };

  /* The shortest orthogonal path, few bends, from a1 to b1 on the lines that run along the rectangles (kept
     off by a margin), or null. The first move may not turn back along da, the last may not arrive along db. */
  function gridRoute(a1, da, b1, db, rects) {
    var G = U.G, m = Math.round(G.edgeNode / 2), xs = Object.create(null), ys = Object.create(null), boxes = rects.map(function (r) { return { x: r.x - m, y: r.y - m, w: r.w + 2 * m, h: r.h + 2 * m }; });
    function line(x, y) { xs[Math.round(x * 2)] = x; ys[Math.round(y * 2)] = y; }
    line(a1.x, a1.y); line(b1.x, b1.y);
    boxes.forEach(function (b) { line(b.x, b.y); line(b.x + b.w, b.y + b.h); });
    var X = Object.keys(xs).map(function (k) { return xs[k]; }).sort(function (p, q) { return p - q; });
    var Y = Object.keys(ys).map(function (k) { return ys[k]; }).sort(function (p, q) { return p - q; });
    function ix(x) { for (var i = 0; i < X.length; i++) if (Math.abs(X[i] - x) < 0.3) return i; return -1; }
    function iy(y) { for (var i = 0; i < Y.length; i++) if (Math.abs(Y[i] - y) < 0.3) return i; return -1; }
    function free(p, q) { return !boxes.some(function (b) { return hits(p, q, b, 0) && !(Math.max(p.x, q.x) <= b.x + 0.01 || Math.min(p.x, q.x) >= b.x + b.w - 0.01 || Math.max(p.y, q.y) <= b.y + 0.01 || Math.min(p.y, q.y) >= b.y + b.h - 0.01); }); }
    var DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0], bend = G.unit * 3, best = Object.create(null), open = [], dir0 = DX.indexOf(da.x) >= 0 && DY[DX.indexOf(da.x)] === da.y ? -1 : -1, k;
    for (k = 0; k < 4; k++) if (DX[k] === da.x && DY[k] === da.y) dir0 = k;
    var dirB = -1;
    for (k = 0; k < 4; k++) if (DX[k] === db.x && DY[k] === db.y) dirB = k;
    var si = ix(a1.x), sj = iy(a1.y), gi = ix(b1.x), gj = iy(b1.y);
    best[si + ',' + sj + ',' + dir0] = { cost: 0, prev: null };
    open.push({ cost: 0, i: si, j: sj, d: dir0 });
    var found = null;
    while (open.length) {
      var bi = 0, n;
      for (n = 1; n < open.length; n++) if (open[n].cost < open[bi].cost) bi = n;
      var cur = open.splice(bi, 1)[0], ck = cur.i + ',' + cur.j + ',' + cur.d;
      if (cur.cost > best[ck].cost + 1e-9) continue;
      if (cur.i === gi && cur.j === gj && cur.d !== dirB) { found = ck; break; }
      for (var nd = 0; nd < 4; nd++) {
        if ((nd + 2) % 4 === cur.d) continue;
        var ni = cur.i + DX[nd], nj = cur.j + DY[nd];
        if (ni < 0 || nj < 0 || ni >= X.length || nj >= Y.length) continue;
        var p0 = { x: X[cur.i], y: Y[cur.j] }, p1 = { x: X[ni], y: Y[nj] };
        if (!free(p0, p1)) continue;
        var cost = cur.cost + Math.abs(p1.x - p0.x) + Math.abs(p1.y - p0.y) + (nd === cur.d ? 0 : bend), nk = ni + ',' + nj + ',' + nd;
        if (!best[nk] || cost < best[nk].cost - 1e-9) { best[nk] = { cost: cost, prev: ck }; open.push({ cost: cost, i: ni, j: nj, d: nd }); }
      }
    }
    if (!found) return null;
    var pts = [], key = found;
    while (key) { var q = key.split(','); pts.unshift({ x: X[+q[0]], y: Y[+q[1]] }); key = best[key].prev; }
    return pts;
  }

  /* the end of a held connector at one of its owners: its point, the unit vector away from the owner into
     the free space (into the container for a port on the container's border), and whether it is the
     container's */
  function heldEnd(r, which, ref) {
    var o = r[which], term = r[which + 'Term'], other = r[which === 'from' ? 'to' : 'from'], inner = !!(term && term.port && o.isZone && holds(o, other)), m = S.metrics();
    if (term && term.port && term.side) {
      var side = term.side, n = NORMAL[side], pt = borderPoint(o, side, term.off), k = m.port / 2;
      return inner ? { pt: along(pt, n, -k), d: { x: -n.x, y: -n.y } } : { pt: along(pt, n, k), d: n };
    }
    var s = facingSide(o, ref), q = borderPoint(o, s, isVertical(s) ? Math.max(U.G.endInset, Math.min(o.h - U.G.endInset, ref.y - o.y)) : Math.max(U.G.endInset, Math.min(o.w - U.G.endInset, ref.x - o.x)));
    return { pt: q, d: NORMAL[s] };
  }

  /* drop the points that lie in the middle of a straight run */
  function tidy(pts) {
    var out = pts.filter(function (q, i) { return !i || Math.abs(q.x - pts[i - 1].x) > 0.01 || Math.abs(q.y - pts[i - 1].y) > 0.01; });
    return out.filter(function (q, i) {
      if (!i || i === out.length - 1) return true;
      return !((Math.abs(out[i - 1].x - q.x) < 0.01 && Math.abs(q.x - out[i + 1].x) < 0.01) || (Math.abs(out[i - 1].y - q.y) < 0.01 && Math.abs(q.y - out[i + 1].y) < 0.01));
    });
  }

  /* the rectangles a held connector keeps out of: the nodes, the labels of the containers, and the body of every container
     that holds neither of its ends (a port of a nested container is reached from outside it) */
  function heldRects(p, r) {
    var out = rectsOf(p);
    p.zones.forEach(function (z) {
      if (holds(z, r.from) || holds(z, r.to)) return;
      out.push({ x: z.x, y: z.y, w: z.w, h: z.h });
    });
    return out;
  }

  function routeHeld(p) {
    (p.held || []).forEach(function (r) {
      var rects = heldRects(p, r);
      var f = heldEnd(r, 'from', centerOf(r.to)), t = heldEnd(r, 'to', f.pt);
      f = heldEnd(r, 'from', t.pt);
      var a1 = along(f.pt, f.d, U.G.stub), b1 = along(t.pt, t.d, U.G.stub), mid = gridRoute(a1, f.d, b1, t.d, rects);
      r.points = mid ? tidy([f.pt].concat(mid, [t.pt])) : S.orthoRoute(f.pt, f.d, t.pt, t.d, rects);
    });
    (p.held || []).forEach(function (r) { p.rels.push(r); });
  }

  /* ---------- the labels of the terminals ---------- */

  function lineHits(box, a, b) {
    var x1 = Math.min(a.x, b.x), x2 = Math.max(a.x, b.x), y1 = Math.min(a.y, b.y), y2 = Math.max(a.y, b.y);
    return x2 > box.x + 0.5 && x1 < box.x + box.w - 0.5 && y2 > box.y + 0.5 && y1 < box.y + box.h - 0.5;
  }

  /* the thin boxes along the border of a rectangle */
  function borderBoxes(z) {
    var e = 1.5;
    return [{ x: z.x - e, y: z.y - e, w: z.w + 2 * e, h: 2 * e }, { x: z.x - e, y: z.y + z.h - e, w: z.w + 2 * e, h: 2 * e },
      { x: z.x - e, y: z.y - e, w: 2 * e, h: z.h + 2 * e }, { x: z.x + z.w - e, y: z.y - e, w: 2 * e, h: z.h + 2 * e }];
  }

  /* The label of a terminal goes above or below its port (beside it, for a port on a top or bottom side), whichever
     is struck by fewer lines, nodes, borders and other labels, once the routes are known. */
  function placeTerminalLabels(p) {
    var segs = [], solid = p.nodes.map(function (c) { return { x: c.x, y: c.y, w: c.w, h: c.h }; }), taken = [];
    p.rels.forEach(function (r) {
      var q = r.route || r.points || [];
      for (var k = 0; k + 1 < q.length; k++) segs.push([q[k], q[k + 1]]);
    });
    p.nodes.concat(p.zones).forEach(function (o) {
      (o.terms || []).forEach(function (t) {
        if (!t.side || !t.label) return;
        var best = null;
        [0, 1].forEach(function (alt) {
          t.alt = alt;
          var lb = shape(o, t).label, cost = alt * 0.1;
          segs.forEach(function (g) { if (lineHits(lb, g[0], g[1])) cost += 100; });
          solid.forEach(function (b) { if (lineHits(lb, { x: b.x, y: b.y }, { x: b.x + b.w, y: b.y + b.h })) cost += 100; });
          p.zones.forEach(function (z) { if (z !== o) borderBoxes(z).forEach(function (b) { if (lineHits(lb, { x: b.x, y: b.y }, { x: b.x + b.w, y: b.y + b.h })) cost += 100; }); });
          taken.forEach(function (b) { if (lineHits(lb, { x: b.x, y: b.y }, { x: b.x + b.w, y: b.y + b.h })) cost += 100; });
          if (!best || cost < best.cost) best = { alt: alt, cost: cost };
        });
        t.alt = best.alt;
        taken.push(shape(o, t).label);
      });
    });
  }

  /* ---------- the whole placement ---------- */

  /* Place every terminal after the layout, route the held connectors, and move the drawing in when a
     terminal reaches past its left or top edge. Call it from the driver's `fit`. */
  S.place = function (p) {
    var m = S.metrics(), G = U.G, owners = p.nodes.concat(p.zones).filter(function (o) { return o.terms && o.terms.length; });
    flow = p.direction || 'RIGHT';
    /* the containers from the outermost in: a port is placed after the ports that reach it from outside */
    owners.filter(function (o) { return o.isZone; }).sort(function (a, b) { return (a.depth || 0) - (b.depth || 0); }).forEach(function (o) {
      (p.held || []).forEach(function (r) { hintPart(r, o); });
      (p.held || []).forEach(function (r) { hintContainer(r, o); });
      placeOwner(p, o, m);
    });
    owners.filter(function (o) { return !o.isZone; }).forEach(function (o) {
      (p.held || []).forEach(function (r) { hintPart(r, o); });
      placeOwner(p, o, m);
    });
    routeHeld(p);
    p.held = [];
    placeTerminalLabels(p);
    var minX = Infinity, minY = Infinity;
    S.terminalBoxes(p).forEach(function (b) { minX = Math.min(minX, b.x); minY = Math.min(minY, b.y); });
    var dx = minX < G.margin ? G.margin - minX : 0, dy = minY < G.margin ? G.margin - minY : 0;
    if (dx || dy) U.shiftAll(p, dx, dy);
  };

  /* ---------- drawing the terminals ---------- */

  /* the geometry of a terminal at its owner o: the point on the border, the outward normal, the port square,
     the stub's far end and the label's box */
  function shape(o, t) {
    var m = S.metrics(), G = U.G, n = NORMAL[t.side], b = borderPoint(o, t.side, t.off), out = t.port ? along(b, n, m.port / 2) : b;
    var s = { b: b, n: n, out: out, far: out, box: null };
    var box = t.port ? { x: b.x - m.port / 2, y: b.y - m.port / 2, w: m.port, h: m.port } : null;
    function grow(r) {
      if (!box) { box = { x: r.x, y: r.y, w: r.w, h: r.h }; return; }
      var x1 = Math.min(box.x, r.x), y1 = Math.min(box.y, r.y), x2 = Math.max(box.x + box.w, r.x + r.w), y2 = Math.max(box.y + box.h, r.y + r.h);
      box = { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
    }
    if (t.iface && !t.joined) {
      var reach = t.iface.kind === 'ball' ? m.stub + 2 * m.r : m.stub + 2 * m.R, e = along(out, n, reach), half = t.iface.kind === 'ball' ? m.r : m.R;
      s.far = e;
      grow({ x: Math.min(out.x, e.x) - (n.y ? half : 0), y: Math.min(out.y, e.y) - (n.x ? half : 0), w: Math.abs(e.x - out.x) + (n.y ? 2 * half : 0), h: Math.abs(e.y - out.y) + (n.x ? 2 * half : 0) });
    }
    if (t.label) {
      var lw = Math.ceil(A.textWidth(t.label, 'edge-label')) + G.labelPad, half2 = Math.max(t.port ? m.port / 2 : 0, t.iface && !t.joined ? m.R : 0), lb;
      var below = t.alt === 1, upY = b.y - half2 - G.pad - G.labelH, downY = b.y + half2 + G.pad;
      if (t.side === 'R') lb = { x: b.x + G.pad, y: below ? downY : upY, w: lw, h: G.labelH, anchor: 'start' };
      else if (t.side === 'L') lb = { x: b.x - G.pad - lw, y: below ? downY : upY, w: lw, h: G.labelH, anchor: 'end' };
      else if (t.side === 'T') lb = below ? { x: b.x - half2 - G.pad - lw, y: b.y - G.pad - G.labelH, w: lw, h: G.labelH, anchor: 'end' } : { x: b.x + half2 + G.pad, y: b.y - G.pad - G.labelH, w: lw, h: G.labelH, anchor: 'start' };
      else lb = below ? { x: b.x - half2 - G.pad - lw, y: b.y + G.pad, w: lw, h: G.labelH, anchor: 'end' } : { x: b.x + half2 + G.pad, y: b.y + G.pad, w: lw, h: G.labelH, anchor: 'start' };
      s.label = lb;
      grow(lb);
    }
    s.box = box;
    return s;
  }

  /* the boxes the terminals take, for the extent of the drawing */
  S.terminalBoxes = function (p) {
    var out = [];
    p.nodes.concat(p.zones).forEach(function (o) {
      (o.terms || []).forEach(function (t) { if (t.side) out.push(shape(o, t).box); });
    });
    (p.rels || []).forEach(function (r) { if (r.symbolBox) out.push(r.symbolBox); });
    return out.filter(Boolean);
  };

  /* Draw the terminals of every owner. A port is a node of its own (a square in the owner's group, its
     interface and label with it), registered by `S.registerPorts`; the interface of a terminal with no port
     joins its owner's group. Returns nothing; each port's group is kept as t.el. */
  S.drawTerminals = function (layer, p) {
    var m = S.metrics(), G = U.G;
    p.nodes.concat(p.zones).forEach(function (o) {
      (o.terms || []).forEach(function (t) {
        if (!t.side) return;
        var s = shape(o, t), g = t.port ? A.el('g', { 'class': 'node-group port ' + A.groupClass(o.group) }) : o.el;
        if (!g) return;
        if (t.port) g.appendChild(A.el('rect', { 'class': 'node' + (o.ungrouped ? ' ungrouped' : ''), x: s.b.x - m.port / 2, y: s.b.y - m.port / 2, width: m.port, height: m.port }));
        if (t.iface && !t.joined) S.drawStub(g, s.out, s.n, t.iface.kind);
        if (s.label) g.appendChild(A.text(s.label.anchor === 'start' ? s.label.x : s.label.x + s.label.w, s.label.y + s.label.h / 2, t.label, 'edge-label', { 'text-anchor': s.label.anchor }));
        if (t.port) { layer.appendChild(g); t.el = g; }
      });
    });
  };
})();
