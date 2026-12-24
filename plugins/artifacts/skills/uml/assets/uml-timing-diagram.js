/* UML timing diagram renderer: draws the geometry of uml-timing-diagram-layout.js as one lane per
   lifeline over a shared time axis. A state lifeline is a step line over its state rows (the state names
   at the left), a value lifeline a lane of segments that cross at each change; the head of a lifeline is
   the shared header-band node. Messages are connectors with the sequence diagram's ends (the filled head
   for a synchronous one, the open arrowhead for an asynchronous one, the dashed variant with the open
   arrowhead for a reply), numbered in time order; a duration constraint is a dimension line with an open
   arrowhead at each end, a time constraint a mark on the lifeline, and a violated one takes the mark
   color and says so in its label. Groups are zones. With the highlighting (a lifeline, a state change, a
   message, a constraint), the view options, the legend, the counts line and the messages table.
   Registered with the page core under the type "uml-timing-diagram"; the notation shared with the other
   UML types is in shared/uml/ (loaded before this file). No style value lives here: roles come from
   page.css classes and the shared primitives, sizes derive from the theme's geometry tokens. */
(function () {
  'use strict';
  var A = window.Artifact;
  var U = A.uml, T = A.timing;
  var HM = A.headerMetrics;
  var plural = U.plural;

  var KIND_LEGEND = {
    sync: 'Synchronous message: the sender waits for the reply',
    async: 'Asynchronous message: the sender does not wait',
    reply: 'Reply to a synchronous message'
  };
  var DETAILS = ['all', 'used', 'names'];

  /* ---------- view ---------- */

  function registerOptions(model) {
    var hasState = model.lifelines.some(function (l) { return l.kind === 'state'; });
    A.viewOptions([
      { id: 'detail', type: 'choice', label: 'Detail', value: 'all', hidden: !hasState, options: [
        { value: 'all', label: 'All details', key: '1' },
        { value: 'used', label: 'Used states only', key: '2' },
        { value: 'names', label: 'Names only', key: '3' }] },
      { id: 'constraints', type: 'switch', label: 'Constraints', value: true, key: 'c', hidden: !(model.constraints || []).length }
    ]);
  }

  /* ---------- shapes ---------- */

  function pathOf(points) { return points.map(function (p, i) { return (i ? 'L' : 'M') + p.x + ' ' + p.y; }).join(''); }

  /* the open arrowhead at the end `pt` of a line that runs along `dir` (into the line): the notation
     role, or, for a violated constraint, the connector's mark variant */
  function openEnd(g, pt, dir, marked) {
    if (!marked) { U.endShape(g, pt, dir, 'arrow'); return; }
    var G = U.G, nx = -dir.y, ny = dir.x, d = [];
    [-G.half, G.half].forEach(function (s) {
      d.push('M' + pt.x + ' ' + pt.y + 'L' + (pt.x + dir.x * G.unit + nx * s) + ' ' + (pt.y + dir.y * G.unit + ny * s));
    });
    g.appendChild(A.el('path', { 'class': 'edge mark', d: d.join('') }));
  }

  function hexPoints(x0, x1, top, bottom, chev) {
    var c = Math.min(chev, (x1 - x0) / 2), mid = (top + bottom) / 2;
    return [[x0, mid], [x0 + c, top], [x1 - c, top], [x1, mid], [x1 - c, bottom], [x0 + c, bottom]].map(function (p) { return p.join(','); }).join(' ');
  }

  /* the text of a label block, the first line led by its number when it has one */
  function labelEls(box, num, u) {
    var els = [];
    box.lines.forEach(function (line, i) {
      var kids = [];
      if (i === 0 && num !== undefined) kids.push(A.el('tspan', { 'class': 't-data' }, [String(num)]));
      kids.push(A.el('tspan', i === 0 && num !== undefined ? { dx: u * 0.5 } : {}, [line]));
      els.push(A.el('text', { 'class': 'edge-label', x: box.x, y: box.y + (i + 0.5) * (box.h / box.lines.length), 'text-anchor': 'start',
        'dominant-baseline': 'central' }, kids));
    });
    return els;
  }

  function drawHead(l, M) {
    var h = l.head;
    var g = A.headerNode({ x: h.x, y: h.y, width: h.w, rows: h.rows, group: l.group, title: l.name, ungrouped: l.ungrouped, bandChips: h.chips });
    if (h.rows) g.rowEls[0].appendChild(A.text(h.x + HM.padX, A.headerRowCenter(h.y, 0), l.ll.type, 't-data', { 'text-anchor': 'start' }));
    g.classList.remove('node-group'); /* the lifeline's own group is the node; the head is part of it */
    return g;
  }

  /* the state step line and the segments of a value lane, in the lane's group */
  function drawLane(out, l) {
    var M = out.M, u = M.u, g = A.el('g', { 'class': 'node-group lane ' + A.groupClass(l.group) });
    var w = out.plotX1 - out.plotX0;
    g.appendChild(A.el('rect', { 'class': 'frame', x: out.plotX0, y: l.top, width: w, height: l.h }));
    if (!l.valueLike) {
      for (var r = 1; r < l.stateRows.length; r++) {
        var sy = l.rowsTop + r * M.rowH;
        g.appendChild(A.el('line', { 'class': 'row-sep', x1: out.plotX0, x2: out.plotX1, y1: sy, y2: sy }));
      }
      l.stateRows.forEach(function (row) { g.appendChild(A.text(out.namesX, row.y, row.name, 't-label', { 'text-anchor': 'end' })); });
      var pts = [];
      l.segs.forEach(function (s, j) {
        var yy = l.stateRows[s.e.row].y;
        if (j === 0) pts.push({ x: s.x0, y: yy }); else pts.push({ x: s.x0, y: pts[pts.length - 1].y }, { x: s.x0, y: yy });
        if (j === l.segs.length - 1) pts.push({ x: s.x1, y: yy });
      });
      g.appendChild(A.el('path', { 'class': 'node-outline', d: pathOf(pts), fill: 'none' }));
    } else {
      l.segs.forEach(function (s) {
        var p = hexPoints(s.x0, s.x1, l.bodyTop, l.bodyBottom, M.chev), room = s.x1 - s.x0 - 2 * Math.min(M.chev, (s.x1 - s.x0) / 2) - u;
        var seg = A.el('g', {}, [A.el('polygon', { 'class': 'node', points: p }), A.el('polygon', { 'class': 'node-outline', points: p })]);
        var shown = room > 0 ? T.fit(s.e.text, 't-label', room) : '';
        if (shown) seg.appendChild(A.text((s.x0 + s.x1) / 2, (l.bodyTop + l.bodyBottom) / 2 + 0.5, shown, 't-label', { 'text-anchor': 'middle' }));
        if (shown !== s.e.text) seg.appendChild(A.el('title', {}, [s.e.text]));
        g.appendChild(seg);
      });
    }
    g.appendChild(drawHead(l, M));
    return g;
  }

  /* a state change as an element of its own, for the highlight and for a comment */
  function drawChange(out, l, s) {
    var M = out.M, g = A.el('g', { 'class': 'node-group change ' + A.groupClass(l.group) }), x = s.x0, d;
    if (!l.valueLike) {
      var yy = l.stateRows[s.e.row].y, prev = s.j ? l.stateRows[l.segs[s.j - 1].e.row].y : yy;
      d = 'M' + x + ' ' + prev + 'V' + yy;
    } else {
      var c = Math.min(M.chev, (s.x1 - s.x0) / 2);
      d = s.j ? 'M' + (x - c) + ' ' + l.bodyTop + 'L' + x + ' ' + (l.bodyTop + l.bodyBottom) / 2 + 'L' + (x - c) + ' ' + l.bodyBottom +
        'M' + (x + c) + ' ' + l.bodyTop + 'L' + x + ' ' + (l.bodyTop + l.bodyBottom) / 2 + 'L' + (x + c) + ' ' + l.bodyBottom : 'M' + x + ' ' + l.bodyTop + 'V' + l.bodyBottom;
    }
    g.appendChild(A.el('path', { 'class': 'node-outline', d: d, fill: 'none' }));
    g.appendChild(A.el('path', { 'class': 'edge-hit', d: 'M' + x + ' ' + l.top + 'V' + l.bottom }));
    return g;
  }

  /* ---------- samples for the legend ---------- */

  function sample(children) { return U.sampleSvg(U.G.sampleW, U.G.sampleH, children); }

  function stateSample() {
    var G = U.G, w = G.sampleW, h = G.sampleH, a = h * 0.75, b = h * 0.25, x = w * 0.45;
    return sample([A.el('path', { 'class': 'node-outline', fill: 'none', d: 'M0 ' + a + 'H' + x + 'V' + b + 'H' + w })]);
  }

  function valueSample() {
    var G = U.G, w = G.sampleW, h = G.sampleH, s = A.px('--stroke'), p = hexPoints(s, w / 2, s, h - s, G.unit * 0.6), q = hexPoints(w / 2, w - s, s, h - s, G.unit * 0.6);
    return sample([A.el('polygon', { 'class': 'node', points: p }), A.el('polygon', { 'class': 'node', points: q })]);
  }

  function msgSample(kind) {
    var G = U.G, w = G.sampleW, cy = G.sampleH / 2, g = A.edgePath([{ x: 0, y: cy }, { x: w, y: cy }], { dashed: kind === 'reply', head: kind === 'sync' });
    if (kind !== 'sync') U.endShape(g, { x: w, y: cy }, { x: -1, y: 0 }, 'arrow');
    return sample([g]);
  }

  function durationSample(marked) {
    var G = U.G, w = G.sampleW, h = G.sampleH, cy = h / 2, g = A.el('g'), s = A.px('--stroke');
    g.appendChild(A.el('line', { 'class': marked ? 'edge mark' : 'notation', x1: s, y1: cy, x2: w - s, y2: cy }));
    openEnd(g, { x: s, y: cy }, { x: 1, y: 0 }, marked);
    openEnd(g, { x: w - s, y: cy }, { x: -1, y: 0 }, marked);
    [s, w - s].forEach(function (x) { g.appendChild(A.el('line', { 'class': 'notation', x1: x, y1: cy - G.unit, x2: x, y2: h })); });
    return sample([g]);
  }

  function timeSample() {
    var G = U.G, w = G.sampleW, h = G.sampleH, u = G.unit;
    return sample([A.el('path', { 'class': 'notation', d: 'M' + (w / 2 - u) + ' ' + u * 0.5 + 'H' + (w / 2 + u) + 'M' + w / 2 + ' ' + u * 0.5 + 'V' + h })]);
  }

  /* ---------- the cards under the drawing ---------- */

  function buildLegend(out, model, used) {
    var G = U.G;
    var nodes = [], msgs = [], groups = [], marks = [];
    if (used.state) nodes.push({ sample: stateSample(), text: 'State lifeline: a line that steps between its states' });
    if (used.value) nodes.push({ sample: valueSample(), text: 'Value lifeline: a lane that crosses at each change of value' });
    ['sync', 'async', 'reply'].forEach(function (k) { if (used.kinds[k]) msgs.push({ sample: msgSample(k), text: KIND_LEGEND[k] }); });
    if (used.duration) marks.push({ sample: durationSample(false), text: 'Duration constraint: the time between two changes' });
    if (used.time) marks.push({ sample: timeSample(), text: 'Time constraint: the time of a change' });
    if (used.violated) marks.push({ sample: durationSample(true), text: 'Violated constraint: the label says so' });
    var chipW = 0;
    used.stereo.forEach(function (l) { chipW = Math.max(chipW, A.chipWidth(l)); });
    used.stereo.forEach(function (l) { marks.push({ sample: U.chipSample(l, chipW), text: 'Stereotype' }); });
    (model.groups || []).forEach(function (g, i) { if (used.groups[g.id]) groups.push({ sample: U.swatch(i + 1, false), text: g.label || g.id }); });
    if (used.outside) groups.push({ sample: U.swatch(0, true), text: 'A lifeline outside every group' });
    A.legend([{ title: 'Nodes', items: nodes }, { title: 'Messages', items: msgs }, { title: 'Groups', items: groups }, { title: 'Marks', items: marks }]);
    return G;
  }

  function buildCounts(out, model, used) {
    var states = out.lanes.filter(function (l) { return l.kind === 'state'; }).length, values = out.lanes.length - states, parts = [];
    var groups = Object.keys(used.groups).length;
    if (groups) parts.push(plural(groups, 'group'));
    parts.push(plural(out.lanes.length, 'lifeline') + ' (' + [states ? states + ' state' : '', values ? values + ' value' : ''].filter(Boolean).join(', ') + ')');
    parts.push(plural(out.messages.length, 'message'));
    if (out.constraints.length) parts.push(plural(out.constraints.length, 'constraint'));
    A.setMeta(parts.join(' \u00b7 '));
  }

  /* ---------- entry point ---------- */

  A.register('uml-timing-diagram', function (model, mount) {
    U.geometry();
    registerOptions(model);
    var view = { detail: DETAILS.indexOf(A.view.detail) >= 0 ? A.view.detail : 'all', constraints: A.view.constraints !== false };
    var out = T.layout(model, view), M = out.M, u = M.u, S = out.S, clock = out.P.clock;
    U.last = out; /* the laid-out drawing, for the structural checks of the tests */

    var layers = ['zones', 'grid', 'lanes', 'changes', 'links'].map(function (n) { return A.el('g', { 'class': n }); });
    var L = { zones: layers[0], grid: layers[1], lanes: layers[2], changes: layers[3], links: layers[4] };
    var used = { state: false, value: false, kinds: Object.create(null), duration: false, time: false, violated: false, stereo: [], stereoSeen: Object.create(null), groups: {}, outside: false };
    var rows = [], hooks = [];

    out.zones.forEach(function (z) {
      L.zones.appendChild(A.zone({ x: z.x, y: z.y, width: z.w, height: z.h, group: z.group, label: z.label }));
      used.groups[z.id] = true;
    });

    /* the axis, and a gridline at each tick through every lane */
    var ax = A.el('g', { 'class': 'axis' });
    ax.appendChild(A.el('line', { 'class': 'notation', x1: out.plotX0, x2: out.plotX1, y1: out.axisY, y2: out.axisY }));
    S.ticks.forEach(function (t) {
      var x = out.X(S.byOrder ? t.v : t.v);
      L.grid.appendChild(A.el('line', { 'class': 'row-sep', x1: x, x2: x, y1: out.top, y2: out.axisY }));
      ax.appendChild(A.el('line', { 'class': 'notation', x1: x, x2: x, y1: out.axisY, y2: out.axisY + M.tickLen }));
      ax.appendChild(A.text(x, out.axisY + M.tickLen + M.lh / 2, t.text, 't-data', { 'text-anchor': 'middle' }));
    });
    var title = S.byOrder ? 'time' : 'time' + (clock.unit ? ' (' + clock.unit + ')' : '');
    var half = S.ticks.length ? A.textWidth(S.ticks[0].text, 't-data') / 2 : 0;
    ax.appendChild(A.text(out.headX, out.axisY + M.tickLen + M.lh / 2,
      T.fit(title, 't-data', out.plotX0 - half - 2 * u - out.headX), 't-data', { 'text-anchor': 'start' }));
    L.grid.appendChild(ax);

    /* the lanes */
    out.lanes.forEach(function (l) {
      var g = drawLane(out, l), id = 'l:' + l.index;
      L.lanes.appendChild(g);
      if (l.valueLike) used.value = true; else used.state = true;
      if (l.ungrouped) used.outside = true;
      l.head.chips.forEach(function (c) { if (!used.stereoSeen[c.label]) { used.stereoSeen[c.label] = true; used.stereo.push(c.label); } });
      l.segs.forEach(function (s) {
        var cg = drawChange(out, l, s), cid = 'c:' + l.index + ':' + s.j;
        L.changes.appendChild(cg);
        hooks.push(function () {
          A.hl.node(cid, cg, { ref: l.name + '@' + s.e.at, title: s.j ? l.name + ' changes to ' + s.e.text + ' at ' + clock.text(s.e.at) : l.name + ' starts as ' + s.e.text + ' at ' + clock.text(s.e.at) });
        });
      });
      hooks.push(function () {
        A.hl.node(id, g, { label: (l.kind === 'state' ? 'State lifeline ' : 'Value lifeline ') + l.name + ': pin its highlight', ring: g.querySelector('.hnode'), ref: l.name, title: 'Lifeline ' + l.name });
      });
    });

    /* messages, with hops where one's run crosses another's */
    var sets = A.hops(out.messages.map(function (x) { return x.pts; }));
    var seq = 0;
    out.messages.forEach(function (x, i) {
      var m = x.m, pts = x.pts, n = pts.length, id = 'm' + (seq++);
      var g = A.edgePath(pts, { dashed: m.kind === 'reply', head: m.kind === 'sync', hops: sets[i] });
      if (m.kind !== 'sync') U.endShape(g, pts[n - 1], U.unitVector(pts[n - 1], pts[n - 2]), 'arrow');
      var labels = labelEls(x.box, x.num, u);
      used.kinds[m.kind] = true;
      L.links.appendChild(g);
      labels.forEach(function (e) { L.links.appendChild(e); });
      var when = clock.text(m.at) + (m.toAt !== undefined && m.toAt !== m.at ? ' to ' + clock.text(m.toAt) : '');
      hooks.push(function () {
        A.hl.link(id, 'l:' + x.a.index, 'l:' + x.b.index, { els: [g].concat(labels), focusable: true,
          label: 'Message ' + x.num + ': ' + m.from + ' to ' + m.to + ', ' + m.message + ', at ' + when,
          ref: m.from + '->' + m.to + '@' + m.at + ' ' + m.message, title: 'Message ' + x.num + ' ' + m.message });
      });
      rows.push({ link: id, cells: [A.h('span', 'cell-data', String(x.num)), m.from, A.h('span', '', [A.h('span', 'pill' + (m.kind === 'reply' ? ' dashed' : ''), m.kind)]), m.to, m.message, A.h('span', 'cell-data', when), ''] });
    });

    /* constraints */
    out.constraints.forEach(function (x, i) {
      var c = x.c, id = 'k' + i, g = A.el('g', { 'class': 'edge-group' }), mark = !!c.violated, y = x.line;
      if (x.t2 !== null) {
        var pad = x.narrow ? u * 2 : 0, line = 'M' + (x.xa - pad) + ' ' + y + 'H' + (x.xb + pad);
        g.appendChild(A.el('path', { 'class': 'edge' + (mark ? ' mark' : ''), d: line }));
        g.appendChild(A.el('path', { 'class': 'edge-hit', d: line }));
        openEnd(g, { x: x.xa, y: y }, { x: x.narrow ? -1 : 1, y: 0 }, mark);
        openEnd(g, { x: x.xb, y: y }, { x: x.narrow ? 1 : -1, y: 0 }, mark);
        g.appendChild(A.el('path', { 'class': 'notation', d: 'M' + x.xa + ' ' + (y - u * 0.5) + 'V' + x.ys[0] + 'M' + x.xb + ' ' + (y - u * 0.5) + 'V' + x.ys[1] }));
        used.duration = true;
      } else {
        g.appendChild(A.el('path', { 'class': 'notation', d: 'M' + (x.xa - u) + ' ' + y + 'H' + (x.xa + u) + 'M' + x.xa + ' ' + y + 'V' + x.ys[0] }));
        g.appendChild(A.el('path', { 'class': 'edge-hit', d: 'M' + x.xa + ' ' + y + 'V' + x.ys[0] }));
        used.time = true;
      }
      if (mark) used.violated = true;
      var labels = labelEls(x.box, undefined, u);
      L.links.appendChild(g);
      labels.forEach(function (e) { L.links.appendChild(e); });
      var span = x.t2 !== null ? clock.text(c.from) + ' to ' + clock.text(c.to) : clock.text(c.at), lane = 'l:' + x.lane.index;
      hooks.push(function () {
        A.hl.link(id, lane, lane, { els: [g].concat(labels), focusable: true,
          label: (c.kind === 'duration' ? 'Duration' : 'Time') + ' constraint ' + c.label + ' on ' + c.lifeline + ', ' + span + (mark ? ', violated' : ''),
          ref: c.lifeline + ' ' + c.kind + ' ' + c.label, title: (c.kind === 'duration' ? 'Duration' : 'Time') + ' constraint ' + c.label });
      });
      rows.push({ link: id, cells: ['', c.lifeline, A.h('span', '', [A.h('span', 'pill', c.kind + ' constraint')]), c.lifeline, c.label, A.h('span', 'cell-data', span), mark ? 'violated' : ''] });
    });

    var w = out.width, h = out.height;
    var svg = A.el('svg', { xmlns: 'http://www.w3.org/2000/svg', width: w, height: h, viewBox: '0 0 ' + w + ' ' + h, role: 'img',
      'aria-label': model.title + ': UML timing diagram' }, [L.zones, L.grid, L.lanes, L.changes, L.links]);
    mount.appendChild(svg);
    A.hl.bind(svg);
    hooks.forEach(function (f) { f(); });

    buildCounts(out, model, used);
    buildLegend(out, model, used);
    var hasCon = out.constraints.length > 0, hasMsg = out.messages.length > 0;
    A.details({ title: hasMsg && hasCon ? 'Messages and constraints' : hasCon ? 'Constraints' : 'Messages',
      columns: ['No.', 'From', 'Kind', 'To', 'Label', 'At', 'Status'], rows: rows });
  });
})();
