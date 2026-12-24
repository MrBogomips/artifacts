/* Editing: what the viewer changed in the model. A type that lets the viewer change its model lists
   shared/page/edit.js in the "shared" list of its metadata and names what may change in the same file's
   "edits": {kind: {list, fields, add?, remove?}}, kind being the first part of the key of an element
   ("item:1.2"), list the path of its list in the model, fields the names that can be set, add and remove
   true when elements may be added or removed. A diagram page carries none of this.

   The page keeps the model it was opened with (A.base) and the model now (A.model, always a new object).
   The difference between the two, by key and only for the declared fields, is the edits: the Changes tab
   lists them with an Undo each, the bar counts them, "Copy" gives them as text, an AskStage answer carries
   them (board.js) and shared/scripts/read_back.py applies them to the local model. A field set to null is
   cleared. The page is editable as soon as it opens; it says where the changes are kept (save.js).

   A type calls A.edit.change({"<kind>:<id>": {field: value|null}}), A.edit.add(kind, values) and
   A.edit.remove(key), and sets A.edit.labels to words for the lists: element(key, element), field(name),
   value(name, value).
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
  function kindOf(key) { return key.slice(0, Math.max(0, key.indexOf(':'))); }
  function idOf(key) { return key.slice(key.indexOf(':') + 1); }
  function isObject(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
  function byId(list) {
    var map = Object.create(null); /* ids are ids, whatever they are called */
    list.forEach(function (x) { map[x.id] = x; });
    return map;
  }
  function find(m, key) {
    var spec = specOf(key);
    return spec ? byId(listOf(m, spec.list))[idOf(key)] : undefined;
  }
  /* an element with its id and the declared fields that hold a value */
  function made(head, from, fields) {
    fields.forEach(function (f) { if (from[f] !== undefined && from[f] !== null) head[f] = from[f]; });
    return head;
  }

  function changesOf(was, now, fields) {
    var out = null;
    fields.forEach(function (f) {
      var v = now[f] === undefined ? null : now[f];
      if (v !== (was[f] === undefined ? null : was[f])) (out = out || {})[f] = v;
    });
    return out;
  }

  /* The edits that turn `from` into `to`, by key: {field: value|null} for a change; null for an element
     removed and {'+': true, field: value} for one added, where the type declares it may be. */
  function diff(from, to) {
    var out = {};
    Object.keys(kinds()).forEach(function (kind) {
      var spec = kinds()[kind], now = byId(listOf(to, spec.list)), was = byId(listOf(from, spec.list));
      listOf(from, spec.list).forEach(function (x) {
        if (!now[x.id]) { if (spec.remove) out[keyOf(kind, x)] = null; return; }
        var changed = changesOf(x, now[x.id], spec.fields);
        if (changed) out[keyOf(kind, x)] = changed;
      });
      if (spec.add) listOf(to, spec.list).forEach(function (x) {
        if (!was[x.id]) out[keyOf(kind, x)] = made({ '+': true }, x, spec.fields);
      });
    });
    return out;
  }

  function changed(x, e, spec) {
    var next = Object.assign({}, x);
    spec.fields.forEach(function (f) {
      if (!has(e, f)) return;
      if (e[f] === null) delete next[f]; else next[f] = e[f];
    });
    return next;
  }

  /* a new model with the edits applied: additions go at the end; what the model cannot take is ignored */
  function apply(m, edits) {
    edits = edits || {};
    Object.keys(kinds()).forEach(function (kind) {
      var spec = kinds()[kind], lst = listOf(m, spec.list), there = byId(lst), out = [];
      lst.forEach(function (x) {
        var key = keyOf(kind, x), e = has(edits, key) ? edits[key] : undefined;
        if (e === null && spec.remove) return;
        out.push(isObject(e) && !has(e, '+') ? changed(x, e, spec) : x);
      });
      if (spec.add) Object.keys(edits).forEach(function (key) {
        var e = edits[key];
        if (kindOf(key) === kind && isObject(e) && e['+'] === true && !there[idOf(key)]) out.push(made({ id: idOf(key) }, e, spec.fields));
      });
      if (lst.length || out.length) m = setList(m, spec.list, out);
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

  function commit(next) {
    if (A.board.locked()) return false;
    refused = A.edit.refusal(next) || '';
    if (refused) { A.panel.refresh(); return false; }
    remember(); /* what is about to leave */
    A.model = next;
    remember();
    copied = '';
    if (A.save) A.save.clear();
    redrawLater();
    return true;
  }

  /* the edits of now with the patches on top: a patch on a removed element puts it back as the model had
     it, with the patch; a removal of an added one leaves nothing */
  function merged(patches) {
    var out = current();
    Object.keys(patches).forEach(function (key) {
      var spec = specOf(key), p = patches[key], e = has(out, key) ? out[key] : undefined;
      if (!spec) return;
      if (p === null) {
        if (isObject(e) && e['+']) delete out[key]; else if (spec.remove) out[key] = null;
      } else if (has(p, '+')) {
        if (!find(A.base, key) && !find(A.model, key)) out[key] = p;
      } else out[key] = e === null ? p : Object.assign({}, e, p);
    });
    return out;
  }

  /* {"kind:id": {field: value}} changes, null removes, {'+': true, ...} adds */
  function change(patches) {
    if (A.board.locked()) return false;
    return commit(apply(A.base, merged(patches)));
  }

  function undo(key) {
    var edits = current();
    if (!has(edits, key)) return;
    delete edits[key];
    commit(apply(A.base, edits));
  }

  /* ---------- elements added and removed ---------- */

  /* the keys this page has seen in a model: a new id is none of them, so that a comment never moves to another element */
  var given = Object.create(null);
  var ELEMENT_ID = /^[A-Za-z0-9][A-Za-z0-9._-]*$/; /* what the validators take (model_checks.py) */

  function remember() {
    Object.keys(kinds()).forEach(function (kind) {
      [A.base, A.model].forEach(function (m) { listOf(m, kinds()[kind].list).forEach(function (x) { given[keyOf(kind, x)] = true; }); });
    });
  }

  /* the model's own series (R-16 gives R-17, with as many zeros), else <kind>-1 and so on */
  function newId(kind, spec) {
    var series = null, n = BigInt(0), width = 0, id; /* BigInt: an id may end in more digits than a number holds */
    remember();
    (A.board.commented ? A.board.commented() : []).forEach(function (key) { given[key] = true; });
    listOf(A.base, spec.list).forEach(function (x) {
      var m = /^(.*?)(\d+)$/.exec(x.id);
      if (m) series = m[1];
    });
    var prefix = series === null ? kind + '-' : series;
    Object.keys(given).forEach(function (key) {
      var rest = kindOf(key) === kind && idOf(key).indexOf(prefix) === 0 ? idOf(key).slice(prefix.length) : '';
      if (/^\d+$/.test(rest) && BigInt(rest) >= n) { n = BigInt(rest); width = rest.length; }
    });
    do {
      id = String(++n);
      while (id.length < width) id = '0' + id;
      id = prefix + id;
    } while (given[kind + ':' + id]);
    return id;
  }

  function add(kind, values) {
    var spec = has(kinds(), kind) ? kinds()[kind] : null;
    if (!spec || !spec.add) return false;
    var id = newId(kind, spec), patch = {};
    patch[kind + ':' + id] = made({ '+': true }, values, spec.fields);
    return change(patch) ? id : false;
  }

  function remove(key) {
    var spec = specOf(key);
    if (!spec || !spec.remove || !find(A.model, key)) return false;
    var patch = {};
    patch[key] = null;
    return change(patch);
  }

  /* What a held answer may carry: keys of a declared kind, with declared fields and plain values (text of
     reasonable length, finite numbers, booleans, null) that the type accepts; a removal or an addition only
     where the kind declares it. The rest is dropped. The board holds whatever any program put in an answer,
     so nothing of it reaches the views unchecked. */
  function plainValue(v) {
    return v === null || typeof v === 'boolean' || (typeof v === 'number' && isFinite(v)) || (typeof v === 'string' && v.length <= 2000);
  }
  /* an addition is taken whole or not at all: each declared field, present or not, is one the type accepts */
  function cleanAdded(key, patch, spec) {
    if (patch['+'] !== true || !spec.add || !ELEMENT_ID.test(idOf(key)) || find(A.base, key)) return null;
    var whole = spec.fields.every(function (f) {
      var v = has(patch, f) ? patch[f] : null;
      return plainValue(v) && A.edit.accepts(key, f, v, true);
    });
    return whole ? made({ '+': true }, patch, spec.fields) : null;
  }
  function cleanChange(key, patch, spec) {
    var kept = {};
    Object.keys(patch).forEach(function (f) {
      if (spec.fields.indexOf(f) >= 0 && plainValue(patch[f]) && A.edit.accepts(key, f, patch[f])) kept[f] = patch[f];
    });
    return Object.keys(kept).length ? kept : null;
  }
  function clean(edits) {
    var out = {};
    if (!isObject(edits)) return out;
    Object.keys(edits).forEach(function (key) {
      var spec = specOf(key), patch = edits[key], kept;
      if (!spec || key.indexOf(':') < 0 || idOf(key) === '') return;
      if (patch === null) { if (spec.remove && find(A.base, key)) out[key] = null; return; }
      if (!isObject(patch)) return;
      kept = has(patch, '+') ? cleanAdded(key, patch, spec) : cleanChange(key, patch, spec);
      if (kept) out[key] = kept;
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
    remember();
    A.redraw();
  }

  A.edit = {
    labels: { element: function (key) { return key; }, field: function (f) { return f; }, value: function (f, v) { return v === null ? '\u2014' : String(v); } },
    diff: diff, apply: apply, current: current, count: count, change: change, undo: undo, adopt: adopt, clean: clean,
    /* a new element of `kind` with these values: its id, or false. The element of `key` out: true or false */
    add: add, remove: remove,
    /* a type that knows more of its values (a sprint that exists, a number that makes sense) replaces this;
       `added` is true for a field of an element being added, which the model does not hold yet */
    accepts: function () { return true; },
    /* a type whose fields depend on one another replaces this: the text that says why a model cannot stand,
       '' when it can. A change or an undo that leads to such a model is not applied (change returns false)
       and the Changes tab shows the text; held edits that lead to one are dropped. */
    refusal: function () { return ''; },
    refused: function () { return refused; }
  };

  /* ---------- the Changes tab ---------- */

  function esc(x) { return A.esc(x); }

  function changeRows(key, e) {
    var L = A.edit.labels, was = find(A.base, key) || {};
    if (e === null) return '<div>' + esc(A.t('Removed')) + '</div>';
    if (e['+']) return '<div>' + esc(A.t('Added')) + '</div>';
    return Object.keys(e).map(function (f) {
      return '<div>' + esc(L.field(f)) + ': ' + esc(L.value(f, was[f] === undefined ? null : was[f])) + ' \u2192 ' + esc(L.value(f, e[f])) + '</div>';
    }).join('');
  }
  function changeItem(key, e, off) {
    var element = find(e === null ? A.base : A.model, key);
    return '<li><b>' + esc(A.edit.labels.element(key, element)) + '</b>' + changeRows(key, e) +
      '<button type="button" class="tool" data-undo="' + esc(key) + '"' + off + '>' + esc(A.t('Undo')) + '</button></li>';
  }

  function changesHtml() {
    var edits = current(), keys = Object.keys(edits), off = A.board.locked() ? ' disabled' : '';
    var no = refused ? '<p role="alert"><b>' + esc(refused) + '</b></p>' : '';
    if (!keys.length) return no + '<p class="muted">' + esc(A.t('No changes yet: what you change is listed here, each with its Undo.')) + '</p>';
    var items = keys.map(function (key) { return changeItem(key, edits[key], off); }).join('');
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
