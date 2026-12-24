/* UML graph diagram driver, shared by the types that draw boxes joined by connectors (class, object,
   package, use case, communication diagram, and the ones that follow). A type calls
   Artifact.uml.diagram(spec) once; the driver registers the renderer with the page core and runs what
   every such type does in the same order: the view and its options, the model preparation, the
   measuring, the layout with its notices when the library is missing or fails, the connector routes,
   the label placement, the line hops, the drawing in layers, the highlight, the counts line, the legend
   and the table. Loaded after uml-layout.js and uml-notation.js (assets/<type>.json lists the three
   under "shared"); a type keeps only what is its own.

   The spec (a function marked * is optional):
     type        the artifact type, as the page names it ("uml-class-diagram")
     title       the drawing's accessible name after the model's title ("UML class diagram")
     start(model, G)  called first with the geometry (U.geometry()): keep G, register the view options
                 (A.viewOptions), return the view (what A.view says, checked)
     prepare(model, view)  returns the drawing model p (see uml-layout.js); p.nodes hold the boxes,
                 p.rels the connectors, p.zones the groups
     measure(p, view)  size every node; call U.reserveLoops(p) for self connectors
     notices     {failed, unavailable}: the end of the sentence that tells why the layout is a grid
     grid(p)*    the fallback layout (default U.layoutGrid)
     around(p, run)*  wraps the layout: it calls run(p), which returns the promise of the size and says, once, why the
                 layout is a grid when the library fails; run.trial(p) is a silent attempt with the library that rejects when it
                 fails, run.grid(p) a silent attempt with the grid
     fit(p)*     after the layout, before the routes (the fitting of connector ends to a shape)
     place(p)*   places the labels (default U.placeLabels); it may move the whole drawing in
     layers      [{cls, draw(layer, p)}] in drawing order, each one <g class=cls> of the svg; the
                 connector layer is {cls: 'edges', draw: U.drawEdges}, which keeps each connector's
                 elements in r.linked
     extent(p)*  boxes {x, y, w, h} that the drawing must also contain (the labels of the connectors
                 and the nodes and zones are counted already)
     node(n)     describes a node for the highlight: {id, ref, label, aria}; id: its id in the highlight
                 (what a connector names as its end), ref: the model's id or name, label: the readable
                 name, aria: the accessible name (a text inside the drawing)
     link(r)     {label, els*} for a connector: the readable label ("place order includes log in") and
                 the elements to light (default r.linked); its ref is the model's id, if it has one
     highlight(p)*  more highlight entries after the nodes and connectors (the messages of a link)
     counts(p, model)  the parts of the counts line: groups, nodes, connectors
     legend(p, view, model)  the sections of the legend card
     table(p)    {title, columns, rows} of the table under the drawing; with no row the card stays hidden
   No style value lives here. */
(function () {
  'use strict';
  var A = window.Artifact;
  var U = (A.uml = A.uml || {});

  /* ---------- helpers a type calls ---------- */

  /* the width that the labels of a loop take right of its node: the widest end label, and the name when
     the loop stacks its labels */
  function loopLabelWidth(r) {
    return Math.max(r.labels.from ? r.labels.from.w : 0, r.labels.to ? r.labels.to.w : 0, r.stackLabels ? r.labels.center.w : 0);
  }

  /* Keep room right of a node for each loop it carries. width(r): the room of the labels (default: the
     widest end label). */
  U.reserveLoops = function (p, width) {
    var G = U.G;
    p.rels.forEach(function (r) {
      if (!r.self) return;
      r.from.loop = r;
      var w = (width || loopLabelWidth)(r);
      r.from.padR += G.loopW + (w ? Math.ceil(w + G.pad * 2) : 0);
    });
  };

  /* the zones of a type that draws them with A.zone */
  U.drawZones = function (layer, p) {
    p.zones.forEach(function (z) {
      layer.appendChild(A.zone({ x: z.x, y: z.y, width: z.w, height: z.h, group: z.group, label: z.label }));
    });
  };

  /* the connectors: each one's elements stay in r.linked, its group first */
  U.drawEdges = function (layer, p) {
    p.rels.forEach(function (r) { r.linked = U.drawConnector(layer, r); });
  };

  /* ---------- the layout ---------- */

  function layout(spec, p) {
    var grid = spec.grid || U.layoutGrid, say = spec.notices, told = false;
    function tell(text) { if (!told) { told = true; A.notice(text); } } /* one notice, whatever the number of attempts */
    function run(q) {
      if (typeof window.ELK === 'function') {
        return U.layoutElk(q).catch(function (err) {
          tell('Automatic layout failed (' + (err && err.message ? err.message : err) + '), so ' + say.failed);
          return grid(q);
        });
      }
      tell('Automatic layout was unavailable (the layout library could not be loaded), so ' + say.unavailable);
      return Promise.resolve(grid(q));
    }
    /* a trial of the library: rejects when it cannot run, and says nothing; run(q) is the layout that counts */
    run.trial = function (q) {
      return typeof window.ELK === 'function' ? U.layoutElk(q) : Promise.reject(new Error('the layout library is unavailable'));
    };
    /* the type's own grid as a trial: never fails */
    run.grid = function (q) { return Promise.resolve(grid(q)); };
    return spec.around ? spec.around(p, run) : run(p);
  }

  /* the route of every connector: its points, or the loop of a self connector */
  U.setRoutes = function (p) {
    p.rels.forEach(function (r) { r.route = r.self ? U.loopPoints(r.from) : r.points; });
  };

  function setHops(p) {
    var sets = A.hops(p.rels.map(function (r) { return r.route; }));
    p.rels.forEach(function (r, i) { r.hops = sets[i]; });
  }

  /* ---------- the size of the drawing ---------- */

  function extentOf(p, size, spec) {
    var margin = U.G.margin, w = size.width, h = size.height;
    function take(b) { w = Math.max(w, b.x + b.w + margin); h = Math.max(h, b.y + b.h + margin); }
    p.nodes.forEach(function (n) { take({ x: n.x, y: n.y, w: n.w + (n.padR || 0), h: n.h }); });
    p.zones.forEach(take);
    p.rels.forEach(function (r) {
      ['from', 'to', 'center'].forEach(function (k) { if (r.labels[k] && r.labels[k].at) take(r.labels[k].at); });
    });
    if (spec.extent) spec.extent(p).forEach(take);
    return { w: Math.ceil(w), h: Math.ceil(h) };
  }

  /* ---------- the highlight ---------- */

  /* ref: the model's id or name (the key is made from it); label: the accessible name; title: what a
     panel calls the element. A connector with no id of its own has its key made by the page core from
     the refs of its ends. */
  function registerNode(spec, n) {
    var d = spec.node(n);
    A.hl.node(d.id, n.el, { ref: d.ref, label: d.aria, title: d.label });
  }

  function registerLink(spec, r) {
    var from = spec.node(r.from), to = spec.node(r.to), d = spec.link(r);
    A.hl.link(r.id, from.id, to.id, { els: d.els || r.linked, ref: r.src && r.src.id, title: d.label });
  }

  function highlight(spec, p, svg) {
    A.hl.bind(svg);
    p.zones.filter(function (z) { return z.isZone; }).concat(p.nodes).forEach(function (n) { registerNode(spec, n); });
    p.rels.forEach(function (r) { registerLink(spec, r); });
    if (spec.highlight) spec.highlight(p);
  }

  /* ---------- the page ---------- */

  function cards(spec, p, view, model) {
    A.setMeta(spec.counts(p, model).join(' · '));
    A.legend(spec.legend(p, view, model));
    var t = spec.table(p);
    A.details(t.rows.length ? t : { title: t.title, columns: [], rows: [] });
  }

  function draw(spec, p, view, model, mount, size) {
    var layers = spec.layers.map(function (l) { return A.el('g', { 'class': l.cls }); });
    if (spec.fit) spec.fit(p, size);
    U.setRoutes(p);
    (spec.place || U.placeLabels)(p);
    setHops(p);
    spec.layers.forEach(function (l, i) { l.draw(layers[i], p); });
    var e = extentOf(p, size, spec);
    var svg = A.el('svg', { xmlns: 'http://www.w3.org/2000/svg', width: e.w, height: e.h, viewBox: '0 0 ' + e.w + ' ' + e.h,
      role: 'img', 'aria-label': model.title + ': ' + spec.title }, layers);
    mount.appendChild(svg);
    highlight(spec, p, svg);
    cards(spec, p, view, model);
  }

  U.diagram = function (spec) {
    A.register(spec.type, function (model, mount) {
      var view = spec.start(model, U.geometry());
      var p = spec.prepare(model, view);
      U.last = p; /* the laid-out drawing, for the structural checks of the tests */
      spec.measure(p, view);
      return layout(spec, p).then(function (size) { draw(spec, p, view, model, mount, size); });
    });
  };
})();
