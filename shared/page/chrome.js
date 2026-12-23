/* Page chrome of an artifact page, shared by every artifact type: the Dark mode toggle, the zoom
   controls (buttons, Ctrl or Cmd with the wheel, pinch, drag to pan), the keyboard shortcuts, the
   view options of an artifact type, the counts line in the bar, and the side panel that holds the
   legend, the details table and the help.
   The page is one window-high column: the bar, the drawing frame (it scrolls on its own and opens
   fitted) and the panel beside it. A renderer that scrolls the drawing uses A.scroller, never the window.
   Loaded after core.js, whose boot sequence calls A.chrome.init / reset / drawn.
   No style value lives here: colors, fonts and geometry come from the role classes of page.css. */
(function () {
  'use strict';

  var A = window.Artifact;
  var STORE_KEY = 'artifacts.colorMode';
  var ZOOM_MIN = 0.3, ZOOM_MAX = 3, ZOOM_STEP = 1.2;
  var START_MIN = 0.6; /* a drawing opens fitted, but never smaller than this */
  var REVEAL_MARGIN = 24; /* room kept around an element that is brought into view */
  var root = document.documentElement;

  function byId(id) { return document.getElementById(id); }

  /* A small HTML helper for cells and rows: tag, class, text or child nodes. */
  A.h = function (tag, cls, content) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    (Array.isArray(content) ? content : [content]).forEach(function (c) {
      if (c === null || c === undefined) return;
      e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    });
    return e;
  };

  /* Text for HTML built as a string (the views of views.js and the cards of the panel). */
  A.esc = function (s) {
    return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };

  /* Put `content` (an HTML string or a node) into `box` and leave the control in use alone: a text field,
     a number or a range being edited makes the call a no-op (false); any other control that held the focus
     gets it back, found by its id or its data-pick. With A.fill.untouched (edit.js, after Tab) a text field
     is drawn again as well, unless something was typed in it meanwhile. A date is drawn again with what was
     typed in it, unless it is half typed. */
  var filling = false;
  /* a field that is replaced loses the focus: that is no one leaving it, and no type may take its value */
  ['focusout', 'change'].forEach(function (name) {
    window.addEventListener(name, function (ev) { if (filling) ev.stopImmediatePropagation(); }, true);
  });
  A.fill = function (box, content) {
    var a = document.activeElement, inside = !!a && a !== box && box.contains(a);
    var date = inside && a.matches('input[type=date]'), half = date && a.validity.badInput;
    var typed = inside && a.matches('textarea, input') && (half || a.value !== a.defaultValue), value = a && a.value;
    if (half || (typed && A.fill.untouched && a.matches('textarea, input[type=text], input[type=number], input[type=search], input[type=date]'))) return false;
    if (inside && !A.fill.untouched && a.matches('textarea, input[type=range], input[type=search], input[type=number]')) return false;
    var id = inside && a.id, key = inside && a.getAttribute('data-pick');
    /* the same text as last time: leave what is there (a press, a scroll position, a typed value stay put) */
    if (typeof content === 'string' && box.__filled === content) return true;
    box.__filled = typeof content === 'string' ? content : null;
    filling = true;
    try {
      if (typeof content === 'string') box.innerHTML = content;
      else { box.textContent = ''; if (content) box.appendChild(content); }
    } finally { filling = false; }
    var back = (id && byId(id)) || (key && box.querySelector('[data-pick="' + (window.CSS && CSS.escape ? CSS.escape(key) : key) + '"]'));
    if (back && date && typed) back.value = value;
    if (back) back.focus({ preventScroll: true });
    if (back && A.fill.untouched && back.matches('input[type=text], input[type=number], input[type=search]')) back.select(); /* as Tab does */
    return true;
  };

  /* ---------- the Dark mode toggle (VC-6) ----------
     With no stored choice the page follows the system preference: data-theme stays unset, the theme's
     media-query block applies, and the toggle shows what the system prefers. Toggling stores the
     choice (when storage allows) and sets data-theme on the root element. A stored "system" from an
     earlier version counts as no choice. */

  function storedChoice() {
    try {
      var v = window.localStorage.getItem(STORE_KEY);
      return v === 'light' || v === 'dark' ? v : null;
    } catch (e) {
      return null; /* storage blocked or unavailable: follow the system */
    }
  }

  function storeChoice(mode) {
    try { window.localStorage.setItem(STORE_KEY, mode); }
    catch (e) { /* storage unavailable: the choice lasts for this view only */ }
  }

  function systemDark() {
    return !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
  }

  function isDark() {
    var t = root.getAttribute('data-theme');
    return t ? t === 'dark' : systemDark();
  }

  var early = storedChoice();
  if (early) root.setAttribute('data-theme', early); /* before first paint: no flash of the wrong mode */

  function initToggle() {
    var box = byId('mode-toggle');
    if (!box) return;
    box.checked = isDark();
    box.addEventListener('change', function () {
      var mode = box.checked ? 'dark' : 'light';
      root.setAttribute('data-theme', mode);
      storeChoice(mode);
    });
    var mq = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)');
    if (mq && mq.addEventListener) {
      mq.addEventListener('change', function () {
        if (!root.getAttribute('data-theme')) box.checked = isDark(); /* no choice made: follow the system */
      });
    }
  }

  /* ---------- zoom ---------- */

  var scale = 1, fitting = true, fitFloor = START_MIN, base = null, svg = null;

  function applyScale() {
    var level = byId('zoom-level');
    if (level) level.textContent = Math.round(scale * 100) + '%';
    if (!svg || !base) return;
    svg.setAttribute('width', Math.round(base.w * scale));
    svg.setAttribute('height', Math.round(base.h * scale));
    updateStrip();
  }

  /* the scale at which the whole drawing fits its frame, not below `floor`. Fit only ever scales down:
     a drawing smaller than its frame stays at its drawn size */
  function fitScale(floor) {
    var frame = byId('frame'), drawing = byId('drawing');
    if (!frame || !base) return 1;
    var cs = window.getComputedStyle(drawing);
    var room = frame.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    var tall = frame.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    return Math.min(1, Math.max(floor, Math.min(room / base.w, tall / base.h)));
  }

  function zoomTo(next) {
    fitting = false;
    scale = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, next));
    applyScale();
  }

  /* fit the drawing, and keep it fitted when the window changes size */
  function fit(floor) {
    fitting = true;
    fitFloor = floor;
    scale = fitScale(floor);
    applyScale();
  }

  /* the host changed the frame's size (the board took the bar's toggle): fit again, if still fitted */
  A.refit = function () { if (fitting) fit(fitFloor); };

  /* the drawing frame is the only thing that scrolls: a renderer that brings a part of the drawing into
     view uses these. top(): the y, in window coordinates, of the top edge of what the frame shows;
     by(dy): scroll the frame down by dy (up when negative) and let the head strip follow. */
  A.scroller = {
    top: function () { var f = byId('frame'); return f ? f.getBoundingClientRect().top + f.clientTop : 0; },
    by: function (dy) { var f = byId('frame'); if (f) { f.scrollTop += dy; updateStrip(); } }
  };

  /* bring an element of the drawing into the frame with some margin around it (an element larger than
     the frame is aligned to its top left) */
  function shift(startGap, endGap) {
    if (startGap < 0) return startGap;
    return endGap > 0 ? Math.min(endGap, startGap) : 0;
  }

  A.reveal = function (el) {
    var frame = byId('frame');
    if (!frame || !el || !el.getBoundingClientRect) return;
    var r = el.getBoundingClientRect(), f = frame.getBoundingClientRect(), m = REVEAL_MARGIN;
    var left = f.left + frame.clientLeft, top = f.top + frame.clientTop;
    frame.scrollLeft += shift(r.left - left - m, r.right - (left + frame.clientWidth) + m);
    frame.scrollTop += shift(r.top - top - m, r.bottom - (top + frame.clientHeight) + m);
    updateStrip();
  };

  /* Zoom so that the point of the drawing under (clientX, clientY) stays under it: the frame scrolls
     both ways by what the scale change moved. */
  function zoomAt(next, clientX, clientY) {
    if (!svg || !base) { zoomTo(next); return; }
    var rect = svg.getBoundingClientRect(), before = scale;
    zoomTo(next);
    var ratio = scale / before;
    if (ratio === 1) return;
    var frame = byId('frame');
    frame.scrollLeft += (clientX - rect.left) * (ratio - 1);
    frame.scrollTop += (clientY - rect.top) * (ratio - 1);
  }

  function textEntry(t) {
    if (!t || !t.tagName) return false;
    var tag = t.tagName.toLowerCase();
    if (tag === 'textarea' || tag === 'select' || t.isContentEditable) return true;
    return tag === 'input' && !/^(checkbox|radio|button|range|submit|reset|color|file|image)$/i.test(t.type || 'text');
  }

  /* Drag the drawing's empty part (primary button, mouse or pen; a touch screen scrolls natively): it
     pans once the pointer has moved 4px, and the click that ends a pan neither pins nor clears. */
  function initPan(frame) {
    var PAN_THRESHOLD = 4, start = null, last = null, moved = false, swallow = false;
    frame.addEventListener('pointerdown', function (ev) {
      if (ev.button !== 0 || ev.pointerType === 'touch' || !ev.isPrimary) return;
      if (ev.target.closest && ev.target.closest('.node-group, .edge-group')) return;
      start = last = { x: ev.clientX, y: ev.clientY };
      moved = false;
    });
    document.addEventListener('pointermove', function (ev) {
      if (!start) return;
      if (!moved && Math.abs(ev.clientX - start.x) < PAN_THRESHOLD && Math.abs(ev.clientY - start.y) < PAN_THRESHOLD) return;
      if (!moved) { moved = true; frame.classList.add('panning'); }
      frame.scrollLeft -= ev.clientX - last.x;
      frame.scrollTop -= ev.clientY - last.y;
      last = { x: ev.clientX, y: ev.clientY };
    });
    function end() {
      if (!start) return;
      if (moved) { swallow = true; setTimeout(function () { swallow = false; }, 0); }
      frame.classList.remove('panning');
      start = null;
    }
    document.addEventListener('pointerup', end);
    document.addEventListener('pointercancel', end);
    frame.addEventListener('click', function (ev) {
      if (swallow) { swallow = false; ev.stopPropagation(); ev.preventDefault(); }
    }, true);
    frame.addEventListener('selectstart', function (ev) { if (start && moved) ev.preventDefault(); });
  }

  /* Ctrl or Cmd with the wheel zooms around the pointer, ZOOM_STEP per 100 units of delta. A trackpad
     pinch arrives as a wheel event with ctrlKey in Chromium and Firefox; Safari sends gesture events.
     Two touches on a touch screen pinch the same way. A plain wheel is left alone: the page scrolls. */
  function initWheelAndPinch(frame) {
    frame.addEventListener('wheel', function (ev) {
      if (!ev.ctrlKey && !ev.metaKey) return;
      ev.preventDefault();
      var delta = ev.deltaY * (ev.deltaMode === 1 ? 33 : ev.deltaMode === 2 ? 400 : 1);
      zoomAt(scale * Math.pow(ZOOM_STEP, -delta / 100), ev.clientX, ev.clientY);
    }, { passive: false });

    var gestureStart = 1;
    frame.addEventListener('gesturestart', function (ev) { ev.preventDefault(); gestureStart = scale; });
    frame.addEventListener('gesturechange', function (ev) {
      ev.preventDefault();
      zoomAt(gestureStart * ev.scale, ev.clientX, ev.clientY);
    });

    var touches = {}, pinchBase = null;
    function spread() {
      var ids = Object.keys(touches);
      if (ids.length < 2) return null;
      var a = touches[ids[0]], b = touches[ids[1]];
      return { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    }
    frame.addEventListener('pointerdown', function (ev) {
      if (ev.pointerType !== 'touch') return;
      touches[ev.pointerId] = { x: ev.clientX, y: ev.clientY };
      var sp = spread();
      if (sp) pinchBase = { d: sp.d, scale: scale };
    });
    frame.addEventListener('pointermove', function (ev) {
      if (ev.pointerType !== 'touch' || !touches[ev.pointerId]) return;
      touches[ev.pointerId] = { x: ev.clientX, y: ev.clientY };
      var sp = spread();
      if (sp && pinchBase) zoomAt(pinchBase.scale * sp.d / pinchBase.d, sp.x, sp.y);
    });
    function lift(ev) { delete touches[ev.pointerId]; pinchBase = null; }
    frame.addEventListener('pointerup', lift);
    frame.addEventListener('pointercancel', lift);
  }

  function initZoom() {
    byId('zoom-in').addEventListener('click', function () { zoomTo(scale * ZOOM_STEP); });
    byId('zoom-out').addEventListener('click', function () { zoomTo(scale / ZOOM_STEP); });
    byId('zoom-fit').addEventListener('click', function () { fit(ZOOM_MIN); });
    byId('zoom-actual').addEventListener('click', function () { zoomTo(1); });
    window.addEventListener('resize', A.refit);
    var frame = byId('frame');
    if (frame) { initPan(frame); initWheelAndPinch(frame); }
    applyScale();
  }

  /* ---------- head strip ----------
     An artifact type whose drawing is taller than the screen and whose rows are named by a head row (the
     participants of a sequence diagram) declares them with A.headStrip(spec): one section per part of the
     drawing that has its own head row, in drawing units:
       spec.sections [{top, bottom, headTop, headBottom, draw, late}]
         top, bottom          the vertical span of the section (an interaction's frame)
         headTop, headBottom  the vertical span of its head row
         draw(g)              adds the head row to the SVG group g, in the drawing's own coordinates
         late [{y, draw}]     heads that join the row only once they have scrolled up out of the frame
                              (a head placed lower in the drawing than the row): y is the drawing y of the
                              bottom of the head, draw(g) adds it at the row's own height
     While the frame scrolls and the head row of a section has gone up out of it, one strip, fixed
     at the top of the frame and as wide as it, shows that section's head row at the current zoom and
     horizontal scroll; it is pushed up as the section ends and gone when none applies. The strip is part of
     the page, so it takes the mode and the theme with it. A type that never calls A.headStrip has no strip.
     The spec is dropped with the drawing (reset), so a type declares it again on every drawing. */

  var strip = null, stripSpec = null, stripShown = '', stripSvg = null;

  function ensureStrip() {
    if (strip) return;
    strip = A.h('div', 'head-strip', []);
    strip.hidden = true;
    strip.setAttribute('aria-hidden', 'true');
    stripSvg = A.el('svg', { 'class': 'head-strip-svg' }, []);
    strip.appendChild(stripSvg);
    A.hl.mirror(stripSvg);
    document.body.appendChild(strip);
    var frame = byId('frame');
    if (frame) frame.addEventListener('scroll', updateStrip, { passive: true });
    window.addEventListener('scroll', updateStrip, { passive: true }); /* a short window scrolls the whole page */
    window.addEventListener('resize', updateStrip);
  }

  function hideStrip() {
    if (strip) strip.hidden = true;
    stripShown = '';
  }

  function updateStrip() {
    if (!strip || !stripSpec || !svg || !base) { hideStrip(); return; }
    var frame = byId('frame');
    var fr = frame.getBoundingClientRect(), sr = svg.getBoundingClientRect();
    var top = fr.top + frame.clientTop;
    var active = -1;
    stripSpec.sections.forEach(function (s, i) {
      var headsBottom = sr.top + s.headBottom * scale, bottom = sr.top + s.bottom * scale;
      if (headsBottom < top && bottom > top) active = i;
    });
    if (active < 0) { hideStrip(); return; }
    var s = stripSpec.sections[active], ratio = Math.round(base.w * scale) / base.w, h = (s.headBottom - s.headTop) * ratio;
    var late = (s.late || []).filter(function (l) { return sr.top + l.y * scale < top; });
    var shownKey = active + ':' + (s.late || []).map(function (l) { return late.indexOf(l) >= 0 ? 1 : 0; }).join('');
    if (stripShown !== shownKey) {
      stripSvg.textContent = '';
      A.hl.dropAliases();
      var g = A.el('g', {}, []);
      stripSvg.appendChild(g);
      s.draw(g);
      late.forEach(function (l) { l.draw(g); });
      stripShown = shownKey;
    }
    stripSvg.setAttribute('width', Math.round(base.w * ratio));
    stripSvg.setAttribute('height', h);
    stripSvg.setAttribute('preserveAspectRatio', 'none');
    stripSvg.setAttribute('viewBox', '0 ' + s.headTop + ' ' + base.w + ' ' + (s.headBottom - s.headTop));
    stripSvg.style.marginLeft = (sr.left - fr.left - frame.clientLeft) + 'px';
    strip.style.left = (fr.left + frame.clientLeft) + 'px';
    strip.style.width = frame.clientWidth + 'px';
    strip.style.height = h + 'px';
    strip.style.top = Math.min(top, sr.top + s.bottom * scale - h) + 'px';
    strip.hidden = false;
  }

  A.headStrip = function (spec) {
    ensureStrip();
    A.hl.mirror(stripSvg); /* the registry forgets its mirrors with each drawing */
    stripSpec = spec && spec.sections && spec.sections.length ? spec : null;
    stripShown = '';
    updateStrip();
  };

  /* ---------- keyboard shortcuts ----------
     On the document, ignored while a text field has the focus and when Ctrl, Cmd or Alt is held (the
     browser's own shortcuts). The shared keys are fixed; an artifact type adds its own with
     A.shortcuts.add(key, label, handler) and the Help card of the panel lists them all. */

  var typeKeys = [];
  var SHARED_KEYS = [
    { zoom: true, keys: ['+', '='], show: '+', label: 'zoom in', run: function () { zoomTo(scale * ZOOM_STEP); } },
    { zoom: true, keys: ['-', '_'], show: '\u2212', label: 'zoom out', run: function () { zoomTo(scale / ZOOM_STEP); } },
    { zoom: true, keys: ['f'], show: 'F', label: 'fit', run: function () { fit(ZOOM_MIN); } },
    { zoom: true, keys: ['0'], show: '0', label: '1:1', run: function () { zoomTo(1); } },
    { keys: ['t'], show: 'T', label: 'dark mode', run: function () { var b = byId('mode-toggle'); if (b && b.offsetParent !== null) b.click(); } },
    { keys: ['Escape'], show: 'Esc', label: 'close the panel, release the highlight', run: closeAll }
  ];

  A.shortcuts = {
    /* key: the character; label: what the hint line says it does; handler: called with no argument.
       Adding a key again replaces the earlier one, so a renderer may register on every drawing. */
    add: function (key, label, handler) {
      typeKeys = typeKeys.filter(function (k) { return k.keys[0] !== key.toLowerCase(); });
      typeKeys.push({ keys: [key.toLowerCase()], show: key.length === 1 ? key.toUpperCase() : key, label: label, run: handler });
      renderShortcutHint();
    }
  };

  /* the shared keys that apply: a page of views has nothing to zoom */
  function keysNow() {
    return SHARED_KEYS.filter(function (k) { return !(k.zoom && A.bodyViews); }).concat(typeKeys);
  }

  A.setHint = function (text) {
    var p = byId('hint');
    if (p) p.textContent = text;
  };

  function renderShortcutHint() {
    var p = byId('shortcut-hint');
    if (!p) return;
    p.textContent = '';
    p.appendChild(document.createTextNode(A.t('Keys: ')));
    keysNow().forEach(function (k, i) {
      if (i) p.appendChild(document.createTextNode(' \u00b7 '));
      p.appendChild(A.h('kbd', 'kbd', k.show));
      p.appendChild(document.createTextNode(' ' + A.t(k.label)));
    });
  }

  function initShortcuts() {
    document.addEventListener('keydown', function (ev) {
      if (ev.defaultPrevented || ev.ctrlKey || ev.metaKey || ev.altKey || textEntry(ev.target)) return;
      var key = ev.key.length === 1 ? ev.key.toLowerCase() : ev.key, hit = null;
      keysNow().forEach(function (k) { if (!hit && k.keys.indexOf(key) >= 0) hit = k; });
      if (!hit) return;
      if (hit.keys[0] === 'Escape' && !A.hl.isPinned() && !A.panel.isOpen()) return;
      ev.preventDefault();
      hit.run();
    });
    renderShortcutHint();
  }

  /* ---------- view options ----------
     An artifact type that offers options for how it is drawn (a level of detail, a layer that can be
     hidden) describes them once with A.viewOptions(spec) and reads their values from A.view. A change
     draws the artifact again (A.redraw) with the zoom kept and any pinned highlight cleared.
     spec: [{id, type: 'choice', label, value, options: [{value, label, key}]},
            {id, type: 'switch', label, value, key}]
     An option with `hidden: true` keeps its value but shows no control and has no key: a type hides
     an option that does nothing for the model at hand. A choice is a radio group of segments, a switch is a small copy of the Dark mode toggle. */

  A.view = {};
  var optionsBuilt = false;

  function changeOption(id, value) {
    if (A.view[id] === value) return;
    A.view[id] = value;
    syncOptions();
    if (A.redraw) A.redraw();
  }

  var optionSync = [];
  function syncOptions() { optionSync.forEach(function (f) { f(); }); }

  function choiceControl(o) {
    var buttons = [];
    var group = A.h('div', 'vo-seg', []);
    group.setAttribute('role', 'radiogroup');
    group.setAttribute('aria-label', o.label);
    o.options.forEach(function (opt) {
      var b = A.h('button', 'vo-opt', opt.label);
      b.type = 'button';
      b.setAttribute('role', 'radio');
      if (opt.key) b.title = o.label + ': ' + opt.label + ' (key ' + opt.key.toUpperCase() + ')';
      b.addEventListener('click', function () { changeOption(o.id, opt.value); });
      b.addEventListener('keydown', function (ev) {
        var i = buttons.indexOf(b), n = buttons.length, to = -1;
        if (ev.key === 'ArrowRight' || ev.key === 'ArrowDown') to = (i + 1) % n;
        else if (ev.key === 'ArrowLeft' || ev.key === 'ArrowUp') to = (i + n - 1) % n;
        if (to < 0) return;
        ev.preventDefault();
        buttons[to].focus();
        changeOption(o.id, o.options[to].value);
      });
      buttons.push(b);
      group.appendChild(b);
      if (opt.key) A.shortcuts.add(opt.key, opt.label.toLowerCase(), function () { changeOption(o.id, opt.value); });
    });
    optionSync.push(function () {
      o.options.forEach(function (opt, i) {
        var on = A.view[o.id] === opt.value;
        buttons[i].setAttribute('aria-checked', on ? 'true' : 'false');
        buttons[i].tabIndex = on ? 0 : -1;
        buttons[i].classList.toggle('on', on);
      });
    });
    return A.h('div', 'vo-group', [A.h('span', 'vo-label', o.label), group]);
  }

  function switchControl(o) {
    var input = A.h('input', '', []);
    input.type = 'checkbox';
    input.setAttribute('role', 'switch');
    input.addEventListener('change', function () { changeOption(o.id, input.checked); });
    if (o.key) A.shortcuts.add(o.key, o.label.toLowerCase(), function () { changeOption(o.id, !A.view[o.id]); });
    optionSync.push(function () { input.checked = !!A.view[o.id]; });
    return A.h('label', 'mode-toggle vo-switch', [
      input,
      A.h('span', 'mode-track', [A.h('span', 'mode-thumb', [])]),
      A.h('span', 'mode-label', o.label)
    ]);
  }

  /* Idempotent: the first call builds the controls and sets the initial values, later calls (a type
     calls it on every drawing) change nothing. */
  A.viewOptions = function (spec) {
    if (optionsBuilt) return;
    optionsBuilt = true;
    var box = byId('view-options');
    if (!box) return;
    spec.forEach(function (o) {
      A.view[o.id] = o.value;
      if (o.hidden) return; /* an option that does nothing for this model: no control, no key */
      box.appendChild(o.type === 'switch' ? switchControl(o) : choiceControl(o));
    });
    box.hidden = !box.children.length;
    syncOptions();
  };
  /* show the values of A.view again after a script changed them (the hash routing of views.js) */
  A.viewOptions.sync = syncOptions;

  /* ---------- the counts line, the legend card and the details card ---------- */

  A.setMeta = function (text) {
    var el = byId('page-meta');
    if (!el) return;
    el.textContent = text || '';
    el.hidden = !text;
  };

  /* ---------- the side panel ----------
     One panel beside the drawing, closed until asked. It holds one tab card at a time (legend, details,
     help; board.js adds comments) and, in a question page, the card of the picked element above it.
     A tab is a button with data-panel="<name>" in the bar and a section with data-card="<name>" in the
     panel. A tab whose content is empty (a diagram with no legend) is hidden from the bar. */

  var panelTab = null, pickOn = false, hasContent = { legend: false, details: false }, typeTabs = [];

  /* the tabs a type or a shared script supplies (A.panel.tabs): a button in the bar, a card in the panel */
  function tabOf(name) {
    return typeTabs.filter(function (t) { return t.id === name; })[0] || null;
  }

  function drawTab(t) {
    if (t.card.hidden) return;
    byId('panel').querySelector('[data-card="' + t.id + '"] .card-title').textContent = t.label();
    A.fill(t.card.querySelector('.card-body'), t.draw());
  }

  function syncPanel() {
    var panel = byId('panel');
    if (!panel) return;
    panel.hidden = !panelTab && !pickOn;
    panel.setAttribute('data-show', panelTab || '');
    byId('pick-card').hidden = !pickOn;
    Array.prototype.forEach.call(document.querySelectorAll('[data-card]'), function (c) { c.hidden = c.getAttribute('data-card') !== panelTab; });
    Array.prototype.forEach.call(document.querySelectorAll('[data-panel]'), function (b) {
      var name = b.getAttribute('data-panel');
      b.setAttribute('aria-pressed', name === panelTab ? 'true' : 'false');
      if (name in hasContent) b.hidden = !hasContent[name];
    });
    typeTabs.forEach(function (t) { if (t.id === panelTab) drawTab(t); });
    /* the panel took room from the drawing: keep the picked element in view (views reflow on their own) */
    var picked = A.hl.pinnedInfo();
    if (picked && picked.el && !A.bodyViews) A.reveal(picked.el);
  }

  A.panel = {
    isOpen: function () { return !!panelTab || pickOn; },
    tab: function () { return panelTab; },
    /* open the tab `name` (the same name again closes it); name null closes the tab */
    toggle: function (name) { panelTab = panelTab === name ? null : name; syncPanel(); },
    show: function (name) { panelTab = name; syncPanel(); },
    /* the card of the picked element above the tab (board.js) */
    pick: function (on) { pickOn = !!on; syncPanel(); },
    close: function () { panelTab = null; pickOn = false; syncPanel(); },

    /* Tabs of a type of views, or of a shared script (edit.js): [{id, label(), draw(), when(), order}].
       label() is the text of the button and the title of the card and may change (a count); draw() gives
       the card's content, an HTML string or a node, and is called whenever the card is open and the page
       refreshes; when() says whether the tab shows. Tabs sit before Help, by `order`. */
    tabs: function (list) {
      var help = document.querySelector('[data-panel="help"]'), bar = help.parentNode, panel = byId('panel');
      list.forEach(function (t) {
        t.order = t.order === undefined ? 50 : t.order;
        t.btn = A.h('button', 'tool', t.label());
        t.btn.type = 'button';
        t.btn.setAttribute('data-panel', t.id);
        t.btn.addEventListener('click', function () { A.panel.toggle(t.id); });
        t.card = A.h('section', 'panel-card', [A.h('h2', 'card-title', t.label()), A.h('div', 'card-body', [])]);
        t.card.setAttribute('data-card', t.id);
        t.card.hidden = true;
        panel.insertBefore(t.card, byId('help-card'));
        typeTabs.push(t);
      });
      typeTabs.sort(function (a, b) { return a.order - b.order; });
      typeTabs.forEach(function (t) { bar.insertBefore(t.btn, help); });
      A.panel.refresh();
    },
    /* the labels and the visibility of the type's tabs again, and the open card's content */
    refresh: function () {
      typeTabs.forEach(function (t) {
        var on = !t.when || t.when();
        t.btn.textContent = t.label();
        t.btn.hidden = !on;
        if (!on && panelTab === t.id) panelTab = null;
      });
      syncPanel();
    }
  };

  /* close the panel and end the pin; the focus goes back to what the user came from */
  function closeAll() {
    var picked = A.hl.pinnedInfo(), tab = document.querySelector('[data-panel][aria-pressed="true"]');
    var back = picked && picked.el && picked.el.focus && picked.el.hasAttribute('tabindex') ? picked.el : tab;
    var inside = panelHasFocus();
    A.panel.close();
    A.hl.clear();
    if (back && inside) back.focus();
  }

  function panelHasFocus() {
    var panel = byId('panel');
    return !!panel && panel.contains(document.activeElement);
  }

  function initPanel() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-panel]'), function (b) {
      b.addEventListener('click', function () { A.panel.toggle(b.getAttribute('data-panel')); });
    });
    var x = byId('panel-x');
    if (x) x.addEventListener('click', closeAll);
    var panel = byId('panel');
    /* Esc inside the panel (a text field takes no shortcut) closes it too */
    if (panel) panel.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') { ev.preventDefault(); closeAll(); } });
    syncPanel();
  }

  /* sections: [{title, items: [{sample: <svg> built with the drawing's own roles, text}]}] */
  A.legend = function (sections) {
    var box = byId('legend');
    box.textContent = '';
    var any = false;
    sections.forEach(function (s) {
      if (!s.items.length) return;
      any = true;
      box.appendChild(A.h('h3', 'legend-section', s.title));
      s.items.forEach(function (it) {
        box.appendChild(A.h('div', 'legend-row', [it.sample, A.h('span', '', it.text)]));
      });
    });
    hasContent.legend = any;
    syncPanel();
  };

  /* spec: {title, columns: [labels], rows: [{cells: [string | Node], link: connector id}]}. Each row is
     linked to the drawing's connector `link` through A.hl. */
  A.details = function (spec) {
    var box = byId('details');
    box.textContent = '';
    byId('details-title').textContent = spec.title;
    var head = A.h('tr', '', spec.columns.map(function (c) { return A.h('th', '', c); }));
    var body = A.h('tbody', '', spec.rows.map(function (r) {
      var tr = A.h('tr', '', r.cells.map(function (c) { return A.h('td', '', c); }));
      tr.tabIndex = 0;
      if (r.link) A.hl.row(r.link, tr);
      return tr;
    }));
    box.appendChild(A.h('table', 'details', [A.h('thead', '', head), body]));
    hasContent.details = !!spec.rows.length;
    syncPanel();
  };

  /* ---------- hooks for the core's boot sequence ---------- */

  A.chrome = {
    init: function () { initToggle(); initZoom(); initShortcuts(); initPanel(); },
    reset: function () {
      A.setMeta('');
      byId('legend').textContent = '';
      byId('details').textContent = '';
      hasContent.legend = false;
      hasContent.details = false;
      syncPanel();
      svg = null;
      base = null;
      stripSpec = null;
      hideStrip();
    },
    /* a drawing was mounted: take its drawn size from its viewBox and apply the current zoom */
    drawn: function (mount) {
      if (A.bodyViews) { svg = null; base = null; return; } /* views are HTML: no drawing to scale */
      svg = mount.querySelector('svg');
      var vb = svg && svg.viewBox && svg.viewBox.baseVal;
      base = vb && vb.width ? { w: vb.width, h: vb.height } : null;
      if (fitting) scale = fitScale(fitFloor);
      applyScale();
    }
  };
})();
