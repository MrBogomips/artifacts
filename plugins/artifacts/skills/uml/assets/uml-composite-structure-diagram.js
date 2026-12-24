/* UML composite structure diagram renderer: draws the internal structure of one classifier. The classifier is
   a container (the zone ground of its group) holding its parts as header-band nodes (name : Type, the
   multiplicity as a chip), parts that hold parts as nested containers, ports as squares on the border of a
   part or of the classifier, provided interfaces as balls and required ones as sockets, an assembly as one
   ball in its socket, delegations from a port of the classifier to a part inside it, plain connectors with
   their multiplicities, and collaborations as dashed ellipses joined to the parts that play their roles. The
   legend, the counts line and the connectors table come with it. Registered with the page core under the type
   "uml-composite-structure-diagram"; the layout and the notation it shares are in shared/uml/ (uml-layout.js,
   uml-notation.js, uml-structure.js and the driver uml-diagram.js, loaded before this file). The page offers
   two levels of detail (view options). No style value lives here. */
(function () {
  'use strict';
  var A = window.Artifact;
  var U = A.uml;
  var S = U.structure;

  var HM = A.headerMetrics;
  var G = null;
  var plural = U.plural, guillemets = U.guillemets, multWords = U.multWords;

  var DETAILS = ['all', 'names'];
  var KIND_ORDER = ['connector', 'assembly', 'delegation', 'binding'];
  var KIND_WORDS = { connector: 'is connected to', assembly: 'is assembled with', delegation: 'delegates to', binding: 'is played by' };
  var KIND_LEGEND = {
    connector: 'Connector: two parts communicate, multiplicities at the ends',
    assembly: 'Assembly: a required interface (the socket) met by a provided one (the ball)',
    delegation: 'Delegation: a port of the classifier passes to a part inside it',
    binding: 'Role binding: a collaboration, joined to the part that plays one of its roles'
  };

  /* ---------- model preparation ---------- */

  function depthOf(e) { var d = 0, q = e.parent; while (q) { d++; q = q.parent; } return d; }

  function typed(c) { return c.type ? c.name + ' : ' + c.type : c.name; }

  function entity(id, key, title, extra) {
    var e = { id: id, key: key, title: title, label: title, chips: [], terms: [], padTop: 0, padR: 0, generic: 0, loop: null, zone: null,
      parent: null, ungrouped: false, group: 0, rows: [], rowHeights: [] };
    Object.keys(extra).forEach(function (k) { e[k] = extra[k]; });
    return e;
  }

  function prepare(model, view) {
    var cls = model.classifier, parts = model.parts, ifaces = Object.create(null), kids = Object.create(null), ents = Object.create(null), nodes = [], zones = [];
    (model.interfaces || []).forEach(function (i) { ifaces[i.id] = i; });
    parts.forEach(function (c) { if (c.parent) kids[c.parent] = true; });
    var root = entity('self', 'k:self', cls.name, { src: cls, container: true, isZone: true, nodes: [], items: [], group: 1, kind: 'classifier',
      chips: (cls.stereotypes || []).map(function (s) { return { label: guillemets(s), role: 'stereotype' }; }) });
    ents.self = root;
    zones.push(root);
    var groupNo = 1;
    parts.forEach(function (c) {
      var chips = (c.stereotypes || []).map(function (s) { return { label: guillemets(s), role: 'stereotype' }; });
      if (c.multiplicity) chips.push({ label: c.multiplicity, role: 'stereotype' });
      var e = entity(c.id, 'p:' + c.id, typed(c), { src: c, chips: chips, container: !!kids[c.id], kind: 'part' });
      if (e.container) { groupNo++; e.group = groupNo; e.isZone = true; e.nodes = []; e.items = []; zones.push(e); } else { e.name = e.key; nodes.push(e); }
      ents[c.id] = e;
    });
    parts.forEach(function (c) {
      var e = ents[c.id], par = c.parent ? ents[c.parent] : root;
      e.parent = par;
      if (!e.container) e.zone = par;
      par.items.push(e);
      if (!e.container) par.nodes.push(e);
    });
    nodes.forEach(function (e) { e.group = e.parent.group; });
    var p = { nodes: nodes, rels: [], zones: zones, zoneById: Object.create(null), ents: ents, items: [root], held: [], ifaces: ifaces, direction: 'RIGHT',
      spaceScale: 1.35, edgeEdge: 2 * G.unit, view: view, collabs: [] };
    zones.forEach(function (z) { z.depth = depthOf(z); p.zoneById[z.id] = z; });
    var conns = (model.connectors || []).filter(function (r) { return !(r.kind === 'delegation' && view.detail === 'names'); });
    if (view.detail !== 'names') {
      S.makeTerms([{ ent: root, id: 'self', src: cls }].concat(parts.map(function (c) { return { ent: ents[c.id], id: c.id, src: c }; })), ifaces, conns);
    }
    conns.forEach(function (r, i) { var rel = prepareRel(p, r, 'r' + i); (rel.kind === 'delegation' ? p.held : p.rels).push(rel); });
    if (view.detail === 'all') (model.collaborations || []).forEach(function (c) { addCollaboration(p, c); });
    return p;
  }

  function prepareRel(p, r, id) {
    var kind = r.kind || 'connector', f = S.endOf(p.ents, r.from), t = S.endOf(p.ents, r.to), u = G.unit;
    var shape = { from: null, to: null }, assembly = null, center = r.label ? U.plainLabel(r.label) : null, ends = { from: null, to: null };
    if (kind === 'delegation') shape.to = 'arrow';
    else if (kind === 'assembly') {
      var nm = p.ifaces[r.interface].name;
      center = U.plainLabel(nm);
      if (p.view.detail !== 'names') assembly = { label: nm };
    } else {
      if (r.fromMultiplicity) ends.from = U.endLabel({ multiplicity: r.fromMultiplicity });
      if (r.toMultiplicity) ends.to = U.endLabel({ multiplicity: r.toMultiplicity });
    }
    return { id: id, src: r, kind: kind, from: f.owner, to: t.owner, fromTerm: f.term, toTerm: t.term, self: false, shape: shape,
      dashed: false, assembly: assembly, reach: { from: 0, to: shape.to ? u * U.REACH[shape.to] : 0 },
      labels: { from: ends.from, to: ends.to, center: center } };
  }

  function addCollaboration(p, c) {
    var host = p.ents.self, title = typed(c);
    var n = entity(c.id, 'k:' + c.id, title, { name: 'k:' + c.id, kind: 'collaboration', src: c, lines: [title], group: host.group, zone: host, parent: host });
    host.nodes.push(n); host.items.push(n);
    p.nodes.push(n);
    p.collabs.push(n);
    (c.bindings || []).forEach(function (b, i) {
      p.rels.push({ id: 'b' + p.collabs.length + '_' + i, src: { kind: 'binding', from: c.id, to: b.part, label: b.role }, kind: 'binding', from: n, to: p.ents[b.part],
        fromTerm: null, toTerm: null, self: false, shape: { from: null, to: null }, dashed: true, assembly: null, reach: { from: 0, to: 0 },
        labels: { from: null, to: null, center: U.plainLabel(b.role) } });
    });
  }

  /* ---------- measuring ---------- */

  function measureLeaf(n) {
    if (n.kind === 'collaboration') { S.sizeEllipse(n, 't-label'); return; }
    var m = S.metrics(), pitch = 2 * m.R + G.labelH + G.pad, side = Math.ceil(n.terms.length / 2);
    /* a part with no terminal is its band alone; one with terminals keeps the room they need */
    n.rows = n.terms.length ? [null] : [];
    n.rowHeights = n.terms.length ? [Math.max(HM.row, side * pitch + 2 * G.endInset - HM.band - HM.padBottom)] : [];
    U.sizeNode(n);
    n.w = Math.max(n.w, Math.ceil(A.headerNodeMinWidth(n.title, n.chips)));
  }

  function widen(p) {
    var wide = 0, m = S.metrics();
    p.nodes.concat(p.zones).forEach(function (o) { o.terms.forEach(function (t) { wide = Math.max(wide, Math.ceil(A.textWidth(t.label, 'edge-label'))); }); });
    var loose = false;
    p.nodes.concat(p.zones).forEach(function (o) { o.terms.forEach(function (t) { if (t.iface && !t.joined) loose = true; }); });
    /* two loose interfaces that face each other must not read as one assembly: the nodes keep both stubs and a gap apart */
    var facing = loose ? (2 * (m.stub + 2 * m.R) + 4 * G.pad) / G.nodeNode : 1;
    p.spaceScale = Math.min(4, Math.max(p.spaceScale, facing, (wide + 2 * m.stub + 2 * m.R) / G.layerGap));
  }

  /* a container with ports keeps room at its sides for the delegations that end inside it */
  function measureZone(z) {
    S.measureContainer(z, z.label, z.chips, false);
    if (z.terms.length) z.pad = A.zoneMetrics.pad + Math.round(G.unit * 4);
  }

  /* ---------- drawing ---------- */

  function drawContainers(layer, p) {
    p.zones.slice().sort(function (a, b) { return a.depth - b.depth; }).forEach(function (z) { S.drawContainer(layer, z, z.label, z.chips, null); });
  }

  function drawLeaves(layer, p) {
    p.nodes.forEach(function (n) { if (n.kind === 'collaboration') S.drawEllipse(layer, n, 't-label'); else U.drawNode(layer, n); });
  }

  function drawEdges(layer, p) { p.rels.forEach(function (r) { r.linked = S.drawConnector(layer, r); }); }

  /* ---------- the cards under the drawing ---------- */

  var swatch = U.swatch;

  function nameOf(e, term) {
    var names = [];
    for (var q = e; q; q = q.parent) names.unshift(q.title);
    return names.join(' / ') + (term ? ' . ' + term.name : '');
  }

  function usage(p) {
    var u = { kinds: Object.create(null), stereo: [], seen: Object.create(null), ports: false, ball: false, socket: false, mults: false };
    p.rels.forEach(function (r) { u.kinds[r.kind] = true; if (r.labels.from || r.labels.to) u.mults = true; });
    p.nodes.concat(p.zones).forEach(function (e) {
      e.chips.forEach(function (c) { if (!u.seen[c.label]) { u.seen[c.label] = true; u.stereo.push(c.label); } });
      e.terms.forEach(function (t) {
        if (t.port) u.ports = true;
        if (t.iface && !t.joined) u[t.iface.kind] = true;
      });
    });
    return u;
  }

  function buildLegend(p) {
    var u = usage(p), nodes = [], rel = [], marks = [], groups = [];
    nodes.push({ sample: swatch(1, false), text: 'The classifier whose structure this is; a part that holds parts is a container' });
    nodes.push({ sample: S.portSample(), text: 'A part, named name : Type; the multiplicity is in its chip' });
    if (p.collabs.length) nodes.push({ sample: S.ellipseSample(1), text: 'A collaboration: a pattern of roles, played by parts' });
    KIND_ORDER.forEach(function (k) {
      if (!u.kinds[k]) return;
      var sample = k === 'assembly' ? S.assemblySample() : U.lineSample(k === 'delegation' ? 'arrow' : null, k === 'binding');
      rel.push({ sample: sample, text: KIND_LEGEND[k] });
    });
    if (u.ports) marks.push({ sample: S.portSample(), text: 'A port: where a part meets the outside' });
    if (u.ball) marks.push({ sample: S.stubSample('ball'), text: 'A provided interface (ball)' });
    if (u.socket) marks.push({ sample: S.stubSample('socket'), text: 'A required interface (socket)' });
    var chipW = 0;
    u.stereo.forEach(function (l) { chipW = Math.max(chipW, A.chipWidth(l)); });
    u.stereo.forEach(function (l) { marks.push({ sample: U.chipSample(l, chipW), text: /\d|\*/.test(l) ? 'How many of the part there are' : 'Stereotype' }); });
    if (u.mults) {
      var mw = Math.ceil(A.textWidth('0..*', 't-data')) + 2;
      marks.push({ sample: U.textSample(mw, '0..*', 't-data'), text: 'At a connector end: how many parts (1, 0..1, 0..*, 1..*)' });
    }
    p.zones.forEach(function (z) { groups.push({ sample: swatch(z.group, false), text: z.label }); });
    return [{ title: 'Nodes', items: nodes }, { title: 'Relationships', items: rel }, { title: 'Groups', items: groups }, { title: 'Marks', items: marks }];
  }

  function buildDetails(p) {
    var rows = p.rels.map(function (r) {
      var word = KIND_WORDS[r.kind], s = r.src;
      var note = r.kind === 'assembly' ? ' (' + p.ifaces[s.interface].name + ')' : (s.label ? ' (' + s.label + ')' : '');
      var ends = [s.fromMultiplicity ? multWords(s.fromMultiplicity) : '', s.toMultiplicity ? multWords(s.toMultiplicity) : ''];
      return { link: r.id, cells: [A.h('span', 'cell-data', nameOf(r.from, r.fromTerm)), A.h('span', '', [A.h('span', 'pill' + (r.dashed ? ' dashed' : ''), word), note]),
        A.h('span', 'cell-data', nameOf(r.to, r.toTerm)), ends[0], ends[1]] };
    });
    return { title: 'Relationships', columns: ['From', 'Kind', 'To', 'At source', 'At target'], rows: rows };
  }

  function buildCounts(p, model) {
    var parts = [plural(model.parts.length, 'part')];
    if (p.collabs.length) parts.push(plural(p.collabs.length, 'collaboration'));
    var counts = Object.create(null), per = [];
    p.rels.forEach(function (r) { counts[r.kind] = (counts[r.kind] || 0) + 1; });
    KIND_ORDER.forEach(function (k) { if (counts[k]) per.push(plural(counts[k], k === 'binding' ? 'role binding' : k)); });
    parts.push(plural(p.rels.length, 'connector') + (per.length ? ' (' + per.join(', ') + ')' : ''));
    return parts;
  }

  /* ---------- view options ---------- */

  function registerOptions() {
    A.viewOptions([
      { id: 'detail', type: 'choice', label: 'Detail', value: 'all', options: [
        { value: 'all', label: 'All details', key: '1' },
        { value: 'names', label: 'Names only', key: '2' }] }
    ]);
  }

  function registerPorts(p) {
    p.nodes.concat(p.zones).forEach(function (o) {
      o.terms.forEach(function (t) {
        if (!t.port || !t.el) return;
        var id = 'port:' + t.key;
        A.hl.node(id, t.el, { ref: t.key, label: 'Port ' + t.name + ' of ' + o.title + ': pin its highlight', title: 'Port ' + t.name + ' of ' + o.title });
        A.hl.link('own:' + t.key, o.key, id, { els: [], ref: 'own:' + t.key, title: 'Port ' + t.name + ' of ' + o.title });
      });
    });
  }

  function grid(p) {
    var gx = G.gridGapX, gy = G.gridGapY;
    G.gridGapX = Math.round(gx * p.spaceScale * 1.2);
    G.gridGapY = Math.round(gy * p.spaceScale * 1.2);
    try { return U.layoutGridNested(p); } finally { G.gridGapX = gx; G.gridGapY = gy; }
  }

  U.diagram({
    type: 'uml-composite-structure-diagram',
    title: 'UML composite structure diagram',
    notices: {
      failed: 'the parts are arranged in a grid that keeps their nesting.',
      unavailable: 'the parts are arranged in a grid that keeps their nesting and the connectors are simple paths.'
    },
    start: function (model, geometry) {
      G = geometry;
      registerOptions();
      return { detail: DETAILS.indexOf(A.view.detail) >= 0 ? A.view.detail : 'all' };
    },
    prepare: prepare,
    measure: function (p) { p.nodes.forEach(measureLeaf); p.zones.forEach(measureZone); widen(p); },
    grid: grid,
    fit: function (p, size) { S.fitEllipseEnds(p); return S.place(p, size); },
    place: function (p) { U.placeLabels(p); S.placeSymbols(p); S.clearLabels(p); },
    around: function (p, run) { return U.bestDirection(p, run); },
    extent: S.terminalBoxes,
    layers: [{ cls: 'containers', draw: drawContainers }, { cls: 'edges', draw: drawEdges }, { cls: 'leaves', draw: drawLeaves },
      { cls: 'terminals', draw: S.drawTerminals }],
    node: function (e) {
      var kind = e.kind === 'collaboration' ? 'Collaboration ' : e.kind === 'classifier' ? 'Classifier ' : 'Part ';
      return { id: e.key, ref: e.id, label: kind + e.title, aria: kind + e.title + ': pin its highlight' };
    },
    link: function (r) { return { label: nameOf(r.from, r.fromTerm) + ' ' + KIND_WORDS[r.kind] + ' ' + nameOf(r.to, r.toTerm) }; },
    highlight: registerPorts,
    counts: buildCounts,
    legend: buildLegend,
    table: buildDetails
  });
})();
