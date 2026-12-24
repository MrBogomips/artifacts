/* The bridge between an artifact page and AskStage (or any board that speaks its page protocol).
   The page runs on its own as it always did. It says `ready` to its parent frame; only a parent that
   answers with a `state` turns the question mode on (body.on-board). Nothing is configured: a page
   opened from a file or published is never on a board, and then nothing here shows.

   On a board the page
   - takes the board's mode and its neutral values (as values of existing tokens, so no color of its own),
   - lets the person comment on any element of the drawing (the panel's pick card, a numbered mark on the
     element, the Comments list),
   - hands over one answer when the person presses a decision:
       value   { decision: 'approve' | 'changes', comments: [{ key, element, text }] }
       summary 'Approved, 2 comments'
     key is the element's stable key (core.js, A.hl): 'node:<ref>' or 'link:<ref>', ref being the model's
     own id or name. At most 15 comments of 600 characters, and the whole value under the board's limit,
   - draws every control from the last `state`: the answer is only ever the person's click, and the page
     says "Confirmed" only when the state holds the answer.

   A type that lets the person change the model (edit.js) registers what it contributes with
   A.board.register: its edits join the value ({ decision, comments, edits }), count in the summary and the
   status line, and are adopted from the answer the board holds, as the comments are. A diagram registers
   nothing and its value is as above.

   A page may be listed for several questions. The answer goes to the question selected on the board when
   it is still open, else to the first open one. No question left open (answered, declined, closed) makes
   the page read-only.
   No style value lives here: the look is page.css. */
(function () {
  'use strict';

  var A = window.Artifact;
  var MAX_COMMENTS = 15, MAX_TEXT = 600, MAX_ELEMENT = 100, MAX_KEY = 120, MAX_VALUE = 11000, SIZE_DELAY = 250, SIZE_MAX = 100000;
  var WORDS = { approve: 'Approved', changes: 'Changes requested' }; /* the keys of the page's words (A.t) */
  /* the board's neutral values, as the page's own token roles (design D3) */
  var NEUTRALS = { '--canvas': 'surface', '--surface': 'ground', '--ink': 'text', '--ink-2': 'muted', '--grid': 'line' };

  var FACES = ['--font-display', '--font-body', '--font-data'];

  var state = null;       /* the last `state`: what the board holds */
  var targetId = null;    /* the question the page answers */
  var notes = {};         /* key -> {element, text}: the person's comments, in the order made */
  var edited = false;     /* the person changed the comments and the board does not hold them yet */
  var wanted = null;      /* a decision pressed and not yet held by the board */
  var adopted = false;    /* the comments come from an answer the board held */
  var picked = null;      /* the info of the pinned element (core.js, A.hl) */
  var forceField = false; /* the comment field shows the notes even while it has the focus */
  var themed = [];        /* the properties the board's theme set on the root */
  var extra = null;       /* what a type contributes to the answer (A.board.register): {key, get, adopt, count, hint} */
  var adoptedExtra = '{}'; /* the contribution as the board last held it, to tell the person's own changes */
  var memory = Object.create(null); /* question id -> what the person has on it and has not sent: kept while another question is active */
  var wasOff = false;     /* the page was locked at its last refresh (the views of a type with a contribution follow it) */

  function byId(id) { return document.getElementById(id); }
  var inFrame = window.parent !== window;
  function say(message) {
    if (inFrame) window.parent.postMessage(Object.assign({ askstage: 1 }, message), '*');
  }

  /* ---------- the question and the held answer ---------- */

  function isOpen(q) { return q.status !== 'answered' && q.status !== 'declined'; }

  function target() {
    var qs = state.questions, active = qs.filter(function (q) { return q.id === state.active; })[0];
    if (state.closed) return active || qs[0] || null;
    return (active && isOpen(active) && active) || qs.filter(isOpen)[0] || active || qs[0] || null;
  }

  function locked(q) { return !q || !!state.closed || !isOpen(q); }

  /* a text cut to `max` characters, as a person counts them: never through the middle of a pair of UTF-16 units */
  function cut(v, max) {
    if (v.length <= max) return v;
    var out = v.slice(0, max), last = out.charCodeAt(out.length - 1);
    return last >= 0xd800 && last <= 0xdbff ? out.slice(0, -1) : out;
  }
  function dropLast(v) { return cut(v, v.length - 1); }
  function text(v, max) { return typeof v === 'string' ? cut(v, max) : ''; }

  /* what the board holds for the question, or null: only a value of the shape this page hands over */
  function held(q) {
    var v = q && q.answer && q.answer.value;
    if (!v || !WORDS[v.decision] || !Array.isArray(v.comments)) return null;
    if (extra && (!v[extra.key] || typeof v[extra.key] !== 'object' || Array.isArray(v[extra.key]))) return null;
    var out = { decision: v.decision, comments: v.comments.map(function (c) {
      return { key: text(c && c.key, MAX_KEY), element: text(c && c.element, MAX_ELEMENT), text: text(c && c.text, MAX_TEXT) };
    }) };
    if (extra) out[extra.key] = extra.clean ? extra.clean(v[extra.key]) : v[extra.key];
    return out;
  }

  function mine() { return extra ? JSON.stringify(extra.get()) : ''; }
  function value(decision, comments) {
    var v = { decision: decision, comments: comments };
    if (extra) v[extra.key] = extra.get();
    return v;
  }

  function list() {
    return Object.keys(notes).map(function (key) {
      return { key: cut(key, MAX_KEY), element: notes[key].element, text: notes[key].text };
    });
  }

  function count() { return Object.keys(notes).length; }
  function plural(n) { return n === 1 ? A.t('1 comment') : A.t('{n} comments', { n: n }); }
  function editsCount(h) { return extra ? extra.count(h && h[extra.key]) : 0; }
  /* "2 edits, 1 comment": what an answer carries */
  function counts(edits, comments) {
    return (extra ? (edits === 1 ? A.t('1 edit') : A.t('{n} edits', { n: edits })) + ', ' : '') + plural(comments);
  }
  /* the held answer is what the page holds now: the comments, and the contribution */
  function same(h) {
    return JSON.stringify(h.comments) === JSON.stringify(list()) && (!extra || JSON.stringify(h[extra.key]) === mine());
  }
  function size(decision) { return JSON.stringify(value(decision, list())).length; }
  function tooBig() { return size('changes') > MAX_VALUE; }

  /* the value must stay under the board's limit at the longest input, quotes and line breaks included */
  function fits(key, value) {
    var saved = notes[key], fit;
    notes[key] = { element: (saved && saved.element) || (picked ? text(picked.title, MAX_ELEMENT) : ''), text: value };
    fit = !tooBig();
    if (saved) notes[key] = saved; else delete notes[key];
    return fit;
  }

  /* ---------- the board's theme ---------- */

  /* Returns true when the faces of the drawing changed: it is measured in them, so it is drawn again. */
  function applyTheme(theme) {
    var faces = FACES.map(A.token).join('|');
    var root = document.documentElement, tokens = (theme && theme.tokens) || {}, dark = !!theme && theme.mode === 'dark';
    if (theme && (theme.mode === 'dark' || theme.mode === 'light')) root.setAttribute('data-theme', theme.mode);
    themed.forEach(function (name) { root.style.removeProperty(name); });
    themed = [];
    function put(name, value) {
      if (typeof value !== 'string' || !value) return;
      root.style.setProperty(name, value);
      themed.push(name);
    }
    Object.keys(NEUTRALS).forEach(function (name) { put(name, tokens[NEUTRALS[name]]); });
    put('--node', tokens[dark ? 'surface' : 'ground']);
    /* the controls of the page take the board's own look (page.css, last section) */
    Object.keys(tokens).forEach(function (name) { put('--ask-' + name, tokens[name]); });
    /* the board's faces for the whole page, the drawing included; the theme's own end each list */
    FACES.forEach(function (name) {
      var face = tokens[name === '--font-data' ? 'font-mono' : 'font-sans'];
      if (typeof face === 'string' && face) put(name, face + ', ' + A.token(name));
    });
    return FACES.map(A.token).join('|') !== faces;
  }

  /* ---------- the state from the board ---------- */

  /* The contribution follows the board's answer unless the person changed it since the board last held it:
     their changes stay, and are confirmed by pressing a decision. A closed question takes the board's. */
  function syncExtra(h, q) {
    if (!extra) return;
    var now = mine(), theirs = h ? JSON.stringify(h[extra.key]) : null;
    if (h) {
      if (now === theirs || now === adoptedExtra || locked(q)) { if (now !== theirs) extra.adopt(h[extra.key]); adoptedExtra = theirs; }
    } else if (now === adoptedExtra && adoptedExtra !== JSON.stringify(extra.empty)) {
      extra.adopt(null);
      adoptedExtra = mine();
    }
  }

  /* What the person has on a question stays with it when another one becomes the target, and comes back with it. */
  function remember() {
    if (targetId === null) return;
    memory[targetId] = { notes: notes, edited: edited, wanted: wanted, adopted: adopted,
      extra: extra ? extra.get() : null, adoptedExtra: adoptedExtra };
  }
  function recall(id) {
    var m = memory[id];
    notes = m ? m.notes : {}; edited = m ? m.edited : false; wanted = m ? m.wanted : null; adopted = m ? m.adopted : false;
    if (extra) { extra.adopt(m ? m.extra : null); adoptedExtra = m ? m.adoptedExtra : mine(); }
  }

  function receive(next) {
    var first = !state, q;
    state = next;
    document.body.classList.add('on-board');
    if (applyTheme(state.theme)) { A.clearMeasureCache(); A.redraw(); }
    q = target();
    if (q && q.id !== targetId) { remember(); targetId = q.id; recall(q.id); }
    var h = held(q);
    syncExtra(h, q);
    if (h) {
      if (same(h)) { edited = false; if (wanted === h.decision) wanted = null; }
      if (!edited) {
        notes = {};
        h.comments.forEach(function (c) { notes[c.key] = { element: c.element, text: c.text }; });
      }
      adopted = true;
    } else if (adopted) {
      /* the board dropped the answer it held: the comments that came with it go too */
      notes = {}; edited = false; wanted = null; adopted = false; forceField = true;
    }
    if (first && A.refit) A.refit(); /* the bar changed: so did the frame */
    refresh();
  }

  window.addEventListener('message', function (ev) {
    if (!inFrame || ev.source !== window.parent || !ev.data || ev.data.askstage !== 1) return;
    if (ev.data.type === 'state' && Array.isArray(ev.data.questions)) receive(ev.data);
    else if (ev.data.type === 'closed') receive(Object.assign({ questions: [] }, state, { closed: { by: ev.data.by, reason: ev.data.reason } }));
  });

  /* ---------- drawing the page's own parts from what it holds ---------- */

  function pending(q) {
    var h = held(q);
    if (h) return !same(h) || (!!wanted && wanted !== h.decision);
    return count() > 0 || !!wanted || editsCount() > 0;
  }

  function statusLine(q) {
    var h = held(q), n = count();
    if (!q) return '';
    if (state.closed) return A.t('This session is closed. Nothing can be changed.');
    if (q.status === 'answered') return A.t('Sent. The answer is final.');
    if (q.status === 'declined') return A.t('Declined.');
    if (tooBig()) return A.t('Too many changes for one answer ({n} characters of {max}): undo some.', { n: size('changes'), max: MAX_VALUE });
    if (pending(q)) {
      var cur = editsCount(), any = n || cur;
      return any ? A.t('{counts} not confirmed yet: press your decision (just after a decision, wait a few seconds first).', { counts: counts(cur, n) })
        : A.t('Not confirmed yet: press your decision (just after a decision, wait a few seconds first).');
    }
    if (h) return A.t('Confirmed: {decision}, {counts}. Press a decision again to change it.',
      { decision: A.t(WORDS[h.decision]).toLowerCase(), counts: counts(editsCount(h), n) });
    return extra && extra.hint ? extra.hint() : A.t('Pin an element to comment on it, then decide.');
  }

  function refresh() {
    if (!state) return;
    var q = target(), h = held(q), off = locked(q);
    if (extra && off !== wasOff) { wasOff = off; A.redraw(); } /* what a type draws as open or shut follows the lock */
    Array.prototype.forEach.call(document.querySelectorAll('[data-decision]'), function (b) {
      b.setAttribute('aria-pressed', h && h.decision === b.getAttribute('data-decision') ? 'true' : 'false');
      b.disabled = off || tooBig();
    });
    byId('decide-status').textContent = statusLine(q);
    document.querySelector('[data-panel="comments"]').textContent = count() ? A.t('Comments ({n})', { n: count() }) : A.t('Comments');
    drawPins();
    drawPick(off);
    drawComments(off);
  }

  /* a numbered mark on each element that has a comment; a hidden element keeps its comment, in the list */
  function drawPins() {
    Array.prototype.forEach.call(document.querySelectorAll('.note-pin'), function (e) { e.remove(); });
    Array.prototype.forEach.call(document.querySelectorAll('.has-note'), function (e) {
      e.classList.remove('has-note');
      e.removeAttribute('data-note');
    });
    Object.keys(notes).forEach(function (key, i) {
      var info = A.hl.info(key), el = info && info.el;
      if (!el) return;
      if (!el.getBBox) { /* an element of HTML views: a number beside it (page.css, .has-note) */
        el.classList.add('has-note');
        el.setAttribute('data-note', String(i + 1));
        return;
      }
      var edge = info.kind === 'link' && el.querySelector('path.edge'), x, y, box;
      if (edge) { var mid = edge.getPointAtLength(edge.getTotalLength() / 2); x = mid.x; y = mid.y; }
      else { box = el.getBBox(); x = box.x + box.width - 4; y = box.y + 4; }
      el.appendChild(A.el('g', { 'class': 'note-pin' }, [A.el('circle', { cx: x, cy: y, r: 9 }),
        A.el('text', { x: x, y: y + 4 }, [String(i + 1)])]));
    });
  }

  function drawPick(off) {
    var note = byId('pick-note'), status = byId('pick-status');
    if (!picked) return;
    var full = !notes[picked.key] && count() >= MAX_COMMENTS;
    note.disabled = off || full;
    status.textContent = full && !off ? A.t('At most {n} comments: remove one to add another.', { n: MAX_COMMENTS })
      : notes[picked.key] && !off ? A.t('{keys} asks for changes with your comments and goes back to the board.', { keys: SEND_KEYS }) : '';
    if (forceField || document.activeElement !== note) note.value = notes[picked.key] ? notes[picked.key].text : '';
    forceField = false;
  }

  function commentItem(key, off) {
    var info = A.hl.info(key), li = A.h('li', 'comment-item', [
      A.h('div', 'comment-where', notes[key].element), A.h('div', '', notes[key].text)]);
    if (info && (info.el || info.openable)) {
      var show = A.h('button', '', A.t('Show'));
      show.type = 'button';
      show.addEventListener('click', function () { A.hl.pick(key); });
      li.appendChild(show);
    } else {
      li.appendChild(A.h('div', 'comment-gone', A.t('Not drawn in this view.')));
    }
    if (!off) {
      var remove = A.h('button', '', A.t('Remove'));
      remove.type = 'button';
      remove.addEventListener('click', function () { delete notes[key]; edited = true; refresh(); });
      li.appendChild(remove);
    }
    return li;
  }

  function drawComments(off) {
    var box = byId('comment-list');
    box.textContent = '';
    var keys = Object.keys(notes);
    byId('comment-empty').hidden = keys.length > 0;
    keys.forEach(function (key) { box.appendChild(commentItem(key, off)); });
  }

  /* ---------- the person's acts ---------- */

  function onPin(info, via) {
    if (!state) return;
    picked = info;
    if (!info) { A.panel.pick(false); return; }
    byId('pick-title').textContent = info.title;
    var links = byId('pick-links');
    links.textContent = '';
    A.hl.touching(info.key).forEach(function (l) { links.appendChild(A.h('li', '', l.title)); });
    byId('pick-note').value = notes[info.key] ? notes[info.key].text : '';
    A.panel.pick(true);
    drawPick(locked(target()));
    if (via === 'key' && !byId('pick-note').disabled) byId('pick-note').focus();
  }

  function onNote() {
    var field = byId('pick-note'), value = field.value;
    if (!picked || field.disabled) return;
    while (value && !fits(picked.key, value)) value = dropLast(value);
    if (value !== field.value) field.value = value;
    if (value.trim()) notes[picked.key] = { element: (notes[picked.key] || {}).element || text(picked.title, MAX_ELEMENT), text: value };
    else delete notes[picked.key];
    edited = true;
    refresh();
  }

  function decide(decision) {
    var q = target();
    if (locked(q)) return;
    var comments = list();
    if (tooBig()) return;
    wanted = decision;
    say({ type: 'answer', question: q.id, value: value(decision, comments),
      summary: A.t(WORDS[decision]) + ', ' + counts(extra ? extra.count(extra.get()) : 0, comments.length) });
    refresh();
  }

  /* The board's own keys for a Send without the review (Cmd+Shift+Enter, Ctrl+Shift+Enter off a Mac), typed
     in the page: a key pressed in this frame never reaches the board, and a page cannot send. So they ask for
     changes with the comments and edits written so far, and give the focus back to the board, where the next
     press goes on. With nothing written they do nothing: they never approve. */
  var MAC = /Mac|iP(hone|ad|od)/.test(navigator.platform || '');
  var SEND_KEYS = MAC ? '\u2318\u21e7\u21b5' : 'Ctrl+Shift+Enter';

  function onSendKeys(ev) {
    if (!state || ev.key !== 'Enter' || !ev.shiftKey || ev.altKey || ev.isComposing) return;
    if (MAC ? !ev.metaKey || ev.ctrlKey : !ev.ctrlKey || ev.metaKey) return;
    ev.preventDefault();
    ev.stopPropagation();
    if (ev.repeat) return;
    /* a value still being typed is taken first: leaving the field is what hands it to the page */
    var field = document.activeElement && document.activeElement !== document.body ? document.activeElement : null;
    if (field && field.blur) field.blur();
    var q = target();
    if (locked(q) || tooBig() || !(count() || editsCount())) {
      if (field && field.focus && document.activeElement !== field) field.focus({ preventScroll: true });
      return;
    }
    if (pending(q)) decide('changes');
    window.parent.focus();
  }

  /* ---------- the size, for the board's Width and Whole page ---------- */

  var sizeTimer = 0;
  function clampSize(n) { return Math.min(SIZE_MAX, Math.max(1, Math.round(n))); }

  function postSize() {
    if (sizeTimer) return;
    sizeTimer = setTimeout(function () {
      var root = document.documentElement, frame = byId('frame');
      sizeTimer = 0;
      /* the page is window-high, so its natural size is the window's with the drawing's room swapped for the drawing */
      say({ type: 'size', width: clampSize(root.scrollWidth - frame.clientWidth + frame.scrollWidth),
        height: clampSize(root.scrollHeight - frame.clientHeight + frame.scrollHeight) });
    }, SIZE_DELAY);
  }

  /* ---------- what a type contributes to the answer (edit.js) ---------- */

  /* spec: key       the name in the value ('edits');
           empty     what get() gives when there is nothing;
           get()     the contribution now, plain JSON, in a fixed order;
           adopt(v)  take the board's held value, or null for none;
           count(v)  how many changes a value holds;
           hint()    the status line while nothing is pending (optional).
     changed() tells the page the person changed it. locked() is true when the board will take no more. */
  A.board = {
    register: function (spec) { extra = spec; adoptedExtra = JSON.stringify(spec.empty); },
    changed: function () { if (state) refresh(); },
    locked: function () { return !!state && locked(target()); },
    /* the keys the comments name, those of other questions included: edit.js gives none of them to a new element */
    commented: function () {
      return Object.keys(memory).reduce(function (all, id) { return all.concat(Object.keys(memory[id].notes)); }, Object.keys(notes));
    }
  };

  /* ---------- start ---------- */

  A.on('init', function () {
    A.hl.onPin = onPin;
    byId('pick-note').addEventListener('input', onNote);
    Array.prototype.forEach.call(document.querySelectorAll('[data-decision]'), function (b) {
      b.addEventListener('click', function () { decide(b.getAttribute('data-decision')); });
    });
    if (!inFrame) return;
    document.addEventListener('keydown', onSendKeys, true);
    if (typeof ResizeObserver !== 'undefined') {
      var watch = new ResizeObserver(postSize);
      watch.observe(document.documentElement);
      watch.observe(byId('drawing'));
    }
    say({ type: 'ready' });
    postSize();
  });
  A.on('drawn', function () { if (state) refresh(); });
})();
