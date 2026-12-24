/* UML communication diagram renderer: draws a communication diagram model as instance lifelines (the shared
   header-band node, the title `name : Type` underlined) and actors (the shared actor node), one zone per
   box, joined by links (solid connectors with hops, a loop for a self link; a link is declared or implied
   by the messages two lifelines exchange). The messages of a link are one block beside its middle: a short
   arrow parallel to the link per direction and kind (the sequence diagram's ends: filled head for sync,
   open arrowhead for async, dashed with an open arrowhead for a reply), the labels stacked by the arrow in
   number order (`1.2 [guard]: place(order)`, the number from order and nesting). The page also carries the
   legend, the counts line and the messages table; pointing at a lifeline, a link or a message lights its
   neighbours or its call path.
   Registered with the page core (shared/page/core.js) under the type "uml-communication-diagram"; the
   layout and the notation it shares with the other UML types are in shared/uml/ (uml-layout.js,
   uml-notation.js and the driver uml-diagram.js, loaded before this file). The page offers three levels of detail (all messages, message
   numbers, links only) and a Replies switch as view options, which draw the diagram again. No style value
   lives here: roles come from page.css classes and the shared primitives, sizes derive from the theme's
   geometry tokens. */
(function () {
  'use strict';
  var A = window.Artifact;
  var U = A.uml;

  var HM = A.headerMetrics; /* proportions of the header-band node: owned by the shared primitive */
  var CM = A.chipMetrics;
  var ZM = A.zoneMetrics;
  var G = null;             /* geometry of this drawing, from the theme's tokens (see U.geometry) */
  var plural = U.plural, guillemets = U.guillemets;

  var DETAILS = ['all', 'numbers', 'links'];
  var messages = [];        /* the model's messages, numbered, for the drawing in hand */
  var ARROW = 3;            /* a message arrow is this many units long */
  var COLUMN = 1.5;         /* in units: the room at the side of a block for a vertical arrow */

  /* ---------- the messages: numbered from order and nesting ---------- */

  function branchLetter(j) { return String.fromCharCode(97 + j); }

  /* The messages in number order (a pre-order walk of the step tree: 1, 1.1, 1.1.1, 1.2a, 1.2b, 2), each with
     its number, its ancestors (the calls it is nested in) and, once the walk is done, its descendants. */
  function collect(model) {
    var list = [];
    function add(step, num, ancestors) {
      var m = { num: num, src: step, label: step.message, kind: step.kind, from: step.from, to: step.to, guard: step.guard,
        iteration: step.iteration, reply: step.reply, ancestors: ancestors, descendants: [], order: list.length };
      list.push(m);
      ancestors.forEach(function (a) { a.descendants.push(m); });
      walk(step.steps || [], num, ancestors.concat([m]));
    }
    function walk(steps, prefix, ancestors) {
      steps.forEach(function (s, i) {
        var base = (prefix ? prefix + '.' : '') + (i + 1);
        if (s.concurrent) s.concurrent.forEach(function (b, j) { add(b, base + branchLetter(j), ancestors); });
        else add(s, base, ancestors);
      });
    }
    walk(model.messages, '', []);
    return list;
  }

  /* ---------- model preparation ---------- */

  function nodeTitle(l) { return l.type ? l.name + ' : ' + l.type : l.name; }

  function prepare(model, messages) {
    var boxes = model.boxes || [], hasBoxes = boxes.length > 0;
    var groupNo = {}, zoneById = {}, zones = [];
    boxes.forEach(function (b, i) { groupNo[b.id] = i + 1; });
    var nodes = model.lifelines.map(function (l) {
      var actor = l.kind === 'actor';
      var bid = l.box && groupNo[l.box] ? l.box : null;
      var chips = (l.stereotypes || []).map(function (s) { return { label: guillemets(s), role: 'stereotype' }; });
      return { name: 'l:' + l.name, id: l.name, src: l, kind: actor ? 'actor' : 'lifeline', title: nodeTitle(l), titleUnderline: !actor,
        titleItalic: false, pid: bid, group: bid ? groupNo[bid] : (hasBoxes ? 'neutral' : 0), ungrouped: hasBoxes && !bid && !actor,
        zone: null, chips: chips, rows: [], rowHeights: [], rules: [], padTop: 0, padR: 0, generic: 0, loop: null };
    });
    var byId = {};
    nodes.forEach(function (n, i) { n.index = i; byId[n.id] = n; });
    boxes.forEach(function (b, i) {
      var inside = nodes.filter(function (n) { return n.pid === b.id; });
      if (!inside.length) return;
      var z = { id: b.id, label: b.label, group: i + 1, nodes: inside, parent: null };
      inside.forEach(function (n) { n.zone = z; });
      zones.push(z);
      zoneById[b.id] = z;
    });
    var rels = [], relOf = {};
    function relFor(a, b) {
      var first = a.index <= b.index ? a : b, second = first === a ? b : a, key = first.index + '|' + second.index;
      if (!relOf[key]) {
        relOf[key] = { id: 'r' + rels.length, kind: 'link', from: first, to: second, self: first === second, shape: { from: null, to: null },
          dashed: false, reach: { from: 0, to: 0 }, labels: { from: null, to: null, center: null }, stackLabels: false, declared: false, items: [] };
        rels.push(relOf[key]);
      }
      return relOf[key];
    }
    (model.links || []).forEach(function (l) { relFor(byId[l.from], byId[l.to]).declared = true; });
    messages.forEach(function (m) {
      m.fromNode = byId[m.from]; m.toNode = byId[m.to];
      m.rel = relFor(m.fromNode, m.toNode);
      m.rel.items.push({ m: m, kind: m.kind, reply: false });
      if (m.kind === 'sync' && m.reply !== undefined) m.rel.items.push({ m: m, kind: 'reply', reply: true });
    });
    return { nodes: nodes, rels: rels, zones: zones, zoneById: zoneById, byId: byId, hasBoxes: hasBoxes, messages: messages };
  }

  /* ---------- the message block of a link ---------- */

  function lineH() { return G.labelH; }
  function gap() { return Math.round(G.pad * 3); }

  /* what a label reads: the data part (the number, the guard or the iteration) and the rest (the message) */
  function labelParts(it, view) {
    var m = it.m, data = m.num, rest = '';
    if (it.reply) {
      if (view.detail === 'all' && typeof m.reply === 'string') rest = ': ' + m.reply;
    } else if (view.detail === 'all') {
      if (m.guard !== undefined) data += ' [' + m.guard + ']';
      else if (m.iteration !== undefined) data += ' *' + (m.iteration ? '[' + m.iteration + ']' : '');
      rest = ': ' + m.label;
    }
    return { data: data, rest: rest, w: Math.ceil(A.textWidth(data, 't-data') + (rest ? A.textWidth(rest, 'edge-label') : 0)) };
  }

  /* The block of a link: its messages in groups, one per direction and kind (an arrow row high of one unit,
     then the group's labels one to a line), the groups in the order of their first message; null when the
     link carries nothing that is drawn. */
  function buildBlock(r, view) {
    var u = G.unit, groups = {}, order = [];
    r.items.forEach(function (it) {
      if (it.reply && !view.replies) return;
      var dir = (it.reply ? -1 : 1) * (it.m.fromNode === r.from ? 1 : -1), key = dir + '|' + it.kind; /* +1: along the link from its `from` lifeline */
      if (!groups[key]) { groups[key] = { kind: it.kind, dir: dir, items: [] }; order.push(groups[key]); }
      groups[key].items.push({ m: it.m, kind: it.kind, reply: it.reply, parts: labelParts(it, view) });
    });
    if (!order.length) return null;
    order.forEach(function (g) {
      g.items.sort(function (a, b) { return a.m.order - b.m.order || (a.reply ? 1 : 0) - (b.reply ? 1 : 0); });
      g.first = g.items[0].m.order;
      g.h = u + g.items.length * lineH();
    });
    order.sort(function (a, b) { return a.first - b.first; });
    /* beside a vertical run the groups stack, each arrow in the column next to the line; beside a horizontal
       run they stand side by side, each arrow in the strip next to the line over (or under) its labels */
    var w = ARROW * u, h = 0, hw = u * 1.5, rows = 0;
    order.forEach(function (g) {
      g.colW = ARROW * u;
      g.items.forEach(function (i) { w = Math.max(w, i.parts.w); g.colW = Math.max(g.colW, i.parts.w); });
      h += g.h;
      hw += Math.ceil(g.colW);
      rows = Math.max(rows, g.items.length);
    });
    h += (order.length - 1) * gap();
    hw += (order.length - 1) * u;
    var span = u * 0.75, x = u * 0.75;
    order.forEach(function (g, i) { span = x + ARROW * u; x += Math.ceil(g.colW) + u; });
    var vert = { w: Math.ceil(w + COLUMN * u), h: Math.ceil(h) };
    return { role: '', mult: '', text: order[0].items[0].m.num, w: vert.w, h: vert.h, vert: vert,
      hor: { w: Math.ceil(hw), h: Math.ceil(u + rows * lineH()), rows: rows, span: Math.ceil(span) }, groups: order };
  }

  /* ---------- connector ends meet the actor's figure ---------- */

  /* where along its side an end at an actor may sit: on the head (top), beside the figure (left, right) */
  function endRange(c, side) {
    var u = G.unit, cx = c.x + c.w / 2;
    if (side === 'T') return { lo: cx - u * 0.3, hi: cx + u * 0.3 };
    return { lo: c.y + u * 0.25, hi: c.y + c.h - G.endInset };
  }

  /* After the layout, which saw every actor as its bounding box: bring each connector end at an actor onto
     the figure (its head from above, its outline from a side); an end under the figure stays on the box, at
     the name. */
  function fitActorEnds(p) {
    var groups = {};
    p.rels.forEach(function (r) {
      if (r.self || !r.points || r.points.length < 2) return;
      [[r.from, false], [r.to, true]].forEach(function (q) {
        var c = q[0];
        if (c.kind !== 'actor') return;
        var pts = r.points, pt = q[1] ? pts[pts.length - 1] : pts[0], side = U.sideAt(c, pt);
        if (!side || side === 'B') return;
        var key = c.name + '|' + side;
        (groups[key] = groups[key] || { c: c, side: side, items: [] }).items.push({ pts: pts, last: q[1], t: side === 'T' ? pt.x : pt.y });
      });
    });
    Object.keys(groups).forEach(function (k) {
      var gr = groups[k], c = gr.c, side = gr.side, vertical = side !== 'T';
      gr.items.sort(function (a, b) { return a.t - b.t; });
      var ts = U.spreadEnds(gr.items.map(function (it) { return it.t; }), endRange(c, side), G.step);
      gr.items.forEach(function (it, i) {
        var pts = it.pts, idx = it.last ? pts.length - 1 : 0;
        U.moveAlong(pts, idx, vertical, ts[i]);
        idx = it.last ? pts.length - 1 : 0;
        pts[idx][vertical ? 'x' : 'y'] = U.actorDepth(c, side, ts[i]);
      });
    });
  }

  /* ---------- placing the blocks ---------- */

  /* the distance between two axis-aligned segments */
  function segDist(p1, p2, q1, q2) {
    var dx = Math.max(0, Math.max(Math.min(p1.x, p2.x), Math.min(q1.x, q2.x)) - Math.min(Math.max(p1.x, p2.x), Math.max(q1.x, q2.x)));
    var dy = Math.max(0, Math.max(Math.min(p1.y, p2.y), Math.min(q1.y, q2.y)) - Math.min(Math.max(p1.y, p2.y), Math.max(q1.y, q2.y)));
    return Math.sqrt(dx * dx + dy * dy);
  }

  var intersects = U.intersects, segmentHits = U.segmentHits;

  /* Each block goes beside the middle of its own link: above or below a horizontal run, left or right of a
     vertical one, on the run and the side where it overlaps no node, no zone label and no other block, and
     crosses the fewest other runs. (The shared U.placeLabels centres a label across the line, which is
     right for one line of text and not for a block.) */
  function placeBlocks(p) {
    var solid = [], placed = [], segs = [], g = gap(), T = Math.round(G.unit * 1.25), C = Math.round(G.unit * COLUMN);
    p.zones.forEach(function (z) {
      solid.push({ x: z.x + ZM.labelX, y: z.y + ZM.labelY - G.labelH / 2, w: Math.ceil(A.textWidth(z.label, 'zone-label')), h: G.labelH });
    });
    p.nodes.forEach(function (c) { solid.push({ x: c.x, y: c.y - c.padTop, w: c.w, h: c.h + c.padTop }); });
    p.rels.forEach(function (r) {
      for (var k = 0; k + 1 < r.route.length; k++) segs.push({ a: r.route[k], b: r.route[k + 1], r: r });
    });
    /* does another link run along the stretch of this run that the block lies beside */
    function shared(r, a, b, horizontal, lo, hi) {
      var n = 0;
      segs.forEach(function (s) {
        if (s.r === r) return;
        var sh = Math.abs(s.a.y - s.b.y) < 0.5, sv = Math.abs(s.a.x - s.b.x) < 0.5;
        if (horizontal && sh && Math.abs(s.a.y - a.y) < 1.5 &&
            Math.min(hi, Math.max(s.a.x, s.b.x)) - Math.max(lo, Math.min(s.a.x, s.b.x)) > 4) n += 1;
        if (!horizontal && sv && Math.abs(s.a.x - a.x) < 1.5 &&
            Math.min(hi, Math.max(s.a.y, s.b.y)) - Math.max(lo, Math.min(s.a.y, s.b.y)) > 4) n += 1;
      });
      return n * 500;
    }
    /* An arrow nearer to another link's line than to its own reads as that link's: another link within one and a
       half times the distance to its own, along the arrow's extent, rules the place out. */
    function meets(r, s) { /* does the segment touch its own link: a branch at a junction, not a line of its own beside it */
      return segs.some(function (o) { return o.r === r && segDist(o.a, o.b, s.a, s.b) < 0.5; });
    }
    function nearOther(r, horizontal, ar, own) {
      var d = own * 1.5, n = 0;
      var box = horizontal ? { x: ar.lo, y: ar.pos - d, w: ar.hi - ar.lo, h: 2 * d } : { x: ar.pos - d, y: ar.lo, w: 2 * d, h: ar.hi - ar.lo };
      segs.forEach(function (s) { if (s.r !== r && segmentHits(s.a, s.b, box) && !meets(r, s)) n += 1; });
      return n * 1500;
    }
    var borders = []; /* the outlines of the zones: a block straddling one is hard to read */
    p.zones.forEach(function (z) {
      var x2 = z.x + z.w, y2 = z.y + z.h;
      borders.push({ x: z.x, y: z.y, w: z.w, h: 0 }, { x: z.x, y: y2, w: z.w, h: 0 }, { x: z.x, y: z.y, w: 0, h: z.h }, { x: x2, y: z.y, w: 0, h: z.h });
    });
    function cost(rc) {
      var c = 0;
      borders.forEach(function (s) { if (s.x <= rc.x + rc.w && rc.x <= s.x + s.w && s.y <= rc.y + rc.h && rc.y <= s.y + s.h) c += 300; });
      solid.forEach(function (s) { if (intersects(rc, s)) c += 1000; });
      placed.forEach(function (s) { if (intersects(rc, { x: s.x - G.pad, y: s.y - G.pad, w: s.w + 2 * G.pad, h: s.h + 2 * G.pad })) c += 1000; });
      segs.forEach(function (s) { if (segmentHits(s.a, s.b, rc)) c += 40; });
      return c;
    }
    /* the strip of a block where its arrows lie: another link running through it reads as a line of the arrow */
    function stripCost(st) {
      var c = 0;
      segs.forEach(function (s) { if (segmentHits(s.a, s.b, st)) c += 150; });
      return c;
    }
    /* the blocks of self links first: they have the room reserved right of their lifeline, which the others then keep clear of */
    var todo = p.rels.filter(function (r) { return r.labels.center && r.route && r.route.length > 1; });
    todo.sort(function (a, b) {
      return (b.self ? 1 : 0) - (a.self ? 1 : 0) || b.labels.center.w * b.labels.center.h - a.labels.center.w * a.labels.center.h;
    });
    var reserved = false;
    todo.forEach(function (r) {
      var lab = r.labels.center, best = null, pts = r.route, run = 0, mode = 'stack';
      /* ar: where the arrows of the candidate lie: {pos, lo, hi} (the coordinate across the run, the extent along it) */
      function put(rc, extra, strip, horizontal, a, b, ar) {
        var lo = horizontal ? rc.x : rc.y, hi = horizontal ? rc.x + rc.w : rc.y + rc.h;
        var c = cost(rc) + extra + stripCost(strip) + shared(r, a, b, horizontal, lo, hi) + nearOther(r, horizontal, ar, Math.abs(ar.pos - (horizontal ? a.y : a.x)));
        if (!best || c < best.cost) best = { cost: c, rc: rc, run: run, mode: mode };
      }
      for (var k = 0; k + 1 < pts.length; k++) {
        var a = pts[k], b = pts[k + 1], horizontal = Math.abs(a.y - b.y) < 0.5, len = horizontal ? Math.abs(b.x - a.x) : Math.abs(b.y - a.y);
        if (len < 0.5) continue;
        run = k;
        var u = G.unit, lo0 = Math.min(a.x, b.x), hi0 = Math.max(a.x, b.x);
        /* beside a horizontal run the groups stand side by side when their arrows fit within the run, else stacked */
        var cols = horizontal && lab.hor.span - u * 0.75 <= len + 0.5;
        mode = cols ? 'cols' : (horizontal ? 'stack' : 'vert');
        var W = cols ? lab.hor.w : lab.vert.w, H = cols ? lab.hor.h : lab.vert.h;
        var over = Math.max(0, (horizontal ? W : H) - len) / 8 - len / 1000;
        [0.5, 0.35, 0.65, 0.2, 0.8, 0.1, 0.9].forEach(function (t, ti) {
          if (horizontal) {
            var cx = a.x + (b.x - a.x) * t, x0 = cx - W / 2, miss = 0;
            x0 = Math.max(lo0 - u * 0.75, Math.min(hi0 - (cols ? lab.hor.span : u * (ARROW + 0.75)), x0)); /* the arrows lie within the run */
            var yu = a.y - g - H, yd = a.y + g;
            put({ x: x0, y: yu, w: W, h: H }, over + ti * 0.5 + miss, { x: x0, y: a.y - g - T, w: W, h: T }, true, a, b, { pos: yu + H - u / 2, lo: x0, hi: x0 + W });
            put({ x: x0, y: yd, w: W, h: H }, over + ti * 0.5 + 0.25 + miss, { x: x0, y: yd, w: W, h: T }, true, a, b, { pos: yd + u / 2, lo: x0, hi: x0 + W });
          } else {
            var cy = a.y + (b.y - a.y) * t, y0 = cy - H / 2;
            put({ x: a.x + g, y: y0, w: W, h: H }, over + ti * 0.5, { x: a.x + g, y: y0, w: C, h: H }, false, a, b, { pos: a.x + g + u * 0.6, lo: y0, hi: y0 + H });
            put({ x: a.x - g - W, y: y0, w: W, h: H }, over + ti * 0.5 + 0.25, { x: a.x - g - C, y: y0, w: C, h: H }, false, a, b, { pos: a.x - g - u * 0.6, lo: y0, hi: y0 + H });
          }
        });
      }
      lab.at = best.rc;
      lab.run = best.run;
      lab.mode = best.mode;
      placed.push(best.rc);
    });
  }

  /* ---------- drawing a block ---------- */

  function labelEl(x, y, parts, anchor) {
    var kids = [A.el('tspan', { 'class': 't-data' }, [parts.data])];
    if (parts.rest) kids.push(A.el('tspan', {}, [parts.rest]));
    return A.el('text', { 'class': 'edge-label', x: x, y: y, 'text-anchor': anchor, 'dominant-baseline': 'central' }, kids);
  }

  /* an arrow of a message kind from `from` to `to`: the sequence diagram's ends */
  function arrowEl(from, to, kind) {
    var g = A.edgePath([from, to], { dashed: kind === 'reply', head: kind === 'sync' });
    if (kind !== 'sync') U.endShape(g, to, U.unitVector(to, from), 'arrow');
    return g;
  }

  /* Draw the placed block of link r, beside the run it was placed at (run): a horizontal run takes
     the arrow of a group along the block's edge nearest the line with its labels on the far side, a vertical
     run a vertical arrow at the edge nearest the line and the labels beside it. Records on r.block the
     arrows and label boxes as drawn, and on each message its arrow, label and hit area. */
  function drawBlock(layer, r) {
    var b = r.block, at = b.at, u = G.unit, lh = lineH(), pts = r.route, centre = { x: at.x + at.w / 2, y: at.y + at.h / 2 };
    var bestK = b.run;
    var a = pts[bestK], c = pts[bestK + 1], horizontal = Math.abs(a.y - c.y) < 0.5;
    var sign = horizontal ? (c.x >= a.x ? 1 : -1) : (c.y >= a.y ? 1 : -1);
    var side = horizontal ? (centre.y < a.y ? 'above' : 'below') : (centre.x < a.x ? 'left' : 'right');
    var y = at.y, x = at.x + u * 0.75, rowsMax = b.hor.rows, cols = horizontal && b.mode === 'cols';
    b.drawn = [];
    b.groups.forEach(function (gr) {
      var n = gr.items.length, dir = gr.dir * sign, ap, rows = [], arrow, i;
      if (horizontal && !cols) {
        /* too short a run for the groups side by side: stacked, the arrow of the group next to the line against it */
        var x0 = at.x + u * 0.75, top = side === 'below' ? y : y + n * lh, rowTop2 = side === 'below' ? y + u : y;
        var ay2 = top + u / 2;
        ap = dir > 0 ? [{ x: x0, y: ay2 }, { x: x0 + ARROW * u, y: ay2 }] : [{ x: x0 + ARROW * u, y: ay2 }, { x: x0, y: ay2 }];
        for (i = 0; i < n; i++) rows.push({ x: x0, y: rowTop2 + i * lh, anchor: 'start' });
      } else if (horizontal) {
        /* the groups side by side: each arrow in the strip against the line, its labels on the far side */
        var rowTop = side === 'below' ? at.y + u : at.y + (rowsMax - n) * lh;
        var ay = side === 'below' ? at.y + u / 2 : at.y + at.h - u / 2, xa = x, xb = x + ARROW * u;
        ap = dir > 0 ? [{ x: xa, y: ay }, { x: xb, y: ay }] : [{ x: xb, y: ay }, { x: xa, y: ay }];
        for (i = 0; i < n; i++) rows.push({ x: x, y: rowTop + i * lh, anchor: 'start' });
      } else {
        var rowsTop = y + u / 2, mid = rowsTop + n * lh / 2, len = Math.min(ARROW * u, n * lh + u), colX = side === 'right' ? at.x + u * 0.6 : at.x + at.w - u * 0.6;
        ap = dir > 0 ? [{ x: colX, y: mid - len / 2 }, { x: colX, y: mid + len / 2 }] : [{ x: colX, y: mid + len / 2 }, { x: colX, y: mid - len / 2 }];
        for (i = 0; i < n; i++) rows.push({ x: side === 'right' ? at.x + COLUMN * u : at.x + at.w - COLUMN * u, y: rowsTop + i * lh, anchor: side === 'right' ? 'start' : 'end' });
      }
      arrow = arrowEl(ap[0], ap[1], gr.kind);
      layer.appendChild(arrow);
      var drawnItems = [];
      gr.items.forEach(function (it, j) {
        var row = rows[j], cy = row.y + lh / 2;
        var text = labelEl(row.x, cy, it.parts, row.anchor), tw = it.parts.w;
        var hit = A.el('g', { 'class': 'edge-group' }, [A.el('rect', { 'class': 'row-bg', x: row.anchor === 'start' ? row.x - 1 : row.x - tw - 1, y: row.y, width: tw + 2, height: lh })]);
        layer.appendChild(text);
        layer.appendChild(hit);
        var rec = { arrow: arrow, text: text, hit: hit };
        if (it.reply) it.m.rep = rec; else it.m.own = rec;
        drawnItems.push({ num: it.m.num, reply: it.reply, rect: { x: row.anchor === 'start' ? row.x : row.x - tw, y: row.y, w: tw, h: lh } });
      });
      b.drawn.push({ kind: gr.kind, dir: gr.dir, from: ap[0], to: ap[1], items: drawnItems, run: [a, c] });
      if (cols) x += Math.ceil(gr.colW) + u; else y += gr.h + gap();
    });
  }

  /* ---------- the cards under the drawing ---------- */

  function usage(p, view) {
    var u = { actor: false, kinds: {}, guard: false, iteration: false, stereo: [], stereoSeen: {}, ungrouped: false, replies: false };
    p.nodes.forEach(function (n) {
      if (n.kind === 'actor') u.actor = true;
      n.chips.forEach(function (c) { if (!u.stereoSeen[c.label]) { u.stereoSeen[c.label] = true; u.stereo.push(c.label); } });
      if (n.ungrouped) u.ungrouped = true;
    });
    p.rels.forEach(function (r) {
      if (!r.block) return;
      r.block.groups.forEach(function (g) {
        u.kinds[g.kind] = true;
        g.items.forEach(function (i) {
          if (i.reply) return;
          if (i.m.guard !== undefined) u.guard = true;
          if (i.m.iteration !== undefined) u.iteration = true;
        });
      });
    });
    return u;
  }

  function msgSample(kind) {
    var w = G.sampleW, h = G.sampleH, u = G.unit, cy = h / 2;
    var arrow = arrowEl({ x: 0, y: cy }, { x: ARROW * u, y: cy }, kind);
    var num = A.text(ARROW * u + u * 0.5, cy, '1.2', 't-data', { 'text-anchor': 'start' });
    return U.sampleSvg(w, h, [arrow, num]);
  }

  function buildLegend(p, view) {
    var u = usage(p, view);
    var nodes = [], rel = [], msgs = [], groups = [], marks = [];
    var tw = Math.ceil(A.textWidth('name : Type', 't-member t-static')) + 4;
    nodes.push({ sample: U.textSample(tw, 'name : Type', 't-member t-static'), text: 'A lifeline: an instance, its name and type underlined; the name alone when it has no type' });
    if (u.actor) {
      var actorSample = U.actorSample();
      actorSample.setAttribute('class', 'g-neutral');
      nodes.push({ sample: actorSample, text: 'An actor: a role outside the system' });
    }
    if (p.rels.length) rel.push({ sample: U.lineSample(null, false), text: 'A link between two lifelines; a loop when a lifeline calls itself' });
    var words = { sync: 'A synchronous message: the sender waits for it, the arrow points to the receiver',
      async: 'An asynchronous message: the sender does not wait', reply: 'A reply, back to the sender of the call' };
    ['sync', 'async', 'reply'].forEach(function (k) {
      if (u.kinds[k]) msgs.push({ sample: msgSample(k), text: words[k] + (k === 'reply' ? '' : '; its number reads 1, 1.1, 1.2a: order and nesting') });
    });
    if (u.guard) msgs.push({ sample: U.textSample(Math.ceil(A.textWidth('[condition]', 't-data')) + 4, '[condition]', 't-data'), text: 'A guard: the message is sent only when the condition holds' });
    if (u.iteration) msgs.push({ sample: U.textSample(Math.ceil(A.textWidth('*[each item]', 't-data')) + 4, '*[each item]', 't-data'), text: 'An iteration: the message is sent repeatedly, * and what repeats in brackets' });
    var chipW = 0;
    u.stereo.forEach(function (l) { chipW = Math.max(chipW, A.chipWidth(l)); });
    u.stereo.forEach(function (l) { marks.push({ sample: U.chipSample(l, chipW), text: 'Stereotype' }); });
    p.zones.forEach(function (z) { groups.push({ sample: U.swatch(z.group, false), text: z.label }); });
    if (p.hasBoxes && u.ungrouped) groups.push({ sample: U.swatch(0, true), text: 'Outside every box' });
    return [{ title: 'Nodes', items: nodes }, { title: 'Relationships', items: rel }, { title: 'Messages', items: msgs },
      { title: 'Groups', items: groups }, { title: 'Marks', items: marks }];
  }

  function guardWords(m) {
    if (m.guard !== undefined) return '[' + m.guard + ']';
    if (m.iteration !== undefined) return '*' + (m.iteration ? '[' + m.iteration + ']' : '');
    return '';
  }

  function buildDetails(p) {
    var rows = p.messages.map(function (m) {
      return { link: 'm' + m.num, cells: [
        A.h('span', 'cell-data', m.num),
        A.h('span', 'cell-data', m.fromNode.title),
        A.h('span', '', [A.h('span', 'pill' + (m.kind === 'async' ? ' dashed' : ''), m.kind)]),
        A.h('span', 'cell-data', m.toNode.title),
        A.h('span', 'cell-data', m.label),
        A.h('span', 'cell-data', guardWords(m)),
        A.h('span', 'cell-data', m.reply === undefined ? '' : (m.reply === true ? 'yes' : m.reply))
      ] };
    });
    return { title: 'Messages', columns: ['No.', 'From', 'Kind', 'To', 'Message', 'Guard or iteration', 'Reply'], rows: rows };
  }

  function buildCounts(p) {
    var parts = [];
    if (p.zones.length) parts.push(plural(p.zones.length, 'box'));
    parts.push(plural(p.nodes.length, 'lifeline'), plural(p.rels.length, 'link'));
    var counts = { sync: 0, async: 0, reply: 0 };
    p.messages.forEach(function (m) { counts[m.kind] += 1; if (m.kind === 'sync' && m.reply !== undefined) counts.reply += 1; });
    var per = [];
    if (counts.sync) per.push(counts.sync + ' sync');
    if (counts.async) per.push(counts.async + ' async');
    if (counts.reply) per.push(plural(counts.reply, 'reply'));
    parts.push(plural(counts.sync + counts.async + counts.reply, 'message') + ' (' + per.join(', ') + ')');
    return parts;
  }

  /* ---------- highlighting ---------- */

  /* the elements that light up with message m: its call path, the messages it is nested in and those nested in
     it, with their arrows, labels, links and the lifelines at their ends */
  function pathEls(m) {
    var out = [];
    function add(e) { if (e && out.indexOf(e) < 0) out.push(e); }
    [m].concat(m.ancestors, m.descendants).forEach(function (pm) {
      [pm.own, pm.rep].forEach(function (rec) { if (rec) { add(rec.hit); add(rec.text); add(rec.arrow); } });
      add(pm.rel.lineG);
      add(pm.fromNode.el);
      add(pm.toNode.el);
    });
    return out;
  }

  function messageLabel(m, reply) {
    return (reply ? 'Reply to message ' : 'Message ') + m.num + ': ' + m.fromNode.id + ' to ' + m.toNode.id + ', ' + m.label + ': pin its call path';
  }

  /* the elements that light up with a link: its line, and the arrows and labels of its messages */
  function linkEls(r) {
    var els = [r.lineG];
    if (r.block) r.block.groups.forEach(function (g) {
      g.items.forEach(function (i) { var rec = i.reply ? i.m.rep : i.m.own; if (els.indexOf(rec.arrow) < 0) els.push(rec.arrow); els.push(rec.text); });
    });
    return els;
  }

  /* A message entry has no ends of its own (null): it lights its call path, and pointing at a lifeline reaches
     only its links and what they carry, not the call paths of the messages on them. */
  function highlightMessages(p) {
    p.messages.forEach(function (m) {
      var path = pathEls(m), first = m.own ? [m.own.hit, m.own.text] : [A.el('g')];
      var readable = m.num + ': ' + m.fromNode.id + ' to ' + m.toNode.id + ', ' + m.label;
      A.hl.link('m' + m.num, null, null, { els: first.concat(path.filter(function (e) { return first.indexOf(e) < 0; })),
        focusable: !!m.own, label: messageLabel(m, false), ref: 'message ' + m.num, title: 'Message ' + readable });
      if (m.rep) {
        A.hl.link('m' + m.num + 'r', null, null, { els: [m.rep.hit, m.rep.text].concat(path.filter(function (e) { return e !== m.rep.hit && e !== m.rep.text; })),
          focusable: true, label: messageLabel(m, true), ref: 'reply to message ' + m.num, title: 'Reply to message ' + readable });
      }
    });
  }

  /* ---------- view options ---------- */

  function registerOptions(messages) {
    var hasReplies = messages.some(function (m) { return m.kind === 'sync' && m.reply !== undefined; });
    A.viewOptions([
      { id: 'detail', type: 'choice', label: 'Detail', value: 'all', options: [
        { value: 'all', label: 'All details', key: '1' },
        { value: 'numbers', label: 'No message text', key: '2' },
        { value: 'links', label: 'Names only', key: '3' }] },
      { id: 'replies', type: 'switch', label: 'Replies', value: true, key: 'r', hidden: !hasReplies }
    ]);
  }

  /* ---------- the page ---------- */

  /* the blocks may lie left of or above the drawing: move the whole drawing in */
  function keepBlocksInView(p) {
    var x = 0, y = 0;
    p.rels.forEach(function (r) {
      var lab = r.labels.center;
      if (lab && lab.at) { x = Math.min(x, lab.at.x); y = Math.min(y, lab.at.y); }
    });
    if (x < 0 || y < 0) U.shiftAll(p, x < 0 ? G.pad - x : 0, y < 0 ? G.pad - y : 0);
  }

  /* The blocks are placed against the routes; once they are, the connectors are drawn without a label of
     their own (the block is drawn beside them). */
  function placeAll(p) {
    placeBlocks(p);
    keepBlocksInView(p);
    U.setRoutes(p);
    p.rels.forEach(function (r) { r.labels.center = null; });
  }

  function drawEdges(layer, p) {
    U.drawEdges(layer, p);
    p.rels.forEach(function (r) { r.lineG = r.linked[0]; });
  }

  function drawLifelines(layer, p) {
    p.nodes.forEach(function (n) { if (n.kind === 'actor') U.drawActorNode(layer, n, 't-label'); else U.drawNode(layer, n); });
  }

  function drawMessages(layer, p) {
    p.rels.forEach(function (r) { if (r.block && r.block.at) drawBlock(layer, r); });
  }

  function blocks(p) {
    return p.rels.filter(function (r) { return r.block && r.block.at; }).map(function (r) { return r.block.at; });
  }

  U.diagram({
    type: 'uml-communication-diagram',
    title: 'UML communication diagram',
    notices: {
      failed: 'the lifelines are arranged in a grid.',
      unavailable: 'the lifelines are arranged by box in a grid and the links are simple paths.'
    },
    start: function (model, geometry) {
      G = geometry;
      messages = collect(model);
      registerOptions(messages);
      return { detail: DETAILS.indexOf(A.view.detail) >= 0 ? A.view.detail : 'all', replies: A.view.replies !== false };
    },
    prepare: function (model) { return prepare(model, messages); },
    measure: function (p, view) {
      p.nodes.forEach(function (n) { if (n.kind === 'actor') U.sizeActorNode(n, 't-label'); else U.sizeNode(n); });
      p.rels.forEach(function (r) {
        if (view.detail !== 'links') { r.block = buildBlock(r, view); r.labels.center = r.block; }
      });
      U.reserveLoops(p, function (r) { return r.block ? r.block.w + gap() : 0; });
    },
    fit: fitActorEnds,
    place: placeAll,
    layers: [{ cls: 'zones', draw: U.drawZones }, { cls: 'edges', draw: drawEdges }, { cls: 'lifelines', draw: drawLifelines },
      { cls: 'messages', draw: drawMessages }],
    extent: blocks,
    node: function (n) {
      var kind = n.kind === 'actor' ? 'Actor ' : 'Lifeline ';
      return { id: n.name, ref: n.id, label: kind + n.title, aria: kind + n.title + ': pin its highlight' };
    },
    link: function (r) { return { label: r.from.title + ' is linked to ' + r.to.title, els: linkEls(r) }; },
    highlight: highlightMessages,
    counts: buildCounts,
    legend: buildLegend,
    table: buildDetails
  });
})();
