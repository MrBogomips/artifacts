/* Views in place of a drawing: the body of a type whose page is HTML (tables, columns, a timeline) and
   not one drawing. A type that wants it lists shared/page/views.js in the "shared" list of its metadata,
   so a diagram page carries none of this. The page keeps its bar, side panel, themes, comments and
   decision; there is no zoom, fit or pan, and the frame scrolls.

   A type registers once, instead of A.register:

     A.views.register(type, {
       views    [{ id, label(), draw(m) }]  the tabs of the bar; label gives the text in the page's language
                (the language is known only when the page starts), draw the view's HTML (a string). The tab
                is routed by the page's hash (#<id>), the first is the default
       derive   (model) -> m              what the views draw (the model with what is computed from it)
       figures  (m) -> html               the strip under the bar: figures
       filters  (m) -> html               the strip: filters (form controls keep their focus on a redraw)
       panels   [{ id, label(m), draw(m), when(m), order }]  tabs of the side panel, the tabs of edit.js between
       open     (m) -> panel id | null    the tab open at start, on a wide window only
       pick     (key, m) -> { kind, title, html } | null   the card of the picked element, above the tab
       label    (key, m) -> text | null   the name of an element, null when the model has none such
       meta     (m) -> text               the line next to the title (optional)
       hint     () -> text                the Help card's line (optional)
     })

   An element of a view that can be picked carries data-pick="<kind>:<id>" (and tabindex="0"): a click, or
   Enter, opens its card; the same key names it in a comment and in an edit. HTML is built as a string:
   escape every model text with A.esc. A redraw leaves the control in use alone (A.fill).
   No style value lives here: the look is page.css and views.css. */
(function () {
  'use strict';

  var A = window.Artifact;
  A.bodyViews = true;
  document.body.classList.add('views-body');

  var spec = null, m = null, picked = null, built = false, firstDraw = true;

  function byId(id) { return document.getElementById(id); }
  function quote(key) { return window.CSS && CSS.escape ? CSS.escape(key) : key.replace(/"/g, '\\"'); }
  function drawnEl(key) { return document.querySelector('#drawing [data-pick="' + quote(key) + '"]'); }

  /* ---------- the picked element ---------- */

  function info(key) {
    var i = key.indexOf(':'), title = i > 0 && spec.label ? spec.label(key, m) : null;
    if (title === null || title === undefined) return null;
    return { key: key, kind: key.slice(0, i), ref: key.slice(i + 1), title: title, el: drawnEl(key), openable: true };
  }

  function notify(via) {
    if (A.hl.onPin) A.hl.onPin(picked ? info(picked) : null, via || 'api');
  }

  /* the card above the tab, drawn from the model as it is now */
  function update() {
    Array.prototype.forEach.call(document.querySelectorAll('#drawing .is-picked'), function (e) { e.classList.remove('is-picked'); });
    if (!picked) { A.panel.pick(false); return; }
    var card = spec.pick(picked, m);
    if (!card) { picked = null; A.panel.pick(false); notify(null); return; }
    Array.prototype.forEach.call(document.querySelectorAll('#drawing [data-pick="' + quote(picked) + '"]'), function (e) { e.classList.add('is-picked'); });
    byId('pick-title').textContent = card.title;
    byId('pick-links').textContent = '';
    A.fill(byId('pick-body'), '<p class="card-kind">' + A.esc(card.kind) + '</p>' + card.html);
    A.panel.pick(true);
  }

  function setPick(key, via) {
    if (picked !== key) { picked = key; notify(via); }
    update();
  }

  A.hl.use({
    info: function (key) { return info(key); },
    pinnedInfo: function () { return picked ? info(picked) : null; },
    pick: function (key) { setPick(key, 'api'); },
    touching: function () { return []; },
    clear: function () { if (!picked) return; picked = null; update(); notify(null); },
    isPinned: function () { return !!picked; }
  });

  function pickTarget(ev) {
    var el = ev.target.closest && ev.target.closest('[data-pick]');
    return el && !(ev.target.closest('select, input, textarea, label')) ? el : null;
  }

  document.addEventListener('click', function (ev) {
    var el = pickTarget(ev);
    if (el && spec) { ev.preventDefault(); setPick(el.getAttribute('data-pick'), 'pointer'); }
  });
  document.addEventListener('keydown', function (ev) {
    if ((ev.key !== 'Enter' && ev.key !== ' ') || !spec) return;
    var el = pickTarget(ev);
    if (el && !/^(BUTTON|A)$/.test(el.tagName) && el === ev.target) { ev.preventDefault(); setPick(el.getAttribute('data-pick'), 'key'); }
  });

  /* ---------- the page ---------- */

  function viewId() {
    var h = location.hash.slice(1);
    return spec.views.some(function (v) { return v.id === h; }) ? h : spec.views[0].id;
  }

  function setup() {
    built = true;
    var head = document.querySelector('.page-head'), strip = A.h('div', 'strip', [A.h('div', 'strip-figures', []), A.h('div', 'strip-filters', [])]);
    strip.id = 'strip';
    strip.firstChild.id = 'strip-figures';
    strip.lastChild.id = 'strip-filters';
    head.parentNode.insertBefore(strip, head.nextSibling);
    A.viewOptions([{ id: 'view', type: 'choice', label: A.t('Views'), value: viewId(),
      options: spec.views.map(function (v) { return { value: v.id, label: v.label() }; }) }]);
    A.panel.tabs((spec.panels || []).map(function (p, i) {
      return { id: p.id, order: p.order === undefined ? 10 * (i + 1) : p.order,
        label: function () { return p.label(m); }, draw: function () { return p.draw(m); },
        when: p.when ? function () { return p.when(m); } : null };
    }));
    if (spec.hint) A.setHint(spec.hint());
    window.addEventListener('hashchange', function () {
      A.view.view = viewId();
      A.viewOptions.sync();
      A.redraw();
    });
  }

  function render(model, mount) {
    m = spec.derive ? spec.derive(model) : model;
    if (!built) setup();
    var view = spec.views.filter(function (v) { return v.id === A.view.view; })[0] || spec.views[0];
    var figures = spec.figures ? spec.figures(m) : '', filters = spec.filters ? spec.filters(m) : '';
    A.fill(byId('strip-figures'), figures);
    A.fill(byId('strip-filters'), filters);
    byId('strip').hidden = !figures && !filters;
    A.fill(mount, view.draw(m));
    A.setMeta(spec.meta ? spec.meta(m) : '');
    update();
    A.panel.refresh();
    if (firstDraw) {
      firstDraw = false;
      var open = window.innerWidth > 900 && spec.open ? spec.open(m) : null;
      if (open) A.panel.show(open);
    }
    if (location.hash.slice(1) !== view.id) {
      try { history.replaceState(null, '', '#' + view.id); } catch (e) { /* a frame without an address */ }
    }
  }

  /* a model's date (YYYY-MM-DD) as the page's language writes it: 16 Oct 2026, 16/10/2026; '' without one */
  A.date = function (iso) {
    if (!iso) return '';
    if (A.lang !== 'en') return iso.split('-').reverse().join('/');
    return new Date(iso + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  };

  A.views = {
    register: function (type, s) { spec = s; A.register(type, render); },
    /* the model the views draw now (the derived one), for the labels of an edit list */
    current: function () { return m; }
  };
})();
