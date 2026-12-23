/* Save, for a type that lets the viewer change its model (edit.js) and lists shared/page/save.js in the
   "shared" list of its metadata. On a published page whose viewer can edit it, the host offers the artifact
   capability: Save publishes the whole document again, written from the changed model and the page's own
   parts (each style, script and model block by its fixed id, in the shell the assembler kept in the page),
   never from the live page. Where the capability is not offered (a local file, a viewer who cannot edit)
   nothing is saved: the page says so and the changes can be copied (edit.js). The result is the document
   shared/scripts/artifact_page.py writes for the changed model. */
(function () {
  'use strict';

  var A = window.Artifact;
  var capability = null, busy = false, message = '';

  var CLOSE = '</' + 'script>'; /* written in two parts: this file is itself inlined in a script block */

  function byId(id) { return document.getElementById(id); }

  /* the same escaping as artifact_page.py json_for_script and html.escape */
  function jsonForScript(value) {
    return JSON.stringify(value, null, 1).replace(/[<>&\u2028\u2029]/g, function (c) {
      return '\\u' + ('0000' + c.charCodeAt(0).toString(16)).slice(-4);
    });
  }
  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#x27;' }[c]; });
  }
  /* the text of a block the assembler wrote as <tag id>\n<text>\n</tag> */
  function part(id) {
    var el = byId(id);
    return el ? el.textContent.slice(1, -1) : '';
  }

  function documentHtml(model) {
    var shell = JSON.parse(byId('shell').textContent), externals = JSON.parse(byId('externals').textContent), title = typeof model.title === 'string' ? model.title : model.meta.title;
    var values = {
      LANG: escapeHtml(document.documentElement.getAttribute('lang') || 'en'),
      TITLE: escapeHtml(title),
      TYPE: escapeHtml(document.body.getAttribute('data-type')),
      DESCRIPTION: model.description ? '      <p class="page-desc">' + escapeHtml(model.description) + '</p>' : '',
      THEME_CSS: part('theme'), PAGE_CSS: part('page'),
      TYPE_STYLE: byId('type') ? '<style id="type">\n' + part('type') + '\n</style>\n' : '',
      CORE_JS: part('core'), CHROME_JS: part('chrome'), BOARD_JS: part('board'),
      EXTERNAL_SCRIPTS: JSON.parse(byId('externals').textContent).join('\n'), /* the assembler's tags: never the live page's, where the host may add scripts */
      TYPE_JS: part('renderer'),
      TYPE_META_BLOCK: byId('type-meta') ? '<script type="application/json" id="type-meta">\n' + part('type-meta') + '\n' + CLOSE + '\n' : '',
      SHELL_BLOCK: '<script type="application/json" id="shell">\n' + jsonForScript(shell).replace(/\{\{/g, '\\u007b{') + '\n' + CLOSE + '\n'
        + '<script type="application/json" id="externals">\n' + jsonForScript(externals) + '\n' + CLOSE + '\n',
      MODEL_JSON: jsonForScript(model)
    };
    return shell.replace(/\{\{([A-Z_]+)\}\}/g, function (all, name) {
      if (!(name in values)) throw new Error('the page shell has an unknown part: ' + name);
      return values[name];
    });
  }

  function sync() {
    if (A.edit) A.edit.renderBar();
  }

  function save() {
    if (!capability || busy || !A.edit.count()) return;
    var model = A.model;
    var saved = false;
    busy = true;
    message = A.t('Saving\u2026');
    sync();
    Promise.resolve().then(function () { return capability.publish(documentHtml(model)); }).then(function () {
      A.base = model;
      message = A.t('Saved');
      saved = true;
    }, function (err) {
      var code = err && err.code;
      if (code === 'not_granted' || code === 'not_writer') { capability = null; message = ''; }
      else message = code === 'conflict' ? A.t('Someone else saved first: reload the page to see their version.')
        : A.t('Save failed: {msg}', { msg: (err && (err.message || code)) || '?' });
    }).then(function () {
      busy = false;
      A.panel.refresh();
      sync();
      if (saved) A.redraw(); /* what a type keeps against the saved model (undo steps) follows */
    });
  }

  document.addEventListener('click', function (ev) {
    if (ev.target.closest && ev.target.closest('#save-page')) save();
  });

  A.save = {
    available: function () { return !!capability; },
    busy: function () { return busy; },
    clear: function () { if (!busy) message = ''; },
    /* the bar's words for n changes */
    say: function (n) {
      if (message) return message;
      if (!n) return '';
      var n1 = n === 1;
      return capability ? (n1 ? A.t('1 edit not saved') : A.t('{n} edits not saved', { n: n }))
        : (n1 ? A.t('1 edit: not saved here, this is a simulation') : A.t('{n} edits: not saved here, this is a simulation', { n: n }));
    },
    actions: function (box, n) {
      A.fill(box, capability && (n || busy) ? '<button type="button" class="tool" id="save-page"' + (busy ? ' disabled' : '') + '>' + A.esc(A.t('Save')) + '</button>' : '');
    },
    documentHtml: documentHtml
  };

  A.on('init', function () {
    if (window.claude && window.claude.use) {
      Promise.resolve().then(function () { return window.claude.use('artifact'); }).then(function (c) { capability = c; sync(); }, function () { /* no capability */ });
    }
  });
})();
