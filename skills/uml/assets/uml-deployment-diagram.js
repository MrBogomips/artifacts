/* UML deployment diagram renderer: draws a deployment diagram model as three-dimensional nodes (a box
   with a top and a right face; a device or an execution environment carries its keyword as a chip), a
   node that holds nodes or artifacts as a larger box in the zone ground of its group with its content
   inside, artifacts with the page icon, the components they manifest, deployment specifications (a
   header-band node listing properties), communication paths with their protocol and multiplicities,
   dependencies, and the legend, the counts line and the connectors table. Registered with the page core
   under the type "uml-deployment-diagram"; the layout and the notation it shares are in shared/uml/
   (uml-layout.js, uml-notation.js, uml-structure.js and the driver uml-diagram.js, loaded before this
   file). The page offers three levels of detail and a switch for dependencies (view options). No style
   value lives here. */
(function () {
  'use strict';
  var A = window.Artifact;
  var U = A.uml;
  var S = U.structure;

  var G = null;
  var plural = U.plural, guillemets = U.guillemets, multWords = U.multWords;

  var DETAILS = ['all', 'no-specs', 'names'];
  var KIND_ORDER = ['path', 'manifest', 'dependency', 'specification'];
  var KIND_WORDS = { path: 'communicates with', manifest: 'manifests', dependency: 'depends on', specification: 'is specified by' };
  var KIND_LEGEND = {
    path: 'Communication path: two nodes exchange data, the protocol in guillemets',
    manifest: guillemets('manifest') + ': the artifact is the physical form of the component',
    dependency: 'Dependency: the client uses the supplier',
    specification: 'A deployment specification is a dependency of the artifact it points to'
  };
  var KIND_CHIP = { device: 'device', environment: 'execution environment' };

  /* ---------- model preparation ---------- */

  function chipsOf(list) { return (list || []).map(function (s) { return { label: guillemets(s), role: 'stereotype' }; }); }

  function entity(key, title, extra) {
    var e = { key: key, name: key, title: title, label: title, chips: [], rows: [], rowHeights: [], group: 0, ungrouped: false, terms: [],
      padTop: 0, padR: 0, generic: 0, loop: null, zone: null, parent: null };
    Object.keys(extra || {}).forEach(function (k) { e[k] = extra[k]; });
    return e;
  }

  function prepare(model, view) {
    var ents = Object.create(null), nodes = [], zones = [], rootItems = [], hosts = Object.create(null), groupNo = 0, i;
    (model.nodes || []).forEach(function (n) { if (n.parent) hosts[n.parent] = true; });
    (model.artifacts || []).forEach(function (a) { hosts[a.node] = true; });
    var hasContainers = Object.keys(hosts).length > 0;
    model.nodes.forEach(function (n) {
      var chips = (KIND_CHIP[n.kind] ? [{ label: guillemets(KIND_CHIP[n.kind]), role: 'stereotype' }] : []).concat(chipsOf(n.stereotypes));
      var e = entity('n:' + n.id, n.name, { id: n.id, src: n, kind: 'node', chips: chips, container: !!hosts[n.id], box3d: true });
      if (e.container) { groupNo++; e.group = groupNo; e.isZone = true; e.nodes = []; e.items = []; zones.push(e); } else nodes.push(e);
      ents[n.id] = e;
    });
    model.nodes.forEach(function (n) {
      var e = ents[n.id], par = n.parent ? ents[n.parent] : null;
      e.parent = par;
      if (!e.container) e.zone = par;
      attach(e, par, rootItems);
    });
    nodes.forEach(function (e) {
      if (e.parent) e.group = e.parent.group; else if (hasContainers) { e.group = 'neutral'; e.ungrouped = true; }
    });
    var p = { nodes: nodes, rels: [], zones: zones, zoneById: Object.create(null), ents: ents, items: rootItems, view: view, direction: 'RIGHT', edgeEdge: 2 * G.unit, counts: { artifact: 0, component: 0, specification: 0 } };
    zones.forEach(function (z) { p.zoneById[z.id] = z; var d = 0, q = z.parent; while (q) { d++; q = q.parent; } z.depth = d; });
    var plain = view.detail !== 'names';
    if (plain) {
      (model.components || []).forEach(function (c) {
        var e = entity('c:' + c.id, c.name, { id: c.id, src: c, kind: 'component', group: hasContainers ? 'neutral' : 0, ungrouped: hasContainers });
        ents[c.id] = e; nodes.push(e); rootItems.push(e); p.counts.component++;
      });
      (model.artifacts || []).forEach(function (a) {
        var host = ents[a.node];
        var e = entity('a:' + a.id, a.name, { id: a.id, src: a, kind: 'artifact', chips: chipsOf(a.stereotypes), group: host.group, zone: host, parent: host });
        ents[a.id] = e; nodes.push(e); attach(e, host, rootItems); p.counts.artifact++;
      });
      if (view.detail === 'all') {
        (model.specifications || []).forEach(function (s) {
          var art = ents[s.artifact], host = art.parent;
          var rows = s.properties.map(function (pr) { return { lead: '', name: pr.name, rest: '= ' + pr.value, isStatic: false, italic: false }; });
          var e = entity('s:' + s.id, s.name || art.title + ' properties', { id: s.id, src: s, kind: 'specification', chips: [{ label: guillemets('deployment spec'), role: 'stereotype' }],
            rows: rows, rowHeights: rows.map(function () { return A.headerMetrics.row; }), group: art.group, ungrouped: art.ungrouped, zone: host, parent: host });
          ents[s.id] = e; nodes.push(e); attach(e, host, rootItems); p.counts.specification++;
        });
      }
    }
    var no = 0;
    function add(rel) { rel.id = 'r' + no++; p.rels.push(rel); }
    (model.paths || []).forEach(function (r) { add(pathRel(r, ents)); });
    if (plain) {
      (model.artifacts || []).forEach(function (a) {
        (a.manifests || []).forEach(function (c) { add(plainRel('manifest', ents[a.id], ents[c], guillemets('manifest'), true, 'arrow', { kind: 'manifest', from: a.id, to: c })); });
      });
      if (view.deps) {
        (model.dependencies || []).forEach(function (r) { add(plainRel('dependency', ents[r.from], ents[r.to], r.label, true, 'arrow', r)); });
      }
      if (view.detail === 'all') {
        (model.specifications || []).forEach(function (s) { add(plainRel('specification', ents[s.id], ents[s.artifact], null, true, 'arrow', { kind: 'specification', from: s.id, to: s.artifact })); });
      }
    }
    return p;
  }

  function attach(e, par, rootItems) {
    if (par) { par.items.push(e); if (!e.container) par.nodes.push(e); } else rootItems.push(e);
  }

  function pathRel(r, ents) {
    var text = (r.protocol ? guillemets(r.protocol) : '') + (r.protocol && r.label ? ' ' : '') + (r.label || '');
    return { src: r, kind: 'path', from: ents[r.from], to: ents[r.to], self: false, shape: { from: null, to: null }, dashed: false,
      reach: { from: 0, to: 0 }, labels: { from: U.endLabel(r.fromMultiplicity ? { multiplicity: r.fromMultiplicity } : null),
        to: U.endLabel(r.toMultiplicity ? { multiplicity: r.toMultiplicity } : null), center: text ? roomy(U.plainLabel(text)) : null } };
  }

  /* a label between two boxes keeps clear of the depth of their faces */
  function roomy(lab) { lab.w += 2 * S.metrics().depth; return lab; }

  function plainRel(kind, from, to, text, dashed, end, src) {
    var shape = { from: null, to: end };
    return { src: src, kind: kind, from: from, to: to, self: false, shape: shape, dashed: dashed,
      reach: { from: 0, to: end ? G.unit * U.REACH[end] : 0 }, labels: { from: null, to: null, center: text ? U.plainLabel(text) : null } };
  }

  /* ---------- measuring ---------- */

  function measure(e) {
    if (e.kind === 'node') S.sizeBox3d(e);
    else if (e.kind === 'component' || e.kind === 'artifact') { e.rows = []; e.rowHeights = []; S.sizeIconNode(e); }
    else U.sizeNode(e);
  }

  function measureZone(z) { S.measureContainer(z, z.label, z.chips, false); }

  /* ---------- drawing ---------- */

  function drawBoxes(layer, p) {
    p.zones.slice().sort(function (a, b) { return a.depth - b.depth; }).forEach(function (z) {
      z.container = true;
      S.drawBox3d(layer, z, z.label, z.chips, null);
    });
  }

  function drawLeaves(layer, p) {
    p.nodes.forEach(function (n) {
      if (n.kind === 'node') S.drawBox3d(layer, n, n.title, n.chips, null);
      else if (n.kind === 'artifact') S.drawIconNode(layer, n, S.iconArtifact);
      else if (n.kind === 'component') S.drawIconNode(layer, n, S.iconComponent);
      else U.drawNode(layer, n);
    });
  }

  /* ---------- the cards under the drawing ---------- */

  var swatch = U.swatch;

  function usage(p) {
    var u = { kinds: Object.create(null), stereo: [], seen: Object.create(null), mults: false, ungrouped: false };
    p.rels.forEach(function (r) { u.kinds[r.kind] = true; if (r.labels.from || r.labels.to) u.mults = true; });
    p.nodes.concat(p.zones).forEach(function (e) {
      e.chips.forEach(function (c) { if (!u.seen[c.label]) { u.seen[c.label] = true; u.stereo.push(c.label); } });
      if (e.ungrouped) u.ungrouped = true;
    });
    return u;
  }

  function buildLegend(p) {
    var u = usage(p), nodes = [], rel = [], marks = [], groups = [];
    nodes.push({ sample: S.box3dSample(1, false), text: 'A node; one that holds nodes or artifacts is a larger box around them' });
    if (p.counts.artifact) nodes.push({ sample: S.iconSample(S.iconArtifact), text: 'An artifact deployed on the node it stands in' });
    if (p.counts.component) nodes.push({ sample: S.iconSample(S.iconComponent), text: 'A component that an artifact manifests' });
    KIND_ORDER.forEach(function (k) {
      if (!u.kinds[k]) return;
      rel.push({ sample: U.lineSample(k === 'path' ? null : 'arrow', k !== 'path'), text: KIND_LEGEND[k] });
    });
    var chipW = 0;
    u.stereo.forEach(function (l) { chipW = Math.max(chipW, A.chipWidth(l)); });
    u.stereo.forEach(function (l) {
      marks.push({ sample: U.chipSample(l, chipW), text: l === guillemets('device') ? 'A device: a node that is physical hardware' :
        l === guillemets('execution environment') ? 'An execution environment: software that runs artifacts' :
        l === guillemets('deployment spec') ? 'A deployment specification: how the artifact is deployed' : 'Stereotype' });
    });
    if (u.mults) {
      var mw = Math.ceil(A.textWidth('0..*', 't-data')) + 2;
      marks.push({ sample: U.textSample(mw, '0..*', 't-data'), text: 'At a path end: how many nodes (1, 0..1, 0..*, 1..*)' });
    }
    p.zones.forEach(function (z) { groups.push({ sample: swatch(z.group, false), text: z.label }); });
    if (p.zones.length && u.ungrouped) groups.push({ sample: swatch(0, true), text: 'Outside every node that holds others' });
    return [{ title: 'Nodes', items: nodes }, { title: 'Relationships', items: rel }, { title: 'Groups', items: groups }, { title: 'Marks', items: marks }];
  }

  function path(e) {
    var names = [];
    for (var q = e; q; q = q.parent) names.unshift(q.title);
    return names.join(' / ');
  }

  function endWords(m) { return m ? multWords(m) : ''; }

  function buildDetails(p) {
    var rows = p.rels.map(function (r) {
      var word = r.kind === 'manifest' ? guillemets('manifest') : KIND_WORDS[r.kind];
      var note = r.kind === 'path' ? (r.src.protocol ? ' ' + guillemets(r.src.protocol) : '') + (r.src.label ? ' (' + r.src.label + ')' : '') :
        (r.kind === 'dependency' && r.src.label ? ' (' + r.src.label + ')' : '');
      return { link: r.id, cells: [A.h('span', 'cell-data', path(r.from)), A.h('span', '', [A.h('span', 'pill' + (r.dashed ? ' dashed' : ''), word), note]),
        A.h('span', 'cell-data', path(r.to)), endWords(r.src.fromMultiplicity), endWords(r.src.toMultiplicity)] };
    });
    return { title: 'Relationships', columns: ['From', 'Kind', 'To', 'At source', 'At target'], rows: rows };
  }

  function buildCounts(p, model) {
    var parts = [plural(model.nodes.length, 'node')];
    if (p.counts.artifact) parts.push(plural(p.counts.artifact, 'artifact'));
    if (p.counts.component) parts.push(plural(p.counts.component, 'component'));
    if (p.counts.specification) parts.push(plural(p.counts.specification, 'specification'));
    var counts = Object.create(null), per = [];
    p.rels.forEach(function (r) { counts[r.kind] = (counts[r.kind] || 0) + 1; });
    KIND_ORDER.forEach(function (k) { if (counts[k]) per.push(plural(counts[k], k === 'path' ? 'path' : k)); });
    parts.push(plural(p.rels.length, 'connector') + (per.length ? ' (' + per.join(', ') + ')' : ''));
    return parts;
  }

  /* ---------- view options ---------- */

  function registerOptions(model) {
    var hasSpecs = (model.specifications || []).length > 0;
    var hasDeps = (model.dependencies || []).length > 0;
    A.viewOptions([
      { id: 'detail', type: 'choice', label: 'Detail', value: 'all', options: [
        { value: 'all', label: 'All details', key: '1' },
        { value: 'no-specs', label: 'Without specifications', key: '2' },
        { value: 'names', label: 'Names only', key: '3' }].filter(function (o) { return hasSpecs || o.value !== 'no-specs'; }) },
      { id: 'deps', type: 'switch', label: 'Dependencies', value: true, key: 'd', hidden: !hasDeps }
    ]);
  }

  /* the grid keeps room between its columns for the widest label of a connector */
  function grid(p) {
    var gx = G.gridGapX, wide = 0;
    p.rels.forEach(function (r) { if (r.labels.center) wide = Math.max(wide, r.labels.center.w); });
    G.gridGapX = Math.max(gx, Math.ceil(wide + 4 * G.pad));
    try { return p.zones.length ? U.layoutGridNested(p) : U.layoutGrid(p); } finally { G.gridGapX = gx; }
  }

  U.diagram({
    type: 'uml-deployment-diagram',
    title: 'UML deployment diagram',
    notices: {
      failed: 'the nodes are arranged in a grid that keeps their nesting.',
      unavailable: 'the nodes are arranged in a grid that keeps their nesting and the connectors are simple paths.'
    },
    start: function (model, geometry) {
      G = geometry;
      registerOptions(model);
      return { detail: DETAILS.indexOf(A.view.detail) >= 0 ? A.view.detail : 'all', deps: A.view.deps !== false };
    },
    prepare: prepare,
    measure: function (p) { p.nodes.forEach(measure); p.zones.forEach(measureZone); },
    grid: grid,
    around: function (p, run) { return U.bestDirection(p, run, null, null, { grid: true }); },
    place: function (p) { U.placeLabels(p); S.clearLabels(p); },
    layers: [{ cls: 'boxes', draw: drawBoxes }, { cls: 'edges', draw: U.drawEdges }, { cls: 'leaves', draw: drawLeaves }],
    node: function (e) {
      var word = { node: 'Node ', artifact: 'Artifact ', component: 'Component ', specification: 'Specification ' }[e.kind];
      return { id: e.key, ref: e.id, label: word + path(e), aria: word + path(e) + ': pin its highlight' };
    },
    link: function (r) { return { label: path(r.from) + ' ' + KIND_WORDS[r.kind] + ' ' + path(r.to) }; },
    counts: buildCounts,
    legend: buildLegend,
    table: buildDetails
  });
})();
