/* UML state machine diagram renderer: draws a state machine model as header-band state nodes (name and
   stereotype chips in the band, the internal activities entry, do, exit and the internal transitions
   below), composite states as zones nested to any depth (their regions side by side inside, a dashed
   separator between them), the pseudostates as the glyphs of the shared flow notation (initial, final,
   choice, junction, fork and join bars, history, terminate; the entry and exit points sit on the border
   of their composite state), joined by transitions labelled "trigger [guard] / effect", with the legend,
   the counts line and the transitions table. Registered with the page core under the type
   "uml-state-machine-diagram"; the layout and the notation it shares with the other UML types are in
   shared/uml/ (uml-layout.js, uml-notation.js, uml-flow.js and the driver uml-diagram.js, loaded before
   this file). The page offers three levels of detail (view option), each of which draws the diagram
   again. No style value lives here: roles come from page.css classes and the shared primitives, sizes
   derive from the theme's geometry tokens. */
(function () {
  'use strict';
  var A = window.Artifact;
  var U = A.uml, F = U.flow;

  var HM = A.headerMetrics, CM = A.chipMetrics, ZM = A.zoneMetrics;
  var G = null;
  var plural = U.plural, guillemets = U.guillemets;

  var DETAILS = ['all', 'no-activities', 'names'];
  var PSEUDO = ['initial', 'final', 'choice', 'junction', 'fork', 'join', 'shallowHistory', 'deepHistory', 'entryPoint', 'exitPoint', 'terminate'];
  var BORDER = { entryPoint: true, exitPoint: true };
  var DEFAULT_FROM = { initial: true, shallowHistory: true, deepHistory: true };

  /* ---------- model preparation ---------- */

  function activityRows(s, detail) {
    var rows = [];
    if (detail === 'all') {
      [['entry', s.entry], ['do', s['do']], ['exit', s.exit]].forEach(function (a) {
        if (a[1]) rows.push({ lead: '', name: a[0], rest: '/ ' + a[1], isStatic: false, italic: false });
      });
      (s.internal || []).forEach(function (t) { rows.push({ lead: '', name: t, rest: '', isStatic: false, italic: false }); });
    }
    return rows;
  }

  function stateNode(s, group, view) {
    var chips = (s.stereotypes || []).map(function (x) { return { label: guillemets(x), role: 'stereotype' }; });
    var rows = view.detail === 'all' ? activityRows(s, 'all') : [];
    if (s.submachine) rows.push({ lead: '', name: 'include', rest: '/ ' + s.submachine, isStatic: false, italic: false });
    return { name: s.id, title: s.name || s.id, kind: 'state', src: s, group: group,
      ungrouped: false, chips: chips, rows: rows, rowHeights: rows.map(function () { return HM.row; }), rules: [],
      zone: null, padTop: 0, padR: 0, generic: 0, loop: null, sub: !!s.submachine };
  }

  function pseudoNode(s, group) {
    return { name: s.id, title: s.name || F.WORDS[s.kind], kind: s.kind, src: s, group: group, ungrouped: false, chips: [], rows: [],
      rowHeights: [], rules: [], zone: null, padTop: 0, padR: 0, generic: 0, loop: null, pseudo: true, degree: 0 };
  }

  function prepare(model, view) {
    var states = model.states, kids = Object.create(null), byId = Object.create(null), groupNo = Object.create(null), zoneOf = Object.create(null), zones = [], zoneById = Object.create(null), nodes = [];
    states.forEach(function (s) { if (s.parent) (kids[s.parent] = kids[s.parent] || []).push(s); });
    var composites = states.filter(function (s) { return kids[s.id]; });
    composites.forEach(function (s, i) { groupNo[s.id] = i + 1; });
    composites.forEach(function (s) {
      var z = { id: s.id, name: s.id, label: s.name || s.id, title: s.name || s.id, src: s, group: groupNo[s.id], isZone: true, nodes: [], kind: 'composite',
        padTop: 0, padR: 0, generic: 0, parent: null, regions: [] };
      zoneOf[s.id] = z; zoneById[s.id] = z; byId[s.id] = z; zones.push(z);
    });
    composites.forEach(function (s) {
      var z = zoneOf[s.id];
      if (s.parent) { z.parent = zoneOf[s.parent]; }
      var named = Object.create(null);
      kids[s.id].forEach(function (k) { if (k.region && !BORDER[k.kind]) named[k.region] = true; });
      if (Object.keys(named).length >= 2) {
        Object.keys(named).forEach(function (r) {
          var rz = { id: s.id + '/' + r, name: s.id + '/' + r, label: r, title: r, group: z.group, isZone: true, nodes: [], parent: z, region: true, padTop: 0, padR: 0, generic: 0 };
          z.regions.push(rz); zoneById[rz.id] = rz; zones.push(rz);
        });
      }
    });
    composites.forEach(function (s) { /* a composite state in a region of its parent lies in that region */
      var z = zoneOf[s.id], host = s.parent ? zoneOf[s.parent] : null;
      if (host && s.region) z.parent = host.regions.filter(function (r) { return r.label === s.region; })[0] || host;
    });
    states.forEach(function (s) {
      if (zoneOf[s.id]) return;
      var host = s.parent ? zoneOf[s.parent] : null, group = host ? host.group : 0;
      var n = PSEUDO.indexOf(s.kind) >= 0 ? pseudoNode(s, group) : stateNode(s, group, view);
      var home = host;
      if (host && s.region && !BORDER[s.kind]) {
        home = host.regions.filter(function (r) { return r.label === s.region; })[0] || host;
      }
      n.zone = home; n.host = host;
      if (home) home.nodes.push(n);
      nodes.push(n); byId[s.id] = n;
    });
    var rels = (model.transitions || []).map(function (t, i) { return prepareRel(t, 'r' + i, byId, view); });
    rels.forEach(function (r) {
      [r.from, r.to].forEach(function (e) { if (e.pseudo && F.isBar(e.kind)) e.degree += 1; });
    });
    var compositeSet = Object.create(null);
    composites.forEach(function (s) { compositeSet[s.id] = true; });
    return { elkOptions: F.ELK_OPTIONS, labelsInside: true, nodes: nodes, rels: rels, zones: zones, zoneById: zoneById, byId: byId, composites: composites, hasGroups: composites.length > 0 };
  }

  function labelText(t, view) {
    if (view.detail === 'names') return t.trigger || '';
    return F.transitionText(t);
  }

  function prepareRel(t, id, byId, view) {
    var from = byId[t.from], to = byId[t.to], text = labelText(t, view);
    var r = { id: id, src: t, kind: from.pseudo && DEFAULT_FROM[from.kind] ? 'default' : 'transition', from: from, to: to, self: from === to,
      dashed: false, labels: { from: null, to: null, center: text ? U.plainLabel(text) : null } };
    F.flowEnds(r);
    return r;
  }

  /* ---------- measuring ---------- */

  function measureNode(n) {
    if (n.pseudo) { F.size(n); return; }
    U.sizeNode(n);
    if (n.sub) n.w += Math.ceil(G.unit * 3);
  }

  function measureZone(z, view) {
    if (z.region) {
      z.headRoom = z.label ? G.labelH + Math.round(G.pad * 2) + Math.round(G.unit) : Math.round(G.unit);
      z.pad = Math.round(G.unit * 1.5);
      z.avoid = [{ x: G.unit / 2, y: 0, w: Math.ceil(A.textWidth(z.label, 't-data')) + 2 * G.unit, h: z.headRoom - Math.round(G.unit) }];
      return;
    }
    var rows = view.detail === 'all' ? activityRows(z.src, 'all') : [], w = A.textWidth(z.label, 'zone-label') + 2 * ZM.labelX;
    z.acts = rows;
    z.headRoom = ZM.padTop + Math.round(rows.length * HM.row * 0.75);
    rows.forEach(function (r) { w = Math.max(w, U.rowWidth(r) + 2 * ZM.labelX); });
    z.minW = Math.ceil(w);
    z.avoid = [{ x: ZM.labelX, y: ZM.labelY - G.labelH / 2, w: Math.ceil(A.textWidth(z.label, 'zone-label')), h: G.labelH }];
    rows.forEach(function (r, i) {
      z.avoid.push({ x: ZM.labelX, y: ZM.padTop - 6 + i * HM.row * 0.75, w: Math.ceil(U.rowWidth(r)), h: HM.row * 0.75 });
    });
  }

  function measure(p, view) {
    p.nodes.forEach(measureNode);
    p.zones.forEach(function (z) { measureZone(z, view); });
    U.reserveLoops(p);
  }

  /* ---------- the regions of a composite state side by side ---------- */

  /* Laid out by the library, the regions of a composite state come out one above the other. They are
     rearranged side by side, the composite state's box fitted to them, whatever lies below the box moved up and
     whatever lies beside it moved right; the connectors between items that moved alike move with them and
     the others are routed again. */

  function within(item, z) {
    for (var q = item.isZone ? item : item.zone; q; q = q.parent) if (q === z) return true;
    return false;
  }

  function depth(z) { var d = 0; for (var q = z; q; q = q.parent) d++; return d; }

  function shiftItem(it, dx, dy) { it.x += dx; it.y += dy; it._dx = (it._dx || 0) + dx; it._dy = (it._dy || 0) + dy; }

  function moveInside(p, z, dx, dy) {
    p.nodes.forEach(function (n) { if (within(n, z)) shiftItem(n, dx, dy); });
    p.zones.forEach(function (q) { if (within(q, z)) shiftItem(q, dx, dy); });
  }

  /* the box of z once the items inside it changed: its top left stays */
  function refit(p, z) {
    var pad = z.pad === undefined ? ZM.pad : z.pad, right = -Infinity, bottom = -Infinity;
    p.nodes.forEach(function (n) { if (n.zone === z) { right = Math.max(right, n.x + n.w + (n.padR || 0)); bottom = Math.max(bottom, n.y + n.h); } });
    p.zones.forEach(function (q) { if (q.parent === z) { right = Math.max(right, q.x + q.w); bottom = Math.max(bottom, q.y + q.h); } });
    if (right === -Infinity) return;
    z.w = Math.ceil(Math.max(z.minW || 0, right + pad - z.x));
    z.h = Math.ceil(Math.max(bottom + pad - z.y, z.headRoom));
  }

  /* the items that lay below z's old box move by the change of its height, those beside it by the change of
     its width; the zones that hold z are not moved, they are fitted again */
  function settle(p, z, old) {
    var dW = z.w - old.w, dH = z.h - old.h;
    if (Math.abs(dW) < 0.5 && Math.abs(dH) < 0.5) return;
    function holds(it) { for (var q = z.parent; q; q = q.parent) if (q === it) return true; return false; }
    p.nodes.concat(p.zones).forEach(function (it) {
      if (it === z || within(it, z) || holds(it)) return;
      if (it.y >= old.y + old.h - 0.5) shiftItem(it, 0, dH);
      else if (it.x >= old.x + old.w - 0.5 && it.y + it.h > old.y && it.y < old.y + old.h) shiftItem(it, dW, 0);
    });
  }

  /* the width that the region R needs for the labels of the transitions between its own states: a label sits beside the
     longest run of its connector, and must not reach the divider */
  function labelRoom(p, R) {
    var need = R.w;
    p.rels.forEach(function (r) {
      var lab = r.labels && r.labels.center;
      if (r.self || !lab || !r.points || r.points.length < 2 || r.from.isZone || r.to.isZone || !within(r.from, R) || !within(r.to, R)) return;
      var best = null, i;
      for (i = 0; i + 1 < r.points.length; i++) {
        var a = r.points[i], b = r.points[i + 1], len = Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
        if (!best || len > best.len) best = { len: len, vert: Math.abs(a.x - b.x) < 0.5, x: (a.x + b.x) / 2 };
      }
      var right = best.vert ? best.x + G.unit + lab.w : best.x + lab.w / 2;
      need = Math.max(need, Math.ceil(right + (R.pad === undefined ? ZM.pad : R.pad) - R.x));
    });
    return need;
  }

  function arrange(p, C) {
    var old = { x: C.x, y: C.y, w: C.w, h: C.h }, pad = ZM.pad, gap = Math.round(G.unit), x = C.x + pad, top = C.y + C.headRoom, maxH = 0;
    C.regions.forEach(function (R) { R.w = labelRoom(p, R); });
    C.regions.forEach(function (R) {
      moveInside(p, R, x - R.x, top - R.y);
      x += R.w + gap; maxH = Math.max(maxH, R.h);
    });
    var last = C.regions[C.regions.length - 1];
    C.regions.forEach(function (R) { R.h = maxH; });
    C.w = Math.ceil(Math.max(C.minW || 0, x - gap + pad - C.x));
    last.w += C.x + C.w - pad - (last.x + last.w);
    C.h = Math.ceil(C.headRoom + maxH + pad);
    settle(p, C, old);
    for (var A = C.parent; A; A = A.parent) {
      var before = { x: A.x, y: A.y, w: A.w, h: A.h };
      refit(p, A);
      settle(p, A, before);
    }
  }

  function extentOf(p) {
    var w = 0, h = 0, m = G.margin;
    p.nodes.forEach(function (n) { w = Math.max(w, n.x + n.w + (n.padR || 0) + m); h = Math.max(h, n.y + n.h + m); });
    p.zones.forEach(function (z) { w = Math.max(w, z.x + z.w + m); h = Math.max(h, z.y + z.h + m); });
    p.rels.forEach(function (r) { (r.points || []).forEach(function (q) { w = Math.max(w, q.x + m); h = Math.max(h, q.y + m); }); });
    return { width: Math.ceil(w), height: Math.ceil(h) };
  }

  function restack(p, size) {
    var comps = p.zones.filter(function (z) { return z.regions && z.regions.length > 1; });
    if (!comps.length) return size;
    p.nodes.concat(p.zones).forEach(function (it) { it._dx = 0; it._dy = 0; });
    comps.sort(function (a, b) { return depth(b) - depth(a); }).forEach(function (C) { arrange(p, C); });
    var redo = [];
    p.rels.forEach(function (r) {
      if (r.self || !r.points) return;
      var a = r.from, b = r.to, dx = a._dx || 0, dy = a._dy || 0;
      if (Math.abs(dx - (b._dx || 0)) > 0.5 || Math.abs(dy - (b._dy || 0)) > 0.5) { redo.push(r); return; }
      if (dx || dy) r.points.forEach(function (q) { q.x += dx; q.y += dy; });
    });
    if (redo.length) F.routeFlows(p, redo, false); else U.avoidWriting(p, true, false);
    return extentOf(p);
  }

  /* ---------- entry and exit points sit on the border of their composite state ---------- */

  /* the end of route `pts` (index idx) moves to the point of the glyph's outline that faces the run */
  function moveEnd(pts, idx, c) {
    var pt = pts[idx], nb = pts[idx === 0 ? 1 : pts.length - 2], r = c.w / 2, cx = c.x + r, cy = c.y + r;
    var vertical = Math.abs(pt.x - nb.x) < 0.5;
    var nx, ny;
    if (vertical) { nx = cx; ny = nb.y < cy ? cy - r : cy + r; } else { ny = cy; nx = nb.x < cx ? cx - r : cx + r; }
    if (pts.length === 2 && (vertical ? Math.abs(nx - nb.x) > 0.5 : Math.abs(ny - nb.y) > 0.5)) {
      var mid = vertical ? { x: nx, y: (ny + nb.y) / 2 } : { x: (nx + nb.x) / 2, y: ny };
      var mid2 = vertical ? { x: nb.x, y: mid.y } : { x: mid.x, y: nb.y };
      var end = { x: nx, y: ny };
      var pts2 = idx === 0 ? [end, mid, mid2, nb] : [nb, mid2, mid, end];
      pts.length = 0; pts.push.apply(pts, pts2);
      return;
    }
    pt.x = nx; pt.y = ny;
    if (vertical) nb.x = nx; else nb.y = ny;
  }

  /* the column nearest to cx, between lo and hi, that no state of the composite state z stands in (the states
     the point is joined to excepted): a connector that runs to the point up or down that column meets none */
  function freeColumn(p, n, z, cx, lo, hi) {
    var r = n.w / 2, linked = [];
    p.rels.forEach(function (rel) { if (rel.from === n) linked.push(rel.to); if (rel.to === n) linked.push(rel.from); });
    var blocks = p.nodes.filter(function (m) { return m !== n && !BORDER[m.kind] && within(m, z) && linked.indexOf(m) < 0; })
      .map(function (m) { return [m.x - G.unit, m.x + m.w + (m.padR || 0) + G.unit]; });
    function ok(c) { return c >= lo && c <= hi && blocks.every(function (b) { return c - r >= b[1] - 0.5 || c + r <= b[0] + 0.5; }); }
    var cands = [cx];
    blocks.forEach(function (b) { cands.push(b[0] - r, b[1] + r); });
    cands = cands.filter(ok).sort(function (a, b) { return Math.abs(a - cx) - Math.abs(b - cx); });
    return cands.length ? cands[0] : cx;
  }

  function snapBorders(p) {
    var inset = G.endInset + G.unit;
    p.nodes.forEach(function (n) {
      if (!BORDER[n.kind] || !n.host) return;
      var z = n.host, r = n.w / 2, cx = n.x + r;
      if (p.direction === 'RIGHT') { /* the flow runs rightwards: a way in is on the left border, a way out on the right one */
        var cy = n.y + r, top = z.y + z.headRoom + r + inset;
        n.x = (n.kind === 'entryPoint' ? z.x : z.x + z.w) - r;
        n.y = Math.max(top, Math.min(z.y + z.h - r - inset, cy)) - r;
        p.rels.forEach(function (rel) {
          if (!rel.points || rel.points.length < 2 || rel.self) return;
          if (rel.from === n) moveEnd(rel.points, 0, n);
          if (rel.to === n) moveEnd(rel.points, rel.points.length - 1, n);
        });
        return;
      }
      var lo = z.x + r + inset;
      if (n.kind === 'entryPoint') { /* right of the composite state's name, when there is room */
        var past = z.x + ZM.labelX + Math.ceil(A.textWidth(z.label, 'zone-label')) + G.unit + r;
        if (past + inset <= z.x + z.w - r - inset) lo = Math.max(lo, past);
      }
      cx = freeColumn(p, n, z, Math.max(lo, Math.min(z.x + z.w - r - inset, cx)), lo, z.x + z.w - r - inset);
      n.x = cx - r;
      n.y = (n.kind === 'entryPoint' ? z.y : z.y + z.h) - r;
      p.rels.forEach(function (rel) {
        if (!rel.points || rel.points.length < 2 || rel.self) return;
        if (rel.from === n) moveEnd(rel.points, 0, n);
        if (rel.to === n) moveEnd(rel.points, rel.points.length - 1, n);
      });
    });
  }

  /* ---------- a transition inside a composite state stays inside it ---------- */

  /* the composite states, innermost first, that hold the end e of a transition: an entry or exit point is held by
     the composite state it sits on, a composite state by the one around it */
  function holders(e) {
    var out = [], q = e.isZone ? e.parent : e.host || e.zone;
    for (; q; q = q.parent) if (!q.region) out.push(q);
    return out;
  }

  /* where a transition leaves or reaches the border point n on the side that faces the inside of its composite state */
  function inward(n) {
    var z = n.host, r = n.w / 2, cx = n.x + r, cy = n.y + r;
    var gaps = [[Math.abs(cy - z.y), 0, 1], [Math.abs(cy - z.y - z.h), 0, -1], [Math.abs(cx - z.x), 1, 0], [Math.abs(cx - z.x - z.w), -1, 0]];
    gaps.sort(function (a, b) { return a[0] - b[0]; });
    return { x: cx + gaps[0][1] * r, y: cy + gaps[0][2] * r, dx: gaps[0][1], dy: gaps[0][2] };
  }

  /* A transition to or from an entry or exit point, or between states of one composite state, that was routed
     out of the composite state is routed again inside it, off the names, the regions' labels and the states
     that are not its ends. */
  function keepInside(p) {
    p.rels.forEach(function (r) {
      if (r.self || !r.points || r.points.length < 2) return;
      var a = holders(r.from), b = holders(r.to), C = null, i;
      for (i = 0; i < a.length && !C; i++) if (b.indexOf(a[i]) >= 0) C = a[i];
      if (!C) return;
      var fromBorder = BORDER[r.from.kind] && r.from.host, toBorder = BORDER[r.to.kind] && r.to.host;
      var box = { x: C.x + 2, y: C.y + 2, w: C.w - 4, h: C.h - 4 };
      var pts = r.points, out = false;
      pts.forEach(function (q, k) {
        if ((k === 0 && fromBorder) || (k === pts.length - 1 && toBorder)) return;
        if (q.x < box.x - 0.5 || q.x > box.x + box.w + 0.5 || q.y < box.y - 0.5 || q.y > box.y + box.h + 0.5) out = true;
      });
      if (!out) return;
      var keepOff = [];
      p.zones.forEach(function (z) {
        if (z !== C && !within(z, C)) return;
        (z.avoid || []).forEach(function (w) { keepOff.push({ x: z.x + w.x, y: z.y + w.y, w: w.w, h: w.h }); });
        if (z !== C && !z.region && a.indexOf(z) < 0 && b.indexOf(z) < 0) keepOff.push({ x: z.x, y: z.y, w: z.w, h: z.h });
      });
      var route = F.routeInside(p, r, box, fromBorder ? inward(r.from) : null, toBorder ? inward(r.to) : null, keepOff);
      if (route) r.points = route;
    });
  }

  /* An entry or exit point sits on the border of its composite state: a connector comes into it from above and
     leaves it below, not along the border. A connector that meets it sideways is given a short run above (in)
     or below (out) the point. */
  function faceBorders(p) {
    if (p.direction === 'RIGHT') return;
    var u = G.unit;
    p.nodes.forEach(function (n) {
      if (!BORDER[n.kind]) return;
      var cx = n.x + n.w / 2;
      p.rels.forEach(function (r) {
        if (r.self || !r.points || r.points.length < 3) return;
        var incoming = r.to === n;
        if (!incoming && r.from !== n) return;
        var pts = incoming ? r.points.slice().reverse() : r.points.slice();    /* pts[0] is the point's end */
        var e = pts[0], q = pts[1];
        if (Math.abs(q.y - e.y) > 0.5) return;
        var ye = incoming ? n.y - 2 * u : n.y + n.h + 2 * u;
        var nv = [{ x: cx, y: incoming ? n.y : n.y + n.h }, { x: cx, y: ye }, { x: q.x, y: ye }].concat(pts.slice(2));
        nv = nv.filter(function (c, i) { return !i || Math.abs(c.x - nv[i - 1].x) > 0.01 || Math.abs(c.y - nv[i - 1].y) > 0.01; });
        r.points = incoming ? nv.reverse() : nv;
      });
    });
  }

  /* ---------- drawing ---------- */

  function drawState(layer, n) {
    var g = U.drawNode(layer, n);
    if (n.sub) { /* the submachine icon: two small states joined by a line, at the right of the include row */
      var u = G.unit, x = n.x + n.w - HM.chipInset - u * 2.4, y = A.headerRowCenter(n.y, n.rows.length - 1, n.rowHeights), w = u * 1.1, h = u * 0.8;
      g.appendChild(A.el('rect', { 'class': 'notation', x: x, y: y - h - 1, width: w, height: h, rx: 2 }));
      g.appendChild(A.el('rect', { 'class': 'notation', x: x + u * 1.3, y: y + 1, width: w, height: h, rx: 2 }));
      g.appendChild(A.el('line', { 'class': 'notation', x1: x + w, y1: y - h / 2 - 1, x2: x + u * 1.3, y2: y + h / 2 + 1 }));
    }
  }

  function drawGlyphNode(layer, n) {
    var g = F.drawGlyph(layer, n);
    if (BORDER[n.kind] && n.src.name) {
      var below = n.kind === 'entryPoint';
      g.appendChild(A.text(n.x + n.w + 4, n.y + n.h / 2 + (below ? 11 : -11), n.src.name, 'edge-label', { 'text-anchor': 'start', 'dominant-baseline': 'central' }));
    }
  }

  function drawElements(layer, p) {
    p.nodes.forEach(function (n) { if (n.pseudo) drawGlyphNode(layer, n); else drawState(layer, n); });
  }

  /* the composite states: the zone, its name and activities in the head; the zone is a node of the highlight
     (its head and outline answer the pointer, the area inside leaves it to the nodes drawn over it) */
  function drawZones(layer, p) {
    p.zones.forEach(function (z) {
      if (z.region) return;
      var za = A.zone({ x: z.x, y: z.y, width: z.w, height: z.h, group: z.group, label: z.label });
      var r = Math.min(A.px('--zone-radius'), z.w / 4, z.h / 4);
      var g = A.el('g', { 'class': 'node-group composite ' + A.groupClass(z.group) });
      za.firstChild.setAttribute('pointer-events', 'none');
      g.appendChild(za);
      g.appendChild(A.el('rect', { 'class': 'row-bg', x: z.x, y: z.y, width: z.w, height: z.headRoom }));
      z.acts.forEach(function (row, i) {
        g.appendChild(U.memberText(z.x + ZM.labelX, z.y + ZM.padTop + 4 + i * HM.row * 0.75, row));
      });
      g.appendChild(A.el('rect', { 'class': 'node-outline', x: z.x, y: z.y, width: z.w, height: z.h, rx: r, ry: r, 'pointer-events': 'stroke' }));
      layer.appendChild(g);
      z.el = g;
    });
    p.zones.forEach(function (z) { if (z.region) drawRegion(layer, z, p); });
  }

  /* a region: its name in the data face at its top left and, but for the first one of its state, the
     dashed separator on the side that faces its neighbour; a node of the highlight, answering at its name */
  function drawRegion(layer, z, p) {
    var sibs = z.parent.regions, i = sibs.indexOf(z), inside = z.parent;
    var g = A.el('g', { 'class': 'node-group region ' + A.groupClass(z.group) });
    if (i > 0) {
      var prev = sibs[i - 1], beside = z.x >= prev.x + prev.w - 1;
      if (beside) {
        var x = (prev.x + prev.w + z.x) / 2;
        g.appendChild(A.el('line', { 'class': 'frame-sep', x1: x, x2: x, y1: inside.y + inside.headRoom - G.unit, y2: inside.y + inside.h }));
      } else {
        var y = (prev.y + prev.h + z.y) / 2;
        g.appendChild(A.el('line', { 'class': 'frame-sep', x1: inside.x, x2: inside.x + inside.w, y1: y, y2: y }));
      }
    }
    var w = Math.ceil(A.textWidth(z.label, 't-data')) + 2 * G.unit;
    g.appendChild(A.el('rect', { 'class': 'row-bg', x: z.x + G.unit / 2, y: z.y, width: w, height: z.headRoom }));
    g.appendChild(A.text(z.x + G.unit, z.y + G.labelH / 2 + 2, z.label, 't-data', { 'text-anchor': 'start', 'dominant-baseline': 'central' }));
    layer.appendChild(g);
    z.el = g;
  }

  function drawEdges(layer, p) {
    p.rels.forEach(function (r) { r.linked = U.drawConnector(layer, r); });
  }

  /* ---------- the cards under the drawing ---------- */

  var sampleSvg = U.sampleSvg, chipSample = U.chipSample, swatch = U.swatch;

  function stateSample() {
    var w = Math.round(G.unit * 4.5), h = G.sampleH, s = A.px('--stroke'), r = A.smallRadius(), band = Math.round(h * 0.5);
    var bw = w - 2 * s, bh = h - 2 * s;
    var bandD = 'M' + s + ' ' + (s + band) + 'V' + (s + r) + 'Q' + s + ' ' + s + ' ' + (s + r) + ' ' + s + 'H' + (s + bw - r) + 'Q' + (s + bw) + ' ' + s + ' ' + (s + bw) + ' ' + (s + r) + 'V' + (s + band) + 'Z';
    return sampleSvg(w, h, [A.el('g', { 'class': 'g-neutral' }, [
      A.el('rect', { 'class': 'node', x: s, y: s, width: bw, height: bh, rx: r, ry: r }),
      A.el('path', { 'class': 'band', d: bandD }),
      A.el('line', { 'class': 'node-rule', x1: s, x2: s + bw, y1: s + band, y2: s + band }),
      A.el('rect', { 'class': 'node-outline', x: s, y: s, width: bw, height: bh, rx: r, ry: r })])]);
  }

  function regionSample() {
    var w = G.sampleW, h = G.sampleH;
    return sampleSvg(w, h, [A.el('line', { 'class': 'frame-sep', x1: 0, x2: w, y1: h / 2, y2: h / 2 })]);
  }

  function usage(p) {
    var u = { glyphs: Object.create(null), order: [], stereo: [], seen: Object.create(null), regions: false, defaults: false, activities: false, sub: false };
    p.nodes.forEach(function (n) {
      if (n.pseudo) { if (!u.glyphs[n.kind]) { u.glyphs[n.kind] = true; u.order.push(n.kind); } return; }
      n.chips.forEach(function (c) { if (!u.seen[c.label]) { u.seen[c.label] = true; u.stereo.push(c.label); } });
      if (n.rows.length) u.activities = true;
      if (n.sub) u.sub = true;
    });
    p.zones.forEach(function (z) { if (z.region) u.regions = true; if (z.acts && z.acts.length) u.activities = true; });
    return u;
  }

  function buildLegend(p, view) {
    var u = usage(p), nodes = [], rel = [], groups = [], marks = [];
    if (p.nodes.some(function (n) { return !n.pseudo; })) nodes.push({ sample: stateSample(), text: 'A state: its name in the band, its internal activities below' });
    if (u.sub) nodes.push({ sample: stateSample(), text: 'include / name: a submachine state, standing for the machine it names' });
    PSEUDO.forEach(function (k) { if (u.glyphs[k]) nodes.push({ sample: F.sample(k), text: F.LEGEND[k] }); });
    if (u.regions) nodes.push({ sample: regionSample(), text: 'A dashed line separates the regions of a composite state, which are active together' });
    p.composites.forEach(function (s, i) { groups.push({ sample: swatch(i + 1, false), text: (s.name || s.id) + ': a composite state' }); });
    rel.push({ sample: U.lineSample('arrow', false), text: view.detail === 'names' ? 'Transition: the event that triggers it' : 'Transition: trigger [guard] / effect' });
    if (u.activities) {
      var mw = Math.ceil(A.textWidth('entry', 't-member')) + 4;
      marks.push({ sample: U.textSample(mw, 'entry', 't-member'), text: 'entry, do, exit: what the state does on entering, while in it and on leaving' });
    }
    var chipW = 0;
    u.stereo.forEach(function (l) { chipW = Math.max(chipW, A.chipWidth(l)); });
    u.stereo.forEach(function (l) { marks.push({ sample: chipSample(l, chipW), text: 'Stereotype' }); });
    return [{ title: 'Nodes', items: nodes }, { title: 'Relationships', items: rel }, { title: 'Groups', items: groups }, { title: 'Marks', items: marks }];
  }

  function endTitle(e) { return e.isZone ? e.label : e.title; }

  function buildDetails(p) {
    var rows = p.rels.map(function (r) {
      var t = r.src;
      return { link: r.id, cells: [
        A.h('span', 'cell-data', endTitle(r.from)),
        A.h('span', 'pill', r.kind),
        A.h('span', 'cell-data', endTitle(r.to)),
        t.trigger || '', t.guard ? '[' + t.guard + ']' : '', t.effect || ''] };
    });
    return { title: 'Transitions', columns: ['From', 'Kind', 'To', 'Trigger', 'Guard', 'Effect'], rows: rows };
  }

  function buildCounts(p) {
    var parts = [], simple = p.nodes.filter(function (n) { return !n.pseudo; }).length;
    if (p.composites.length) parts.push(plural(p.composites.length, 'composite state'));
    parts.push(plural(simple, 'state'));
    var pseudo = p.nodes.length - simple;
    if (pseudo) parts.push(plural(pseudo, 'pseudostate'));
    parts.push(plural(p.rels.length, 'transition'));
    return parts;
  }

  function registerOptions() {
    A.viewOptions([
      { id: 'detail', type: 'choice', label: 'Detail', value: 'all', options: [
        { value: 'all', label: 'All details', key: '1' },
        { value: 'no-activities', label: 'No activities', key: '2' },
        { value: 'names', label: 'Names only', key: '3' }] }
    ]);
  }

  /* ---------- the page ---------- */

  U.diagram({
    type: 'uml-state-machine-diagram',
    title: 'UML state machine diagram',
    notices: {
      failed: 'the states are arranged in a grid that keeps each state in its composite state.',
      unavailable: 'the states are arranged in a grid that keeps each state in its composite state and the transitions are simple paths.'
    },
    start: function (model, geometry) {
      G = geometry;
      registerOptions();
      return { detail: DETAILS.indexOf(A.view.detail) >= 0 ? A.view.detail : 'all' };
    },
    prepare: prepare,
    measure: measure,
    grid: function (p) { return p.zones.length ? U.layoutGridNested(p) : U.layoutGrid(p); },
    around: function (p, run) {
      if (typeof window.ELK !== 'function') return run(p);
      /* a transition to the state itself is drawn at the right of the state, where a flow that runs rightwards
         leaves it: such a machine keeps the downward direction */
      if (p.rels.some(function (r) { return r.self; })) { p.direction = 'DOWN'; return run(p).then(function (size) { return restack(p, size); }); }
      return U.bestDirection(p, function (q) { F.orient(q, q.direction); return run(q); }, restack);
    },
    fit: function (p) { snapBorders(p); U.avoidWriting(p, true, false); keepInside(p); faceBorders(p); F.diamondCorners(p); F.leaveSideways(p); F.fitEnds(p); F.squareEnds(p); F.straighten(p); F.squareEnds(p); F.straighten(p); F.widenJogs(p); F.separateRuns(p); },
    place: F.placeLabels,
    layers: [{ cls: 'zones', draw: drawZones }, { cls: 'edges', draw: drawEdges }, { cls: 'elements', draw: drawElements }],
    node: function (n) {
      var word = n.region ? 'Region ' : n.isZone ? 'Composite state ' : n.pseudo ? '' : 'State ';
      var name = n.isZone ? n.label : n.title;
      return { id: n.name, ref: n.name, label: word + name, aria: word + name + ': pin its highlight' };
    },
    link: function (r) {
      var t = r.src, what = t.trigger ? ' on ' + t.trigger : '';
      return { label: endTitle(r.from) + ' goes to ' + endTitle(r.to) + what };
    },
    counts: buildCounts,
    legend: buildLegend,
    table: buildDetails
  });
})();
