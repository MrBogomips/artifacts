/* UML sequence diagram renderer: draws the geometry of uml-sequence-diagram-layout.js as participant
   heads (the shared header-band node, or an actor figure) over dashed lifelines with activation bars, the
   boxes as zones, messages as connectors with UML ends (numbered), found and lost messages with their
   dot, create and destroy, combined fragments, interaction uses and the `sd` frame as frames with a
   pentagon tag, notes and state invariants; with the head strip, the highlighting (a participant, a
   message, a `ref` and the frame it names), the replies and notes switches, the legend, the counts line
   and the messages table.
   Registered with the page core under the type "uml-sequence-diagram"; the notation shared with the other
   UML types is in shared/uml/ (loaded before this file). No style value lives here: roles come from
   page.css classes and the shared primitives, sizes derive from the theme's geometry tokens. */
(function () {
  'use strict';
  var A = window.Artifact;
  var U = A.uml, S = A.seq;
  var HM = A.headerMetrics, CM = A.chipMetrics;
  var plural = U.plural;

  var KINDS = ['sync', 'async', 'reply', 'create', 'destroy'];
  var KIND_LEGEND = {
    sync: 'Synchronous message: the sender waits for the reply',
    async: 'Asynchronous message: the sender does not wait',
    reply: 'Reply to a synchronous message',
    create: 'Create: the receiver comes into being at this point',
    destroy: 'Destroy: the lifeline ends at the cross'
  };
  var OP_LEGEND = {
    alt: 'alt: one of the operands runs, the one whose guard holds',
    opt: 'opt: the operand runs only if its guard holds',
    loop: 'loop: the operand repeats while its guard holds',
    par: 'par: the operands run in parallel',
    'break': 'break: the operand runs, then the enclosing fragment ends',
    critical: 'critical: the operand runs without interruption'
  };
  var OP_ORDER = ['alt', 'opt', 'loop', 'par', 'break', 'critical'];

  /* ---------- view ---------- */

  function registerOptions(model) {
    var hasReplies = false, hasNotes = false;
    (function walk(steps) {
      (steps || []).forEach(function (s) {
        if (s.message !== undefined) { if (s.kind === 'sync' && s.reply !== undefined) hasReplies = true; walk(s.steps); }
        else if (s.fragment) (s.operands || []).forEach(function (o) { walk(o.steps); });
        else if (s.note !== undefined || s.state !== undefined) hasNotes = true;
      });
    })(model.interactions.reduce(function (all, it) { return all.concat(it.steps); }, []));
    A.viewOptions([
      { id: 'replies', type: 'switch', label: 'Replies', value: true, key: 'r', hidden: !hasReplies },
      { id: 'notes', type: 'switch', label: 'Notes', value: true, key: 'n', hidden: !hasNotes }
    ]);
  }

  /* ---------- shapes ---------- */

  function unit() { return A.px('--arrowhead'); }

  function pentagon(x, y, w, h) {
    var c = unit();
    return [[x, y], [x + w, y], [x + w, y + h - c], [x + w - c, y + h], [x, y + h]].map(function (p) { return p.join(','); }).join(' ');
  }

  function tagEl(x, y, w, h, text) {
    var u = unit();
    return A.el('g', {}, [
      A.el('polygon', { 'class': 'frame-tag', points: pentagon(x, y, w, h) }),
      A.text(x + u, y + h / 2 + 0.5, text, 't-frame', { 'text-anchor': 'start' })
    ]);
  }

  /* the head of a participant at the center x and the top y: the header-band node with the type in one
     row, or an actor figure with its name below */
  function drawHead(h, cx, y, M) {
    var u = M.u, p = h.p, g;
    if (h.actor) {
      g = A.el('g', { 'class': 'actor ' + A.groupClass(h.group) });
      U.actorFigure(g, cx, y, u, h.ungrouped);
      g.appendChild(A.text(cx, y + M.actorFig + u * 0.5 + M.lh / 2, p.name, 't-label', { 'text-anchor': 'middle' }));
      return g;
    }
    g = A.headerNode({ x: cx - h.w / 2, y: y, width: h.w, rows: h.rows, group: h.group, title: p.name, ungrouped: h.ungrouped, bandChips: h.chips });
    if (h.rows) g.rowEls[0].appendChild(A.text(cx - h.w / 2 + HM.padX, A.headerRowCenter(y, 0), p.type, 't-data', { 'text-anchor': 'start' }));
    g.classList.remove('node-group'); /* the participant's own group is the node; the head is part of it */
    return g;
  }

  function labelEls(box, cls) {
    var els = [], anchor = box.anchor || 'middle', x = anchor === 'start' ? box.x : box.cx, lh = box.lines.length ? box.h / box.lines.length : 0;
    box.lines.forEach(function (line, i) {
      var kids = [];
      if (i === 0) kids.push(A.el('tspan', { 'class': 't-data', dx: 0 }, [String(box.num)]));
      kids.push(A.el('tspan', { dx: i === 0 ? unit() * 0.5 : 0 }, [line]));
      els.push(A.el('text', { 'class': cls || 'edge-label', x: x, y: box.y + (i + 0.5) * lh, 'text-anchor': anchor, 'dominant-baseline': 'central' }, kids));
    });
    return els;
  }

  /* a message: its line (the ends of its kind), its dots, and its label */
  function drawMessage(m, it, u) {
    var pts, g, els = [];
    if (m.pts) pts = m.pts;
    else {
      var x1 = m.gateEdge === 'L' ? 0 : m.x1, x2 = m.gateEdge === 'R' ? it.w : m.x2;
      pts = [{ x: x1, y: m.y }, { x: x2, y: m.y }];
    }
    var n = pts.length, filled = m.shape === 'head' && m.dot !== 'to';
    g = A.edgePath(pts, { dashed: m.dashed, head: filled });
    if (m.shape === 'arrow' && m.dot !== 'to') U.endShape(g, pts[n - 1], U.unitVector(pts[n - 1], pts[n - 2]), 'arrow');
    if (m.dot === 'from') g.appendChild(A.el('circle', { 'class': 'edge-head', cx: pts[0].x, cy: pts[0].y, r: u * 0.4 }));
    if (m.dot === 'to') g.appendChild(A.el('circle', { 'class': 'edge-head', cx: pts[n - 1].x, cy: pts[n - 1].y, r: u * 0.4 }));
    els.push(g);
    var box = m.labelBox;
    if (!box) {
      var cx = (pts[0].x + pts[n - 1].x) / 2, lines = m.lab.lines.length;
      box = { x: cx - m.lab.w / 2, y: m.y - u * 0.25 - lines * (S.metrics().lh), w: m.lab.w, h: lines * S.metrics().lh, cx: cx, lines: m.lab.lines, num: m.lab.num };
    }
    return { g: g, labels: labelEls(box), pts: pts };
  }

  function drawDestroyMark(g, cx, y, u) {
    var d = u * 0.8;
    g.appendChild(A.el('line', { 'class': 'notation', x1: cx - d, y1: y - d, x2: cx + d, y2: y + d }));
    g.appendChild(A.el('line', { 'class': 'notation', x1: cx - d, y1: y + d, x2: cx + d, y2: y - d }));
  }

  function drawNote(n, u, M) {
    var f = u, x = n.x, y = n.y, w = n.w, h = n.h;
    var g = A.el('g', { 'class': 'note-group' });
    g.appendChild(A.el('path', { 'class': 'note', d: 'M' + x + ' ' + y + 'H' + (x + w - f) + 'L' + (x + w) + ' ' + (y + f) + 'V' + (y + h) + 'H' + x + 'Z' }));
    g.appendChild(A.el('path', { 'class': 'notation', d: 'M' + (x + w - f) + ' ' + y + 'V' + (y + f) + 'H' + (x + w) }));
    var ty = y + u;
    if (n.stereotype) {
      g.appendChild(A.chip(x + n.padX, ty + CM.height / 2, '«' + n.stereotype + '»', 'stereotype'));
      ty += CM.height + u * 0.25;
    }
    n.lines.forEach(function (line, i) {
      g.appendChild(A.text(x + n.padX, ty + (i + 0.5) * M.noteLine, line, n.cls, { 'text-anchor': 'start' }));
    });
    return g;
  }

  /* ---------- samples for the legend ---------- */

  function sample(children) {
    var G = U.G;
    return U.sampleSvg(G.sampleW, G.sampleH, children);
  }

  function msgSample(kind) {
    var G = U.G, w = G.sampleW, h = G.sampleH, cy = h / 2, u = G.unit, g;
    if (kind === 'destroy') {
      g = A.el('g');
      g.appendChild(A.el('line', { 'class': 'lifeline', x1: w / 2, y1: 0, x2: w / 2, y2: cy }));
      drawDestroyMark(g, w / 2, cy, u);
      return sample([g]);
    }
    var dashed = kind === 'reply' || kind === 'create';
    g = A.edgePath([{ x: 0, y: cy }, { x: w - (kind === 'create' ? u * 1.5 : 0), y: cy }], { dashed: dashed, head: kind === 'sync' });
    var end = w - (kind === 'create' ? u * 1.5 : 0);
    if (kind !== 'sync') U.endShape(g, { x: end, y: cy }, { x: -1, y: 0 }, 'arrow');
    var kids = [g];
    if (kind === 'create') kids.push(A.el('rect', { 'class': 'node', x: end, y: cy - u * 0.9, width: u * 1.5, height: u * 1.8, rx: A.smallRadius() }));
    return sample(kids);
  }

  function dotSample(which) {
    var G = U.G, w = G.sampleW, cy = G.sampleH / 2, u = G.unit, g;
    var r = u * 0.4;
    g = A.edgePath([{ x: which === 'found' ? r : 0, y: cy }, { x: which === 'found' ? w : w - r, y: cy }], { head: which === 'found' });
    g.appendChild(A.el('circle', { 'class': 'edge-head', cx: which === 'found' ? r : w - r, cy: cy, r: r }));
    return sample([g]);
  }

  function selfSample() {
    var G = U.G, u = G.unit, w = G.sampleW, h = G.sampleH, x0 = w / 2 - u, pts = [{ x: x0, y: u * 0.5 }, { x: x0 + u * 2, y: u * 0.5 }, { x: x0 + u * 2, y: h - u * 0.5 }, { x: x0, y: h - u * 0.5 }];
    var g = A.edgePath(pts, { head: true });
    return sample([A.el('rect', { 'class': 'node', x: x0 - u / 2, y: 0, width: u, height: h, rx: A.smallRadius() }), g]);
  }

  function barSample() {
    var G = U.G, u = G.unit, x = G.sampleW / 2 - u / 2, s = A.px('--stroke');
    return sample([A.el('line', { 'class': 'lifeline', x1: G.sampleW / 2, y1: 0, x2: G.sampleW / 2, y2: G.sampleH }),
      A.el('rect', { 'class': 'node', x: x, y: s, width: u, height: G.sampleH - 2 * s, rx: A.smallRadius() }),
      A.el('rect', { 'class': 'node-outline', x: x, y: s, width: u, height: G.sampleH - 2 * s, rx: A.smallRadius() })]);
  }

  function frameSample(text, filled) {
    var G = U.G, u = G.unit, w = G.sampleW, h = G.sampleH, s = A.px('--stroke'), tw = Math.ceil(A.textWidth(text, 't-frame') + 2 * u), th = Math.round(h * 0.5);
    return sample([A.el('rect', { 'class': 'frame' + (filled ? ' ref' : ''), x: s, y: s, width: w - 2 * s, height: h - 2 * s }),
      tagEl(s, s, tw, th, text)]);
  }

  function gateSample() {
    var G = U.G, u = G.unit, w = G.sampleW, cy = G.sampleH / 2, ex = w - u * 1.5, g = A.el('g');
    g.appendChild(A.el('line', { 'class': 'frame', x1: ex, y1: 0, x2: ex, y2: G.sampleH }));
    var e = A.edgePath([{ x: 0, y: cy }, { x: ex, y: cy }], {});
    U.endShape(e, { x: ex, y: cy }, { x: -1, y: 0 }, 'arrow');
    return sample([g, e]);
  }

  function noteSample() {
    var G = U.G, u = G.unit, w = G.sampleW - 2, h = G.sampleH - 2, x = 1, y = 1, f = u;
    return sample([A.el('path', { 'class': 'note', d: 'M' + x + ' ' + y + 'H' + (x + w - f) + 'L' + (x + w) + ' ' + (y + f) + 'V' + (y + h) + 'H' + x + 'Z' }),
      A.el('path', { 'class': 'notation', d: 'M' + (x + w - f) + ' ' + y + 'V' + (y + f) + 'H' + (x + w) })]);
  }

  function stateSample() {
    var G = U.G, w = G.sampleW - 2, h = Math.round(G.sampleH * 0.7);
    return sample([A.el('rect', { 'class': 'state-box', x: 1, y: (G.sampleH - h) / 2, width: w, height: h, rx: h / 2 })]);
  }

  /* ---------- the cards under the drawing ---------- */

  function buildLegend(model, used) {
    var sections = [
      { title: 'Messages', items: [] }, { title: 'Participants', items: [] }, { title: 'Fragments', items: [] },
      { title: 'Notes', items: [] }, { title: 'Stereotypes', items: [] }, { title: 'Boxes', items: [] }
    ];
    KINDS.forEach(function (k) { if (used.kinds[k]) sections[0].items.push({ sample: msgSample(k), text: KIND_LEGEND[k] }); });
    if (used.self) sections[0].items.push({ sample: selfSample(), text: 'Message to itself: a loop on the lifeline' });
    if (used.found) sections[0].items.push({ sample: dotSample('found'), text: 'Found message: the sender is outside the diagram' });
    if (used.lost) sections[0].items.push({ sample: dotSample('lost'), text: 'Lost message: the receiver is outside the diagram' });
    if (used.actor) sections[1].items.push({ sample: U.actorSample(), text: 'Actor' });
    if (used.bar) sections[1].items.push({ sample: barSample(), text: 'Activation: the participant is busy handling a message' });
    OP_ORDER.forEach(function (op) { if (used.ops[op]) sections[2].items.push({ sample: frameSample(op, false), text: OP_LEGEND[op] }); });
    if (used.ref) sections[2].items.push({ sample: frameSample('ref', true), text: 'ref: another interaction of the diagram, drawn once in its own frame' });
    if (used.gate) sections[2].items.push({ sample: gateSample(), text: 'Gate: where a message enters or leaves a frame, named beside it' });
    if (used.note) sections[3].items.push({ sample: noteSample(), text: 'Note' });
    if (used.state) sections[3].items.push({ sample: stateSample(), text: 'State invariant: the participant is in this state here' });
    var chipW = 0;
    used.stereo.forEach(function (l) { chipW = Math.max(chipW, A.chipWidth(l)); });
    used.stereo.forEach(function (l) { sections[4].items.push({ sample: U.chipSample(l, chipW), text: 'Stereotype' }); });
    (model.boxes || []).forEach(function (b, i) {
      if (used.boxes[b.id]) sections[5].items.push({ sample: U.swatch(i + 1, false), text: b.label });
    });
    if (used.outside) sections[5].items.push({ sample: U.swatch(0, true), text: 'A participant outside every box' });
    A.legend([{ title: 'Nodes', items: sections[1].items }, { title: 'Messages', items: sections[0].items },
      { title: 'Groups', items: sections[5].items },
      { title: 'Marks', items: sections[2].items.concat(sections[3].items, sections[4].items) }]);
  }

  function buildDetails(rows) {
    A.details({ title: 'Messages', columns: ['No.', 'From', 'Kind', 'To', 'Message', 'Fragment', 'Interaction'], rows: rows });
  }

  function buildCounts(model, kinds, fragments, interactions) {
    var boxes = (model.boxes || []).length;
    var parts = [plural(interactions, 'interaction')].concat(boxes ? plural(boxes, 'box') : [], plural(model.participants.length, 'participant'));
    var total = 0, per = [];
    KINDS.forEach(function (k) { total += kinds[k] || 0; if (kinds[k]) per.push(kinds[k] + ' ' + k); });
    parts.push(plural(total, 'message') + (per.length ? ' (' + per.join(', ') + ')' : ''));
    if (fragments) parts.push(plural(fragments, 'fragment'));
    A.setMeta(parts.join(' · '));
  }

  /* ---------- entry point ---------- */

  /* the bottom of the head strip while it is shown, 0 otherwise */
  function stripBottom() {
    var strip = document.querySelector('.head-strip');
    return strip && !strip.hidden ? strip.getBoundingClientRect().bottom : 0;
  }

  /* bring the element's top to just under the visible top, and into the frame's width; when that brings up
     the head strip (it follows the scroll), and the strip covers the element, scroll on to just under the
     strip */
  function scrollToFrame(el, onlyIfHidden) {
    var top = A.scroller.top(), r = el.getBoundingClientRect();
    if (!onlyIfHidden || r.top < Math.max(top, stripBottom()) + 4 || r.bottom > document.getElementById('frame').getBoundingClientRect().bottom) {
      A.scroller.by(r.top - top - 8);
      window.dispatchEvent(new Event('scroll')); /* the strip follows the scroll now, not at the next frame */
      var below = stripBottom();
      r = el.getBoundingClientRect();
      if (below > top && r.top < below + 4) A.scroller.by(r.top - below - 8);
    }
    r = el.getBoundingClientRect();
    var frame = document.getElementById('frame'), fr = frame.getBoundingClientRect();
    if (r.left < fr.left) frame.scrollLeft -= fr.left - r.left + 8;
    else if (r.right > fr.right) frame.scrollLeft += Math.min(r.right - fr.right + 8, r.left - fr.left);
  }

  A.register('uml-sequence-diagram', function (model, mount) {
    U.geometry();
    registerOptions(model);
    var view = { replies: A.view.replies !== false, notes: A.view.notes !== false };
    var out = S.layout(model, view), M = out.M, u = M.u;
    U.last = out; /* the laid-out drawing, for the structural checks of the tests */

    var svgNS = { xmlns: 'http://www.w3.org/2000/svg' };
    var layers = ['frames', 'participants', 'decor', 'links'].map(function (n) { return A.el('g', { 'class': n }); });
    var L = { frames: layers[0], participants: layers[1], decor: layers[2], links: layers[3] };
    var used = { kinds: {}, ops: {}, stereo: [], stereoSeen: {}, boxes: {}, self: false, found: false, lost: false, actor: false, bar: false,
      ref: false, gate: false, note: false, state: false, outside: false };
    var kindCount = {}, fragmentCount = 0, rows = [], msgSeq = 0, refSeq = 0;
    var hooks = [];   /* registrations that need the drawing mounted */
    var stripSections = [];
    var sdEls = {};

    function inLayer(name, it) {
      var g = A.el('g', { transform: 'translate(' + it.x + ' ' + it.y + ')' });
      L[name].appendChild(g);
      return g;
    }
    function stereoUse(label) { if (!used.stereoSeen[label]) { used.stereoSeen[label] = true; used.stereo.push(label); } }

    out.interactions.forEach(function (it, k) {
      var gFrames = inLayer('frames', it), gPart = inLayer('participants', it), gDecor = inLayer('decor', it), gLinks = inLayer('links', it);
      var G = it.G, I = it.I;

      /* the sd frame, and the boxes */
      var sd = A.el('g', { 'class': 'node-group sd-frame' }, [
        A.el('rect', { 'class': 'frame', x: 0, y: 0, width: it.w, height: it.h }),
        tagEl(0, 0, it.tag.w, it.tag.h, it.tag.text)]);
      gFrames.appendChild(sd);
      sdEls[it.name] = { el: sd, index: k };
      G.boxes.forEach(function (b) {
        gFrames.appendChild(A.zone({ x: b.x, y: b.y, width: b.w, height: b.h, group: b.group, label: b.box.label }));
        used.boxes[b.box.id] = true;
      });

      /* participants */
      var nodeId = {};
      it.cols.forEach(function (c, i) {
        var h = c.h, p = c.p;
        var pg = A.el('g', { 'class': 'node-group ' + A.groupClass(h.group) });
        var head = drawHead(h, c.x, c.headY, M);
        pg.appendChild(head);
        pg.appendChild(A.el('line', { 'class': 'lifeline', x1: c.x, x2: c.x, y1: c.headY + h.h, y2: c.lifeEnd }));
        G.bars.filter(function (b) { return b.col === i; }).forEach(function (b) {
          var bx = c.x + b.depth * M.barStep - M.barW / 2, r = A.smallRadius();
          pg.appendChild(A.el('rect', { 'class': 'node', x: bx, y: b.y1, width: M.barW, height: b.y2 - b.y1, rx: r }));
          pg.appendChild(A.el('rect', { 'class': 'node-outline', x: bx, y: b.y1, width: M.barW, height: b.y2 - b.y1, rx: r }));
          used.bar = true;
        });
        if (c.destroyY !== null) { drawDestroyMark(pg, c.x, c.destroyY, u); used.kinds.destroy = true; }
        gPart.appendChild(pg);
        nodeId[i] = 'p:' + k + ':' + p.name;
        if (h.actor) used.actor = true;
        h.chips.forEach(function (ch) { stereoUse(ch.label); });
        if (h.ungrouped) used.outside = true;
        hooks.push(function () {
          A.hl.node(nodeId[i], pg, { label: (h.actor ? 'Actor ' : 'Participant ') + p.name + ' in ' + it.name + ': pin its highlight', ring: head,
            ref: (model.interactions.length > 1 ? it.name + '/' : '') + p.name });
          /* the group is as tall as the lifeline, so the browser brings some part of it into view: the head
             and its ring go in view, under the page head */
          pg.addEventListener('focus', function () { if (pg.matches(':focus-visible')) scrollToFrame(head, true); });
        });
      });

      /* fragments, notes and states */
      G.frames.forEach(function (f) {
        var g = A.el('g', { 'class': 'frag' }, [A.el('rect', { 'class': 'frame', x: f.x, y: f.y, width: f.w, height: f.h })]);
        f.seps.forEach(function (sy) { g.appendChild(A.el('line', { 'class': 'frame-sep', x1: f.x, x2: f.x + f.w, y1: sy, y2: sy })); });
        g.appendChild(tagEl(f.x, f.y, f.tag.w, M.tagH, f.op));
        f.guards.forEach(function (gd) { g.appendChild(A.text(gd.x, gd.y, gd.text, 't-data t-guard', { 'text-anchor': 'start' })); });
        gDecor.appendChild(g);
        used.ops[f.op] = true;
        fragmentCount += 1;
      });
      G.notes.forEach(function (n) { gDecor.appendChild(drawNote(n, u, M)); used.note = true; if (n.stereotype) stereoUse('«' + n.stereotype + '»'); });
      G.states.forEach(function (s) {
        gDecor.appendChild(A.el('g', { 'class': 'state-group' }, [
          A.el('rect', { 'class': 'state-box', x: s.x, y: s.y, width: s.w, height: s.h, rx: s.h / 2 }),
          A.text(s.x + s.w / 2, s.y + s.h / 2 + 0.5, s.text, 't-label-sm', { 'text-anchor': 'middle' })]));
        used.state = true;
      });

      /* interaction uses */
      var refEls = [], linkItems = [];   /* the connectors and the uses of this interaction: drawn in row order */
      G.refs.forEach(function (r) {
        var g = A.el('g', { 'class': 'edge-group ref-group' }, [
          A.el('rect', { 'class': 'frame ref', x: r.x, y: r.y, width: r.w, height: r.h }),
          tagEl(r.x, r.y, Math.ceil(A.textWidth('ref', 't-frame') + 2 * u), M.tagH, 'ref'),
          A.text(r.x + r.w / 2, r.nameY, r.name, 't-label', { 'text-anchor': 'middle' })]);
        linkItems.push({ y: r.y, els: [g] });
        r.el = g;
        used.ref = true;
        var id = 'r' + (refSeq++);
        hooks.push(function () {
          var tg = r.target ? sdEls[r.target] : null;
          A.hl.link(id, null, tg ? 'sd:' + tg.index : null, { els: [g], focusable: true, label: 'Reference to ' + r.name + (tg ? ': pin it and show its frame' : ''),
            ref: 'ref ' + r.name, title: 'Reference to ' + r.name,
            onPin: tg ? function () { scrollToFrame(tg.el); } : null });
        });
        refEls.push(r);
      });

      /* messages */
      G.messages.forEach(function (m) {
        var d = drawMessage(m, it, u), id = 'm' + (msgSeq++);
        linkItems.push({ y: d.pts[0].y, els: [d.g].concat(d.labels) });
        if (m.gate) used.gate = true;
        if (m.found) used.found = true;
        if (m.lost) used.lost = true;
        if (m.self) used.self = true;
        used.kinds[m.kind] = true;
        kindCount[m.kind] = (kindCount[m.kind] || 0) + 1;
        var a = m.from >= 0 && m.from !== undefined ? nodeId[m.from] : null, b = m.to >= 0 && m.to !== undefined ? nodeId[m.to] : null;
        var els = [d.g].concat(d.labels);
        if (m.refGate && m.refGate.el) els.push(m.refGate.el);
        var fromName = m.from >= 0 ? it.cols[m.from].p.name : (m.found ? '(found)' : m.fromGate ? m.fromGate + ' (gate)' : (m.gate && m.entering ? m.gate + ' (gate)' : '(gate)'));
        var toName = m.to >= 0 ? it.cols[m.to].p.name : (m.lost ? '(lost)' : m.toGate ? m.toGate + ' (gate)' : (m.gate ? m.gate + ' (gate)' : '(gate)'));
        var label = m.text || (m.kind === 'reply' ? '(reply)' : '(no label)');
        hooks.push(function () {
          A.hl.link(id, a, b, { els: els, focusable: true,
            label: 'Message ' + m.number + ' in ' + it.name + ': ' + fromName + ' to ' + toName + (m.text ? ', ' + m.text : '') });
        });
        var tr = [A.h('span', 'cell-data', String(m.number)), fromName,
          A.h('span', '', [A.h('span', 'pill' + (m.dashed ? ' dashed' : ''), m.kind)]), toName, label, A.h('span', 'cell-data', (m.path || []).join(' › ')), A.h('span', 'cell-data', it.name)];
        rows.push({ link: id, cells: tr });
      });
      /* Tab follows the document: top to bottom, a use before the messages at its own row */
      linkItems.map(function (li, n) { li.n = n; return li; })
        .sort(function (a, b) { return a.y - b.y || a.n - b.n; })
        .forEach(function (li) { li.els.forEach(function (e) { gLinks.appendChild(e); }); });
      G.gates.forEach(function (gt) {
        gLinks.appendChild(A.text(gt.x, gt.y, gt.name, 't-data t-guard', { 'text-anchor': gt.anchor }));
      });
      I.gatesDeclared = it.gates;

      /* a head copy at the row's own height; a created participant's copy joins the row once its head has
         scrolled up behind the page head */
      function stripHead(g, c, i) {
        var at = A.el('g', { transform: 'translate(' + it.x + ' ' + it.y + ')' });
        var copy = A.el('g', { 'class': 'node-group ' + A.groupClass(c.h.group) }, [drawHead(c.h, c.x, it.headTop, M)]);
        at.appendChild(copy);
        g.appendChild(at);
        A.hl.alias(nodeId[i], copy);
      }
      var rowBottom = it.headBottom;
      it.cols.forEach(function (c) { if (c.created) rowBottom = Math.max(rowBottom, it.headTop + c.h.h); });
      stripSections.push({ top: it.y, bottom: it.y + it.h, headTop: it.y + it.headTop, headBottom: it.y + rowBottom,
        draw: function (g) { it.cols.forEach(function (c, i) { if (!c.created) stripHead(g, c, i); }); },
        late: it.cols.map(function (c, i) {
          return c.created ? { y: it.y + c.headY + c.h.h, draw: function (g) { stripHead(g, c, i); } } : null;
        }).filter(Boolean) });
    });

    var w = out.width, h = out.height;
    var svg = A.el('svg', { xmlns: svgNS.xmlns, width: w, height: h, viewBox: '0 0 ' + w + ' ' + h, role: 'img',
      'aria-label': model.title + ': UML sequence diagram' }, [L.frames, L.participants, L.decor, L.links]);
    mount.appendChild(svg);

    A.hl.bind(svg);
    out.interactions.forEach(function (it, k) { A.hl.node('sd:' + k, sdEls[it.name].el, { ref: it.name, title: 'Interaction ' + it.name }); });
    hooks.forEach(function (f) { f(); });
    A.headStrip({ sections: stripSections });
    buildCounts(model, kindCount, fragmentCount, out.interactions.length);
    buildLegend(model, used);
    buildDetails(rows);
  });
})();
