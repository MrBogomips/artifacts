/* UML interaction overview diagram renderer: draws an interaction overview model as a flow of control
   (the control glyphs of the shared flow notation: initial, final, flow final, decision, merge, fork, join)
   whose nodes are interactions: an interaction use as a frame with the tag `ref` and the name of the
   interaction it refers to, an inline interaction as a frame with the tag `sd`, its participants' heads,
   dashed lifelines and its messages with the sequence diagram's ends (the filled head for a synchronous
   message, the open arrowhead for an asynchronous one, the dashed variant with the open arrowhead for a
   reply); the flows carry guards. Registered with the page core under the type
   "uml-interaction-overview-diagram"; the layout and the notation it shares with the other UML types are
   in shared/uml/ (uml-layout.js, uml-notation.js, uml-flow.js and the driver uml-diagram.js, loaded
   before this file). An inline interaction is laid out here, small, by columns and rows with no
   library (at most eight messages, six participants: the validator asks for a `ref` beyond that). The
   page offers three levels of detail (view option), each of which draws the diagram again. No style value
   lives here: roles come from page.css classes and the shared primitives, sizes derive from the theme's
   geometry tokens. */
(function () {
  'use strict';
  var A = window.Artifact;
  var U = A.uml, F = U.flow;

  var HM = A.headerMetrics;
  var G = null;
  var plural = U.plural;

  var DETAILS = ['all', 'collapsed', 'names'];
  var KIND_WORDS = { sync: 'synchronous message', async: 'asynchronous message', reply: 'reply' };

  /* ---------- model preparation ---------- */

  function lineHeight() { return Math.round(G.unit * 1.75); }

  function prepare(model, view) {
    var byId = Object.create(null), nodes = [];
    model.nodes.forEach(function (s) {
      var kind = s.kind, pseudo = F.isGlyph(kind);
      var n = { name: s.id, title: s.name || F.WORDS[kind] || kind, kind: kind, src: s, group: 0, ungrouped: false, chips: [], zone: null,
        padTop: 0, padR: 0, generic: 0, loop: null, pseudo: pseudo, degree: 0, rows: [], rowHeights: [], rules: [],
        inline: kind === 'interaction' && view.detail === 'all' };
      nodes.push(n); byId[s.id] = n;
    });
    var rels = (model.flows || []).map(function (f, i) {
      var text = view.detail === 'names' ? '' : F.flowText(f);
      var r = { id: 'r' + i, src: f, kind: 'control', from: byId[f.from], to: byId[f.to], self: false, dashed: false,
        labels: { from: null, to: null, center: text ? U.plainLabel(text) : null } };
      F.flowEnds(r);
      return r;
    });
    rels.forEach(function (r) { [r.from, r.to].forEach(function (e) { if (F.isBar(e.kind)) e.degree += 1; }); });
    return { elkOptions: F.ELK_OPTIONS, labelsInside: true, nodes: nodes, rels: rels, zones: [], zoneById: Object.create(null), byId: byId };
  }

  /* ---------- measuring ---------- */

  function tagWidth(text) { return Math.ceil(A.textWidth(text, 't-frame') + G.unit * 2.5); }
  function tagHeight() { return Math.round(G.unit * 2.5); }

  /* a frame that holds only a name: an interaction use, or an inline interaction collapsed */
  function measureFrame(n) {
    var u = G.unit, tag = n.kind === 'ref' ? 'ref' : 'sd';
    n.tagText = tag; n.tagW = tagWidth(tag);
    n.w = Math.ceil(Math.max(u * 10, A.textWidth(n.title, 't-label') + 4 * u, n.tagW + 2 * u));
    n.h = Math.round(u * 6);
  }

  function messageLabel(m, i) { return String(i + 1) + ' ' + m.label; }

  /* An inline interaction: participants left to right in the order the model lists them, the gaps wide
     enough for the labels of the messages that span them; messages one row each, top to bottom. */
  function measureInline(n) {
    var u = G.unit, lh = lineHeight(), parts = n.src.participants, msgs = n.src.messages, pad = Math.round(u * 1.5);
    var index = Object.create(null), heads = [], gaps = [];
    parts.forEach(function (pt, i) { index[pt.id] = i; heads.push(Math.max(Math.round(u * 8), A.headerNodeMinWidth(pt.name, []))); });
    for (var k = 0; k + 1 < parts.length; k++) gaps.push(Math.round((heads[k] + heads[k + 1]) / 2 + u * 1.5));
    var spans = msgs.map(function (m, i) {
      var a = Math.min(index[m.from], index[m.to]), b = Math.max(index[m.from], index[m.to]);
      return { a: a, b: b, need: Math.ceil(A.textWidth(messageLabel(m, i), 'edge-label') + 3 * u) };
    }).sort(function (x, y) { return (x.b - x.a) - (y.b - y.a); });
    spans.forEach(function (s) {
      var have = 0, j;
      for (j = s.a; j < s.b; j++) have += gaps[j];
      if (have < s.need) for (j = s.a; j < s.b; j++) gaps[j] += (s.need - have) / (s.b - s.a);
    });
    n.cx = [pad + heads[0] / 2];
    for (k = 0; k + 1 < parts.length; k++) n.cx.push(n.cx[k] + gaps[k]);
    n.heads = heads; n.index = index;
    n.tagText = 'sd ' + n.title; n.tagW = tagWidth(n.tagText);
    n.w = Math.ceil(Math.max(n.cx[n.cx.length - 1] + heads[heads.length - 1] / 2 + pad, n.tagW + 2 * u));
    n.rowH = lh + Math.round(u * 2);
    n.headTop = tagHeight() + Math.round(u);
    n.firstRow = n.headTop + HM.band + Math.round(u * 1.5);
    n.h = Math.ceil(n.firstRow + msgs.length * n.rowH);
    n.lh = lh;
  }

  function measure(p) {
    p.nodes.forEach(function (n) {
      if (n.pseudo) F.size(n);
      else if (n.kind === 'interaction' && n.inline) measureInline(n);
      else measureFrame(n);
    });
  }

  /* ---------- drawing ---------- */

  function pentagon(x, y, w, h) {
    var c = G.unit;
    return [[x, y], [x + w, y], [x + w, y + h - c], [x + w - c, y + h], [x, y + h]].map(function (q) { return q.join(','); }).join(' ');
  }

  function tagEl(x, y, w, text) {
    var h = tagHeight();
    return A.el('g', {}, [A.el('polygon', { 'class': 'frame-tag', points: pentagon(x, y, w, h) }),
      A.text(x + G.unit, y + h / 2 + 0.5, text, 't-frame', { 'text-anchor': 'start' })]);
  }

  function drawFrame(layer, n) {
    var g = A.el('g', { 'class': 'node-group frame-node ' + A.groupClass(n.group) });
    g.appendChild(A.el('rect', { 'class': 'row-bg', x: n.x, y: n.y, width: n.w, height: n.h }));
    g.appendChild(A.el('rect', { 'class': 'frame' + (n.kind === 'ref' ? ' ref' : ''), x: n.x, y: n.y, width: n.w, height: n.h }));
    g.appendChild(tagEl(n.x, n.y, n.tagW, n.tagText));
    g.appendChild(A.text(n.x + n.w / 2, n.y + n.h / 2 + tagHeight() / 2 + 0.5, n.title, 't-label', { 'text-anchor': 'middle' }));
    layer.appendChild(g);
    n.el = g;
  }

  function drawMessage(g, n, m, i) {
    var a = n.cx[n.index[m.from]] + n.x, b = n.cx[n.index[m.to]] + n.x, y = n.y + n.firstRow + i * n.rowH + n.rowH / 2;
    var pts = [{ x: a, y: y }, { x: b, y: y }], kind = m.kind || 'sync';
    var e = A.edgePath(pts, { dashed: kind === 'reply', head: kind === 'sync' });
    if (kind !== 'sync') U.endShape(e, pts[1], { x: a < b ? -1 : 1, y: 0 }, 'arrow');
    g.appendChild(e);
    var cx = (a + b) / 2;
    g.appendChild(A.el('text', { 'class': 'edge-label', x: cx, y: y - G.unit * 0.25 - lineHeight() / 2, 'text-anchor': 'middle', 'dominant-baseline': 'central' },
      [A.el('tspan', { 'class': 't-data' }, [String(i + 1)]), A.el('tspan', { dx: G.unit * 0.5 }, [m.label])]));
  }

  function drawInline(layer, n) {
    var g = A.el('g', { 'class': 'node-group frame-node ' + A.groupClass(n.group) });
    g.appendChild(A.el('rect', { 'class': 'row-bg', x: n.x, y: n.y, width: n.w, height: n.h }));
    g.appendChild(A.el('rect', { 'class': 'frame', x: n.x, y: n.y, width: n.w, height: n.h }));
    g.appendChild(tagEl(n.x, n.y, n.tagW, n.tagText));
    var bottom = n.y + n.firstRow + n.src.messages.length * n.rowH - n.rowH / 3;
    n.src.participants.forEach(function (pt, i) {
      var cx = n.x + n.cx[i];
      g.appendChild(A.el('line', { 'class': 'lifeline', x1: cx, x2: cx, y1: n.y + n.headTop + HM.band, y2: bottom }));
    });
    n.src.participants.forEach(function (pt, i) {
      var head = A.headerNode({ x: n.x + n.cx[i] - n.heads[i] / 2, y: n.y + n.headTop, width: n.heads[i], rows: 0, group: n.group, title: pt.name, bandChips: [] });
      head.classList.remove('node-group');
      g.appendChild(head);
    });
    n.src.messages.forEach(function (m, i) { drawMessage(g, n, m, i); });
    layer.appendChild(g);
    n.el = g;
  }

  function drawElements(layer, p) {
    p.nodes.forEach(function (n) {
      if (n.pseudo) F.drawGlyph(layer, n); else if (n.inline) drawInline(layer, n); else drawFrame(layer, n);
    });
  }

  function drawEdges(layer, p) { p.rels.forEach(function (r) { r.linked = U.drawConnector(layer, r); }); }

  /* ---------- the cards under the drawing ---------- */

  var sampleSvg = U.sampleSvg;

  function neutral(svg) { svg.setAttribute('class', 'g-neutral'); return svg; }

  function frameSample(tag, filled) {
    var w = Math.round(G.unit * 4.5), h = G.sampleH, s = A.px('--stroke'), th = Math.round(h * 0.45), tw = Math.round(w * 0.5), c = Math.round(G.unit * 0.5);
    var pts = [[s, s], [s + tw, s], [s + tw, s + th - c], [s + tw - c, s + th], [s, s + th]].map(function (q) { return q.join(','); }).join(' ');
    return sampleSvg(w, h, [A.el('rect', { 'class': 'frame' + (filled ? ' ref' : ''), x: s, y: s, width: w - 2 * s, height: h - 2 * s }),
      A.el('polygon', { 'class': 'frame-tag', points: pts })]);
  }

  function messageSample(kind) {
    var w = G.sampleW, h = G.sampleH, pts = [{ x: 0, y: h / 2 }, { x: w, y: h / 2 }];
    var e = A.edgePath(pts, { dashed: kind === 'reply', head: kind === 'sync' });
    if (kind !== 'sync') U.endShape(e, pts[1], { x: -1, y: 0 }, 'arrow');
    return sampleSvg(w, h, [e]);
  }

  var MESSAGE_LEGEND = { sync: 'Synchronous message: the sender waits for the answer', async: 'Asynchronous message: the sender goes on',
    reply: 'Reply: the answer to a synchronous message' };

  function buildLegend(p, view) {
    var nodes = [], rel = [], marks = [], seen = Object.create(null), kinds = Object.create(null), guard = false, k;
    p.nodes.forEach(function (n) {
      if (n.pseudo) { seen[n.kind] = true; return; }
      seen[n.inline ? 'inline' : n.kind === 'interaction' ? 'collapsed' : n.kind] = true;
      if (n.inline) n.src.messages.forEach(function (m) { kinds[m.kind || 'sync'] = true; });
    });
    if (seen.ref) nodes.push({ sample: neutral(frameSample('ref', true)), text: 'An interaction use (ref): the interaction it names, drawn elsewhere' });
    if (seen.inline) nodes.push({ sample: neutral(frameSample('sd', false)), text: 'An interaction (sd), drawn in place: its participants and messages' });
    if (seen.collapsed) nodes.push({ sample: neutral(frameSample('sd', true)), text: 'An interaction (sd), shown by its name' });
    ['initial', 'final', 'flowFinal', 'decision', 'merge', 'fork', 'join'].forEach(function (g) { if (seen[g]) nodes.push({ sample: F.sample(g), text: F.LEGEND[g] }); });
    rel.push({ sample: U.lineSample('arrow', false), text: 'Flow: when the first interaction ends, the next one begins' });
    ['sync', 'async', 'reply'].forEach(function (m) { if (kinds[m]) rel.push({ sample: messageSample(m), text: MESSAGE_LEGEND[m] }); });
    p.rels.forEach(function (r) { if (r.src.guard) guard = true; });
    if (guard && view.detail !== 'names') marks.push({ sample: U.textSample(Math.ceil(A.textWidth('[guard]', 'edge-label')) + 2, '[guard]', 'edge-label'), text: 'A guard: the flow is taken when it holds' });
    return [{ title: 'Nodes', items: nodes }, { title: 'Relationships', items: rel }, { title: 'Marks', items: marks }];
  }

  function buildDetails(p) {
    var rows = p.rels.map(function (r) {
      return { link: r.id, cells: [A.h('span', 'cell-data', r.from.title), A.h('span', 'pill', 'flow'), A.h('span', 'cell-data', r.to.title),
        r.src.guard ? '[' + r.src.guard + ']' : ''] };
    });
    return { title: 'Flows', columns: ['From', 'Kind', 'To', 'Guard'], rows: rows };
  }

  function buildCounts(p) {
    var frames = p.nodes.filter(function (n) { return !n.pseudo; }), inline = frames.filter(function (n) { return n.kind === 'interaction'; }).length;
    var parts = [plural(frames.length, 'interaction') + (inline ? ' (' + inline + ' in place)' : '')];
    var ctrl = p.nodes.length - frames.length;
    if (ctrl) parts.push(plural(ctrl, 'control node'));
    parts.push(plural(p.rels.length, 'flow'));
    return parts;
  }

  function registerOptions(model) {
    var inline = (model.nodes || []).some(function (n) { return n.kind === 'interaction'; });
    A.viewOptions([
      { id: 'detail', type: 'choice', label: 'Detail', value: 'all', options: [
        { value: 'all', label: 'All details', key: '1' },
        { value: 'collapsed', label: 'Interactions collapsed', key: '2' },
        { value: 'names', label: 'Names only', key: '3' }] }
    ]);
    return inline;
  }

  /* ---------- the page ---------- */

  U.diagram({
    type: 'uml-interaction-overview-diagram',
    title: 'UML interaction overview diagram',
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
    grid: F.layoutLayers,
    around: function (p, run) {
      if (typeof window.ELK !== 'function') return run(p);
      return U.bestDirection(p, function (q) { F.orient(q, q.direction); return run(q); });
    },
    fit: function (p) { F.diamondCorners(p); F.fitEnds(p); F.straighten(p); F.separateRuns(p); },
    layers: [{ cls: 'edges', draw: drawEdges }, { cls: 'elements', draw: drawElements }],
    node: function (n) {
      var word = n.pseudo ? '' : n.kind === 'ref' ? 'Interaction use ' : 'Interaction ';
      return { id: n.name, ref: n.name, label: n.pseudo ? n.title : word + n.title, aria: (n.pseudo ? n.title : word + n.title) + ': pin its highlight' };
    },
    link: function (r) { return { label: r.from.title + ' flows to ' + r.to.title + (r.src.guard ? ' when ' + r.src.guard : '') }; },
    counts: buildCounts,
    legend: buildLegend,
    table: buildDetails
  });
})();
