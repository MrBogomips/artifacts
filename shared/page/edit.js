/* Editing: what the viewer changed in the model. A type that lets the viewer change its model lists
   shared/page/edit.js in the "shared" list of its metadata and names what may change in the same file's
   "edits": {kind: {list, fields}}, kind being the first part of the key of an element ("item:1.2"), list the
   path of its list in the model and fields the names that can be set. A diagram page carries none of this.

   The page keeps the model it was opened with (A.base) and the model now (A.model, always a new object).
   The difference between the two, by key and only for the declared fields, is the edits: the Changes tab
   lists them with an Undo each, the bar counts them, "Copy" gives them as text, an AskStage answer carries
   them (board.js) and shared/scripts/read_back.py applies them to the local model. A field set to null is
   cleared. The page is editable as soon as it opens; it says where the changes are kept (save.js).

   A type calls A.edit.change({"<kind>:<id>": {field: value|null}}) and sets A.edit.labels to words for the
   lists: element(key), field(name), value(name, value).
   No style value lives here: the look is page.css and views.css. */
(function () {
  'use strict';

  var A = window.Artifact;
  var copied = '';      /* '' | 'done' | 'manual': what Copy did last */
  var refused = '';     /* why the last change was not taken, '' when it was */

  function kinds() { return A.typeMeta.edits || {}; }
  function has(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function specOf(key) { var kind = key.split(':')[0]; return has(kinds(), kind) ? kinds()[kind] : null; }
  function listOf(m, path) {
    return path.split('.').reduce(function (o, k) { return (o || {})[k]; }, m) || [];
  }
  function setList(m, path, list) {
    var parts = path.split('.'), head = parts[0], out = Object.assign({}, m);
    out[head] = parts.length > 1 ? setList(m[head], parts.slice(1).join('.'), list) : list;
    return out;
  }
  function keyOf(kind, x) { return kind + ':' + x.id; }

  /* the edits that turn `from` into `to`: {key: {field: value|null}} */
  function diff(from, to) {
    var out = {};
    Object.keys(kinds()).forEach(function (kind) {
      var spec = kinds()[kind], now = Object.create(null); /* ids are ids, whatever they are called */
      listOf(to, spec.list).forEach(function (x) { now[x.id] = x; });
      listOf(from, spec.list).forEach(function (x) {
        if (!now[x.id]) return;
        spec.fields.forEach(function (f) {
          var v = now[x.id][f] === undefined ? null : now[x.id][f], was = x[f] === undefined ? null : x[f];
          if (v !== was) (out[keyOf(kind, x)] = out[keyOf(kind, x)] || {})[f] = v;
        });
      });
    });
    return out;
  }

  /* a new model with the edits applied; what the model does not hold is ignored */
  function apply(m, edits) {
    Object.keys(kinds()).forEach(function (kind) {
      var spec = kinds()[kind], lst = listOf(m, spec.list);
      if (!lst.length) return;
      m = setList(m, spec.list, lst.map(function (x) {
        var e = (edits || {})[keyOf(kind, x)];
        if (!e) return x;
        var next = Object.assign({}, x);
        spec.fields.forEach(function (f) {
          if (!(f in e)) return;
          if (e[f] === null) delete next[f]; else next[f] = e[f];
        });
        return next;
      }));
    });
    return m;
  }

  function current() { return diff(A.base, A.model); }
  function count(v) { return Object.keys(v === undefined ? current() : v).length; }

  function same(a, b) { return JSON.stringify(a) === JSON.stringify(b); }

  /* The views are drawn again when the pointer is up: a field that loses the focus to a press changes the
     model on the press, and drawing then would replace what is under the pointer, so the click would be lost.
     After Tab they are drawn when the focus has moved, or the field it moves to would be replaced under it. */
  var pointerDown = false, tabbing = false, owed = false;
  function redrawLater() {
    if (!pointerDown && !tabbing) { A.redraw(); return; }
    owed = true;
    renderBar();
    A.board.changed();
  }
  function pointerUp() {
    if (!pointerDown) return;
    pointerDown = false;
    if (owed) { owed = false; setTimeout(function () { A.redraw(); }, 0); }
  }
  /* nothing is typed yet in the field Tab arrived at, so the panel around it is drawn again too */
  function tabbed() {
    tabbing = false;
    if (!owed || pointerDown) return;
    owed = false;
    A.fill.untouched = true;
    /* the redraw is asynchronous: the mark stays until it is done */
    Promise.resolve(A.redraw()).finally(function () { A.fill.untouched = false; });
  }
  document.addEventListener('keydown', function (ev) {
    if (ev.key !== 'Tab' || tabbing) return;
    tabbing = true;
    setTimeout(tabbed, 0);
  }, true);
  document.addEventListener('pointerdown', function () { pointerDown = true; }, true);
  document.addEventListener('pointerup', pointerUp, true);
  document.addEventListener('pointercancel', pointerUp, true);
  document.addEventListener('dragend', pointerUp, true);

  function change(patches) {
    if (A.board.locked()) return false;
    var next = apply(A.model, patches);
    refused = A.edit.refusal(next) || '';
    if (refused) { A.panel.refresh(); return false; }
    A.model = next;
    copied = '';
    if (A.save) A.save.clear();
    redrawLater();
    return true;
  }

  function undo(key) {
    var kind = key.split(':')[0], e = has(current(), key) ? current()[key] : null, was = specOf(key) && listOf(A.base, specOf(key).list).filter(function (x) { return keyOf(kind, x) === key; })[0];
    if (!e || !was) return;
    var patch = {};
    Object.keys(e).forEach(function (f) { patch[f] = was[f] === undefined ? null : was[f]; });
    change((function (o) { o[key] = patch; return o; })({}));
  }

  /* What a held answer may carry: an object of objects, by keys of a declared kind, with declared fields and plain
     values (text of reasonable length, finite numbers, booleans, null) that the type accepts; the rest is dropped.
     The board holds whatever any program put in an answer, so nothing of it reaches the views unchecked. */
  function plainValue(v) {
    return v === null || typeof v === 'boolean' || (typeof v === 'number' && isFinite(v)) || (typeof v === 'string' && v.length <= 2000);
  }
  function clean(edits) {
    var out = {};
    if (!edits || typeof edits !== 'object' || Array.isArray(edits)) return out;
    Object.keys(edits).forEach(function (key) {
      var spec = specOf(key), patch = edits[key], kept = {};
      if (!spec || key.split(':').slice(1).join(':') === '' || !patch || typeof patch !== 'object' || Array.isArray(patch)) return;
      Object.keys(patch).forEach(function (f) {
        if (spec.fields.indexOf(f) >= 0 && plainValue(patch[f]) && A.edit.accepts(key, f, patch[f])) kept[f] = patch[f];
      });
      if (Object.keys(kept).length) out[key] = kept;
    });
    return out;
  }

  /* take the board's held edits (or none) as the page's; the views follow */
  function adopt(edits) {
    var next = apply(A.base, clean(edits));
    if (A.edit.refusal(next)) next = A.base;
    refused = '';
    if (same(diff(A.base, next), current())) return;
    A.model = next;
    copied = '';
    A.redraw();
  }

  A.edit = {
    labels: { element: function (key) { return key; }, field: function (f) { return f; }, value: function (f, v) { return v === null ? '\u2014' : String(v); } },
    diff: diff, apply: apply, current: current, count: count, change: change, undo: undo, adopt: adopt, clean: clean,
    /* a type that knows more of its values (a sprint that exists, a number that makes sense) replaces this */
    accepts: function () { return true; },
    /* a type whose fields depend on one another replaces this: the text that says why a model cannot stand,
       '' when it can. A change or an undo that leads to such a model is not applied (change returns false)
       and the Changes tab shows the text; held edits that lead to one are dropped. */
    refusal: function () { return ''; },
    refused: function () { return refused; }
  };

  /* ---------- the Changes tab ---------- */

  function esc(x) { return A.esc(x); }

  function changesHtml() {
    var edits = current(), keys = Object.keys(edits), L = A.edit.labels, off = A.board.locked() ? ' disabled' : '';
    var no = refused ? '<p role="alert"><b>' + esc(refused) + '</b></p>' : '';
    if (!keys.length) return no + '<p class="muted">' + esc(A.t('No changes yet: what you change is listed here, each with its Undo.')) + '</p>';
    var items = keys.map(function (key) {
      var kind = key.split(':')[0], was = listOf(A.base, kinds()[kind].list).filter(function (x) { return keyOf(kind, x) === key; })[0] || {};
      return '<li><b>' + esc(L.element(key)) + '</b>' + Object.keys(edits[key]).map(function (f) {
        return '<div>' + esc(L.field(f)) + ': ' + esc(L.value(f, was[f] === undefined ? null : was[f])) + ' \u2192 ' + esc(L.value(f, edits[key][f])) + '</div>';
      }).join('') + '<button type="button" class="tool" data-undo="' + esc(key) + '"' + off + '>' + esc(A.t('Undo')) + '</button></li>';
    }).join('');
    var tail = copied === 'manual' ? '<textarea id="edit-copy-text" class="field" readonly rows="6">' + esc(copyText()) + '</textarea>' : '';
    return no + '<ul class="change-list">' + items + '</ul><p class="own"><button type="button" class="tool" id="edit-copy">' + esc(A.t('Copy the changes')) +
      '</button> ' + (copied === 'done' ? esc(A.t('Copied: paste them in the chat.')) : '') + '</p>' + tail;
  }

  function copyText() { return JSON.stringify({ edits: current() }); }

  document.addEventListener('click', function (ev) {
    var u = ev.target.closest && ev.target.closest('[data-undo]');
    if (u) { undo(u.getAttribute('data-undo')); return; }
    if (!(ev.target.closest && ev.target.closest('#edit-copy'))) return;
    var text = copyText();
    function manual() { copied = 'manual'; A.panel.refresh(); var t = document.getElementById('edit-copy-text'); if (t) t.select(); }
    try {
      navigator.clipboard.writeText(text).then(function () { copied = 'done'; A.panel.refresh(); }, manual);
    } catch (e) { manual(); }
  });

  /* ---------- the bar: how many changes, and where they are kept ---------- */

  function renderBar() {
    var box = document.getElementById('edit-bar'), n = count();
    if (!box) return;
    var state = document.getElementById('edit-state');
    state.textContent = A.save ? A.save.say(n) : (!n ? '' : n === 1 ? A.t('1 edit not saved') : A.t('{n} edits not saved', { n: n }));
    state.classList.toggle('dirty', n > 0);
    box.hidden = !state.textContent;
    if (A.save) A.save.actions(document.getElementById('edit-actions'), n);
  }
  A.edit.renderBar = renderBar;

  A.on('init', function () {
    var bar = A.h('div', 'edit-bar own', [A.h('span', 'edit-state', []), A.h('span', 'edit-actions', [])]);
    bar.id = 'edit-bar';
    bar.firstChild.id = 'edit-state';
    bar.firstChild.setAttribute('role', 'status');
    bar.lastChild.id = 'edit-actions';
    bar.hidden = true;
    var head = document.querySelector('.page-head');
    head.insertBefore(bar, head.querySelector('.zoom'));
    A.board.register({
      key: 'edits', empty: {}, get: current, adopt: adopt, count: count, clean: clean,
      hint: function () { return A.t('Change what is wrong, then approve or ask for changes.'); }
    });
    A.panel.tabs([{ id: 'changes', order: 50, label: function () { var n = count(); return A.t('Changes') + (n ? ' (' + n + ')' : ''); },
      draw: changesHtml }]);
  });
  A.on('drawn', renderBar);
})();
