/* UML component diagram renderer: draws a component diagram model as header-band component nodes (the
   component icon at the right of the band, stereotype chips beside it), a component that holds components
   as a container (the zone ground of its group, its children inside), ports as squares on the border of a
   component or of a container, provided interfaces as balls and required ones as sockets, an assembly of
   the two as one ball in its socket, delegations from a container's port to a part inside it, dependencies,
   realizations and the artifacts that manifest a component, with the legend, the counts line and the
   connectors table. Registered with the page core under the type "uml-component-diagram"; the layout and
   the notation it shares are in shared/uml/ (uml-layout.js, uml-notation.js, uml-structure.js and the
   driver uml-diagram.js, loaded before this file). The page offers three levels of detail and a switch
   for dependencies (view options), each of which draws the diagram again. No style value lives here. */
(function () {
  'use strict';
  var A = window.Artifact;
  var U = A.uml;
  var S = U.structure;

  var HM = A.headerMetrics;
  var G = null;
  var plural = U.plural, guillemets = U.guillemets;

  var DETAILS = ['all', 'no-artifacts', 'names'];
  var KIND_ORDER = ['assembly', 'delegation', 'dependency', 'realization', 'manifest'];
  var KIND_WORDS = { assembly: 'is assembled with', delegation: 'delegates to', dependency: 'depends on', realization: 'realizes', manifest: 'manifests' };
  var KIND_LEGEND = {
    assembly: 'Assembly: a required interface (the socket) met by a provided one (the ball)',
    delegation: 'Delegation: a port of a container passes to a part inside it',
    dependency: 'Dependency: the client uses the supplier',
    realization: 'Realization: the component implements the supplier',
    manifest: guillemets('manifest') + ': the artifact is the physical form of the component'
  };

  /* ---------- model preparation ---------- */

  function depthOf(e) { var d = 0, q = e.parent; while (q) { d++; q = q.parent; } return d; }

  function prepare(model, view) {
    var comps = model.components, ifaces = Object.create(null), kids = Object.create(null), ents = Object.create(null), nodes = [], zones = [], rootItems = [], groupNo = 0;
    (model.interfaces || []).forEach(function (i) { ifaces[i.id] = i; });
    comps.forEach(function (c) { if (c.parent) kids[c.parent] = true; });
    var hasContainers = Object.keys(kids).length > 0;
    comps.forEach(function (c) {
      var chips = (c.stereotypes || []).map(function (s) { return { label: guillemets(s), role: 'stereotype' }; });
      var e = { id: c.id, key: 'c:' + c.id, src: c, title: c.name, label: c.name, chips: chips, container: !!kids[c.id], terms: [],
        padTop: 0, padR: 0, generic: 0, loop: null, zone: null, parent: null, ungrouped: false, group: 0, rows: [], rowHeights: [] };
      if (e.container) { groupNo++; e.group = groupNo; e.isZone = true; e.nodes = []; e.items = []; zones.push(e); }
      else { e.name = e.key; nodes.push(e); }
      ents[c.id] = e;
    });
    comps.forEach(function (c) {
      var e = ents[c.id], par = c.parent ? ents[c.parent] : null;
      e.parent = par;
      if (!e.container) e.zone = par;
      if (par) { par.items.push(e); if (!e.container) par.nodes.push(e); } else rootItems.push(e);
    });
    nodes.forEach(function (e) {
      if (e.parent) e.group = e.parent.group;
      else if (hasContainers) { e.group = 'neutral'; e.ungrouped = true; }
    });
    zones.forEach(function (z) { z.depth = depthOf(z); });
    var zoneById = Object.create(null);
    zones.forEach(function (z) { zoneById[z.id] = z; });
    var p = { nodes: nodes, rels: [], zones: zones, zoneById: zoneById, ents: ents, items: rootItems, held: [], ifaces: ifaces,
      direction: 'RIGHT', spaceScale: 1.35, edgeEdge: 2 * G.unit, view: view, artifacts: [] };
    var conns = (model.connectors || []).filter(function (r) {
      if ((r.kind === 'dependency' || r.kind === 'realization') && !view.deps) return false;
      return !(r.kind === 'delegation' && view.detail === 'names');
    });
    makeTerms(p, comps, conns, view);
    var no = 0;
    conns.forEach(function (r, i) { var rel = prepareRel(p, r, 'r' + i); (rel.kind === 'delegation' ? p.held : p.rels).push(rel); no++; });
    if (view.detail === 'all') comps.forEach(function (c) { (c.artifacts || []).forEach(function (a, k) { addArtifact(p, ents[c.id], a, k); }); });
    return p;
  }

  function makeTerms(p, comps, conns, view) {
    if (view.detail === 'names') return;
    S.makeTerms(comps.map(function (c) { return { ent: p.ents[c.id], id: c.id, src: c }; }), p.ifaces, conns);
  }

  function prepareRel(p, r, id) {
    var f = S.endOf(p.ents, r.from), t = S.endOf(p.ents, r.to), u = G.unit, shape = { from: null, to: null }, dashed = false, assembly = null, center = null;
    if (r.kind === 'dependency') { shape.to = 'arrow'; dashed = true; if (r.label) center = U.plainLabel(r.label); }
    else if (r.kind === 'realization') { shape.to = 'triangle'; dashed = true; }
    else if (r.kind === 'delegation') shape.to = 'arrow';
    else if (r.kind === 'assembly') {
      var nm = p.ifaces[r.interface].name;
      center = U.plainLabel(nm); /* in the full view the layout keeps room for it, and the symbol's own label takes its place */
      if (p.view.detail !== 'names') assembly = { label: nm };
    }
    return { id: id, src: r, kind: r.kind, from: f.owner, to: t.owner, fromTerm: f.term, toTerm: t.term, self: false, shape: shape,
      dashed: dashed, assembly: assembly, reach: { from: 0, to: shape.to ? u * U.REACH[shape.to] : 0 },
      labels: { from: null, to: null, center: center } };
  }

  function addArtifact(p, comp, name, k) {
    var host = comp.container ? comp.parent : comp.zone || comp.parent;
    var n = { name: 'a:' + comp.id + ':' + k, key: 'a:' + comp.id + ':' + k, kind: 'artifact', title: name, label: name, chips: [], rows: [], rowHeights: [],
      group: comp.container ? (comp.parent ? comp.parent.group : 'neutral') : comp.group, ungrouped: comp.container ? !comp.parent : comp.ungrouped,
      terms: [], zone: host || null, parent: host || null, padTop: 0, padR: 0, generic: 0, loop: null, host: comp };
    if (host) { host.nodes.push(n); host.items.push(n); } else p.items.push(n);
    p.nodes.push(n);
    p.artifacts.push(n);
    var u = G.unit;
    p.rels.push({ id: 'm' + p.artifacts.length, src: { kind: 'manifest', from: n.key, to: comp.id }, kind: 'manifest', from: n, to: comp, fromTerm: null, toTerm: null, self: false,
      shape: { from: null, to: 'arrow' }, dashed: true, assembly: null, reach: { from: 0, to: u * U.REACH.arrow },
      labels: { from: null, to: null, center: U.plainLabel(guillemets('manifest')) } });
  }

  /* ---------- measuring ---------- */

  function measureLeaf(n) {
    if (n.kind === 'artifact') { U.sizeNode(n); S.sizeIconNode(n); return; }
    var m = S.metrics(), pitch = 2 * m.R + G.labelH + G.pad, side = Math.ceil(n.terms.length / 2);
    var need = Math.max(HM.row, side * pitch + 2 * G.endInset - HM.band - HM.padBottom);
    /* a component with no terminal is its band alone; one with terminals keeps the room they need */
    n.rows = n.terms.length ? [null] : [];
    n.rowHeights = n.terms.length ? [need] : [];
    S.sizeIconNode(n);
  }

  /* the layout keeps room between the layers for the widest terminal label */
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
    S.measureContainer(z, z.label, z.chips, true);
    if (z.terms.length) z.pad = A.zoneMetrics.pad + Math.round(G.unit * 4);
  }

  /* ---------- drawing ---------- */

  function drawContainers(layer, p) {
    p.zones.slice().sort(function (a, b) { return a.depth - b.depth; }).forEach(function (z) { S.drawContainer(layer, z, z.label, z.chips, S.iconComponent); });
  }

  function drawLeaves(layer, p) {
    p.nodes.forEach(function (n) { S.drawIconNode(layer, n, n.kind === 'artifact' ? S.iconArtifact : S.iconComponent); });
  }

  function drawEdges(layer, p) { p.rels.forEach(function (r) { r.linked = S.drawConnector(layer, r); }); }

  /* ---------- the cards under the drawing ---------- */

  var swatch = U.swatch, textSample = U.textSample;

  function nameOf(e, term) {
    var names = [];
    for (var q = e; q; q = q.parent) names.unshift(q.title);
    return names.join(' / ') + (term ? ' . ' + term.name : '');
  }

  function usage(p) {
    var u = { kinds: Object.create(null), stereo: [], seen: Object.create(null), ports: false, ball: false, socket: false, artifact: p.artifacts.length > 0, ungrouped: false };
    p.rels.forEach(function (r) { u.kinds[r.kind] = true; });
    p.nodes.concat(p.zones).forEach(function (e) {
      e.chips.forEach(function (c) { if (!u.seen[c.label]) { u.seen[c.label] = true; u.stereo.push(c.label); } });
      if (e.ungrouped) u.ungrouped = true;
      e.terms.forEach(function (t) {
        if (t.port) u.ports = true;
        if (t.iface && !t.joined) u[t.iface.kind] = true;
      });
    });
    return u;
  }

  function buildLegend(p) {
    var u = usage(p), nodes = [], rel = [], marks = [], groups = [];
    nodes.push({ sample: S.iconSample(S.iconComponent), text: 'A component; one that holds components is a container' });
    if (u.artifact) nodes.push({ sample: S.iconSample(S.iconArtifact), text: 'An artifact: the file or package that manifests a component' });
    KIND_ORDER.forEach(function (k) {
      if (!u.kinds[k]) return;
      var sample = k === 'assembly' ? S.assemblySample() : U.lineSample(k === 'realization' ? 'triangle' : 'arrow', k === 'dependency' || k === 'realization' || k === 'manifest');
      rel.push({ sample: sample, text: KIND_LEGEND[k] });
    });
    if (u.ports) marks.push({ sample: S.portSample(), text: 'A port: where a component meets the outside' });
    if (u.ball) marks.push({ sample: S.stubSample('ball'), text: 'A provided interface (ball)' });
    if (u.socket) marks.push({ sample: S.stubSample('socket'), text: 'A required interface (socket)' });
    var chipW = 0;
    u.stereo.forEach(function (l) { chipW = Math.max(chipW, A.chipWidth(l)); });
    u.stereo.forEach(function (l) { marks.push({ sample: U.chipSample(l, chipW), text: 'Stereotype' }); });
    p.zones.forEach(function (z) { groups.push({ sample: swatch(z.group, false), text: z.label }); });
    if (p.zones.length && u.ungrouped) groups.push({ sample: swatch(0, true), text: 'Outside every container' });
    return [{ title: 'Nodes', items: nodes }, { title: 'Relationships', items: rel }, { title: 'Groups', items: groups }, { title: 'Marks', items: marks }];
  }

  function buildDetails(p) {
    var rows = p.rels.map(function (r) {
      var word = r.kind === 'manifest' ? guillemets('manifest') : KIND_WORDS[r.kind];
      var note = r.src.kind === 'assembly' ? ' (' + p.ifaces[r.src.interface].name + ')' : (r.src.label ? ' (' + r.src.label + ')' : '');
      var dashed = r.dashed ? ' dashed' : '';
      return { link: r.id, cells: [A.h('span', 'cell-data', nameOf(r.from, r.fromTerm)), A.h('span', '', [A.h('span', 'pill' + dashed, word), note]),
        A.h('span', 'cell-data', nameOf(r.to, r.toTerm))] };
    });
    return { title: 'Relationships', columns: ['From', 'Kind', 'To'], rows: rows };
  }

  function buildCounts(p, model) {
    var parts = [];
    if (p.zones.length) parts.push(plural(p.zones.length, 'container'));
    parts.push(plural(model.components.length - p.zones.length, 'component'));
    if (p.artifacts.length) parts.push(plural(p.artifacts.length, 'artifact'));
    var counts = Object.create(null), per = [];
    p.rels.forEach(function (r) { counts[r.kind] = (counts[r.kind] || 0) + 1; });
    KIND_ORDER.forEach(function (k) { if (counts[k]) per.push(plural(counts[k], k)); });
    parts.push(plural(p.rels.length, 'connector') + (per.length ? ' (' + per.join(', ') + ')' : ''));
    return parts;
  }

  /* ---------- view options ---------- */

  function registerOptions(model) {
    var hasDeps = (model.connectors || []).some(function (r) { return r.kind === 'dependency' || r.kind === 'realization'; });
    var hasArtifacts = model.components.some(function (c) { return (c.artifacts || []).length; });
    A.viewOptions([
      { id: 'detail', type: 'choice', label: 'Detail', value: 'all', options: [
        { value: 'all', label: 'All details', key: '1' },
        { value: 'no-artifacts', label: 'Without artifacts', key: '2' },
        { value: 'names', label: 'Names only', key: '3' }].filter(function (o) { return hasArtifacts || o.value !== 'no-artifacts'; }) },
      { id: 'deps', type: 'switch', label: 'Dependencies', value: true, key: 'd', hidden: !hasDeps }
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

  /* the grid keeps room for the terminals beyond the boxes */
  function grid(p) {
    var gx = G.gridGapX, gy = G.gridGapY;
    G.gridGapX = Math.round(gx * p.spaceScale * 1.2);
    G.gridGapY = Math.round(gy * p.spaceScale * 1.2);
    try { return p.zones.length ? U.layoutGridNested(p) : U.layoutGrid(p); } finally { G.gridGapX = gx; G.gridGapY = gy; }
  }

  U.diagram({
    type: 'uml-component-diagram',
    title: 'UML component diagram',
    notices: {
      failed: 'the components are arranged in a grid that keeps their nesting.',
      unavailable: 'the components are arranged in a grid that keeps their nesting and the connectors are simple paths.'
    },
    start: function (model, geometry) {
      G = geometry;
      registerOptions(model);
      return { detail: DETAILS.indexOf(A.view.detail) >= 0 ? A.view.detail : 'all', deps: A.view.deps !== false };
    },
    prepare: prepare,
    measure: function (p) { p.nodes.forEach(measureLeaf); p.zones.forEach(measureZone); widen(p); },
    grid: grid,
    fit: S.place,
    place: function (p) { U.placeLabels(p); S.placeSymbols(p); S.clearLabels(p); },
    around: function (p, run) { return U.bestDirection(p, run); },
    extent: S.terminalBoxes,
    layers: [{ cls: 'containers', draw: drawContainers }, { cls: 'edges', draw: drawEdges }, { cls: 'leaves', draw: drawLeaves },
      { cls: 'terminals', draw: S.drawTerminals }],
    node: function (e) {
      var kind = e.kind === 'artifact' ? 'Artifact ' : 'Component ';
      return { id: e.key, ref: e.kind === 'artifact' ? e.key : e.id, label: kind + e.title, aria: kind + e.title + ': pin its highlight' };
    },
    link: function (r) {
      var word = r.kind === 'manifest' ? 'manifests' : KIND_WORDS[r.kind];
      return { label: nameOf(r.from, r.fromTerm) + ' ' + word + ' ' + nameOf(r.to, r.toTerm) };
    },
    highlight: registerPorts,
    counts: buildCounts,
    legend: buildLegend,
    table: buildDetails
  });
})();
