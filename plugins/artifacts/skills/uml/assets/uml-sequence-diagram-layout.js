/* UML sequence diagram layout: participant columns and step rows, computed from the model, the text
   measurements and the geometry unit u (the theme's --arrowhead), with no layout library: the same
   model always gives the same drawing. Loaded before the renderer (assets/ helper files come first);
   registers on Artifact.seq. No style value lives here: every size is a multiple of u or comes from the
   shared primitives' metrics (Artifact.headerMetrics, Artifact.zoneMetrics, Artifact.chipMetrics).

   Each interaction is laid out on its own and the frames are stacked, the main one first.
     columns   participants in model order, kept contiguous per box; the gap between two lifelines is the
               widest of: what their heads, notes, frames and loops reach into it; what the labels of the
               messages between them need (a message that spans several gaps shares its label over them)
     rows      a cursor runs down the step tree: a message takes its label block, its line and u; a
               fragment adds its tag row, a guard row per further operand and u on exit
     bars      a message with steps (or a reply) opens an activation bar on its receiver, closed after
               its last step; a bar nested on an active lifeline is offset u/2 to the right
   S.layout(model, view) returns {width, height, interactions: [...]}, each interaction holding the
   geometry the renderer draws: cols, boxes, messages, frames, refs, notes, states, gates. */
(function () {
  'use strict';
  var A = window.Artifact;
  var S = (A.seq = A.seq || {});
  var HM = A.headerMetrics, ZM = A.zoneMetrics;

  /* ---------- metrics ---------- */

  function metrics() {
    var u = A.px('--arrowhead');
    return {
      u: u,
      lh: Math.round(u * 1.75),          /* a line of an edge label */
      pad: u * 0.25,                     /* label to its line */
      noteLine: Math.round(u * 2),       /* a line of a note */
      tagH: Math.round(u * 2.5),         /* the pentagon tag of a frame */
      stateH: Math.round(u * 2.75),
      maxLabel: u * 32,                  /* a label wider than this wraps */
      maxSelf: u * 16,                   /* the same for a message to itself, which sits beside its lifeline */
      maxNote: u * 28,
      loopW: u * 2, loopH: u * 1.5,
      barW: u, barStep: u / 2,
      actorFig: u * 3,
      framePad: u * 1.5,
      margin: u * 2,
      minHead: u * 9
    };
  }
  S.metrics = metrics;

  function wrap(text, cls, max) {
    var words = String(text).split(/\s+/), lines = [], cur = '';
    words.forEach(function (w) {
      var cand = cur ? cur + ' ' + w : w;
      if (cur && A.textWidth(cand, cls) > max) { lines.push(cur); cur = w; } else cur = cand;
    });
    if (cur) lines.push(cur);
    return lines.length ? lines : [''];
  }

  /* a message label: the number in the data face, then the text, wrapped */
  function labelOf(m, num, text, max) {
    var M = m.M, numW = A.textWidth(String(num), 't-data') + M.u * 0.5, lines = [], w = 0;
    if (text) {
      lines = wrap(text, 'edge-label', max || M.maxLabel);
      lines.forEach(function (l, i) { w = Math.max(w, A.textWidth(l, 'edge-label') + (i ? 0 : numW)); });
    } else { lines = ['']; w = numW; }   /* the number stands alone on a line */
    return { num: num, lines: lines, w: Math.ceil(w), numW: numW };
  }

  /* ---------- analysis: columns, constraints, the tree of nodes ---------- */

  function namesIn(steps, out) {
    function add(n) { if (typeof n === 'string') out[n] = true; }
    (steps || []).forEach(function (s) {
      if (s.message !== undefined) { add(s.from); add(s.to); namesIn(s.steps, out); }
      else if (s.fragment) (s.operands || []).forEach(function (o) { namesIn(o.steps, out); });
      else if (s.ref) {
        (s.over || []).forEach(add);
        (s.in || []).forEach(function (g) { add(g.from); });
        (s.out || []).forEach(function (g) { add(g.to); });
      } else if (s.note !== undefined) { add(s.leftOf); add(s.rightOf); (s.over || []).forEach(add); }
      else if (s.state !== undefined) add(s.on);
      else if (s.destroy !== undefined) { add(s.destroy); add(s.by); }
    });
  }

  /* the participants of an interaction, in model order, each box's participants together at the place of
     its first */
  function orderColumns(model, it) {
    var used = {};
    namesIn(it.steps, used);
    var ps = model.participants.filter(function (p) { return used[p.name]; }), out = [], done = {};
    ps.forEach(function (p) {
      if (done[p.name]) return;
      if (!p.box) { done[p.name] = true; out.push(p); return; }
      ps.forEach(function (q) { if (q.box === p.box && !done[q.name]) { done[q.name] = true; out.push(q); } });
    });
    return out;
  }

  /* the head of a participant: its width, its height, and what it shows */
  function headOf(p, M, hasBoxes, boxGroup) {
    var chips = (p.stereotypes || []).map(function (s) { return { label: '«' + s + '»', role: 'stereotype' }; });
    var group = hasBoxes ? (p.box ? boxGroup[p.box] : 'neutral') : 0;
    var h = { p: p, chips: chips, group: group, ungrouped: hasBoxes && !p.box };
    if (p.kind === 'actor') {
      h.actor = true;
      h.w = Math.ceil(Math.max(A.textWidth(p.name, 't-label'), M.actorFig) + M.u);
      h.h = Math.round(M.actorFig + M.u * 0.5 + M.lh);
    } else {
      h.rows = p.type ? 1 : 0;
      var typeW = p.type ? A.textWidth(p.type, 't-data') + 2 * HM.padX : 0;
      h.w = Math.ceil(Math.max(M.minHead, A.headerNodeMinWidth(p.name, chips), typeW));
      h.h = A.headerNodeHeight(h.rows);
    }
    return h;
  }

  function frameOf(kind, parent) {
    var F = { kind: kind, parent: parent, min: Infinity, max: -Infinity, children: [], reachL: {}, reachR: {}, needW: 0 };
    if (parent) parent.children.push(F);
    return F;
  }

  /* One interaction: build the tree of nodes, collect the constraints, then place the columns. */
  function analyse(model, it, view, ctx) {
    var M = ctx.M, u = M.u;
    var cols = orderColumns(model, it), idx = {};
    cols.forEach(function (p, i) { idx[p.name] = i; });
    var heads = cols.map(function (p) { return headOf(p, M, ctx.hasBoxes, ctx.boxGroup); });
    var n = cols.length;
    var L = heads.map(function (h) { return h.w / 2; }), R = L.slice();
    var reqs = [], gateL = [], gateR = [], numbering = { n: 0 };
    var st = { depth: cols.map(function () { return 0; }), frames: [], path: [], created: {} };
    var I = { name: it.name, cols: cols, heads: heads, idx: idx, M: M, n: n, nodes: null, frames: [], refs: [], root: frameOf('sd', null) };

    function reach(col, side, v) {
      if (side === 'L') L[col] = Math.max(L[col], v); else R[col] = Math.max(R[col], v);
      st.frames.forEach(function (F) {
        var map = side === 'L' ? F.reachL : F.reachR;
        map[col] = Math.max(map[col] || 0, v);
      });
    }
    function involve(col) {
      st.frames.forEach(function (F) { F.min = Math.min(F.min, col); F.max = Math.max(F.max, col); });
    }
    function colOf(name) { return name === undefined ? -1 : idx[name]; }
    function barReach(col) { return st.depth[col] * M.barStep + M.barW / 2 + u; }
    function nextNum() { numbering.n += 1; return numbering.n; }
    var ref = { M: M };

    function msgLabel(text, max) { return labelOf(ref, nextNum(), text, max); }

    function buildMessage(s) {
      var kind = s.kind, from = colOf(s.from), to = colOf(s.to);
      var lab = msgLabel(s.message, from >= 0 && from === to ? M.maxSelf : 0);
      var m = { t: 'msg', kind: kind, from: from, to: to, found: s.found === true, lost: s.lost === true,
        fromGate: s.fromGate, toGate: s.toGate, text: s.message, lab: lab, self: from >= 0 && from === to, kids: [], reply: null, frs: st.frames.slice(),
        depthFrom: from >= 0 ? st.depth[from] : 0, depthTo: to >= 0 ? st.depth[to] : 0, path: st.path.slice() };
      [from, to].forEach(function (c) { if (c >= 0) { involve(c); reach(c, 'L', barReach(c)); reach(c, 'R', barReach(c)); } });
      var span = lab.w + 3 * u + (m.depthFrom + m.depthTo) * M.barStep;
      if (m.self) {
        reach(from, 'R', m.depthFrom * M.barStep + M.barW / 2 + M.loopW + u * 0.5 + lab.w);
      } else if (from >= 0 && to >= 0) {
        if (kind === 'create') span += heads[to].w / 2;
        reqs.push({ a: Math.min(from, to), b: Math.max(from, to), W: span });
      }
      /* a found message is a gate with no name on the left edge, a lost one on the right edge */
      if (m.fromGate || m.found) gateL.push({ col: to, need: span });
      if (m.toGate || m.lost) gateR.push({ col: from, need: span });
      if (kind === 'create') st.created[to] = true;
      var hasBar = (s.steps && s.steps.length) || (kind === 'sync' && s.reply !== undefined);
      m.hasBar = !!hasBar;
      if (to >= 0 && hasBar) st.depth[to] += 1;
      if (s.steps && kind !== 'create') m.kids = buildSteps(s.steps);
      if (to >= 0 && hasBar) st.depth[to] -= 1;
      if (kind === 'sync' && s.reply !== undefined && from >= 0 && to >= 0) {
        var rl = msgLabel(s.reply === true ? '' : s.reply, m.self ? M.maxSelf : 0);
        m.reply = { lab: rl, text: s.reply === true ? '' : s.reply, shown: view.replies };
        if (view.replies && to >= 0 && from >= 0 && to !== from) {
          reqs.push({ a: Math.min(from, to), b: Math.max(from, to), W: rl.w + 3 * u + (m.depthFrom + m.depthTo + 1) * M.barStep });
        }
        if (view.replies && m.self) reach(from, 'R', m.depthFrom * M.barStep + M.barW / 2 + M.loopW + u * 0.5 + rl.w);
      }
      return m;
    }

    function buildDestroy(s) {
      var col = colOf(s.destroy), by = colOf(s.by);
      var d = { t: 'destroy', col: col, by: by, path: st.path.slice(), frs: st.frames.slice() };
      involve(col);
      if (by >= 0) {
        involve(by);
        d.lab = msgLabel('«destroy»');
        d.text = '«destroy»';
        d.depthBy = st.depth[by];
        reqs.push({ a: Math.min(by, col), b: Math.max(by, col), W: d.lab.w + 3 * u + d.depthBy * M.barStep });
        reach(by, 'L', barReach(by)); reach(by, 'R', barReach(by));
      }
      return d;
    }

    function noteBox(s) {
      var cls = 't-label-sm', padX = u * 1.25, chip = s.stereotype ? A.chipWidth('«' + s.stereotype + '»') : 0;
      var lines = wrap(s.note, cls, M.maxNote), w = 0;
      lines.forEach(function (l) { w = Math.max(w, A.textWidth(l, cls)); });
      w = Math.ceil(Math.max(w, chip) + 2 * padX);
      var h = lines.length * M.noteLine + 2 * u + (s.stereotype ? A.chipMetrics.height + u * 0.25 : 0);
      return { w: w, h: Math.ceil(h), lines: lines, cls: cls, padX: padX };
    }

    function buildNote(s) {
      var b = noteBox(s), nd = { t: 'note', step: s, box: b, path: st.path.slice(), frs: st.frames.slice() };
      if (s.over) {
        var cs = s.over.map(colOf);
        nd.a = Math.min.apply(null, cs); nd.b = Math.max.apply(null, cs);
        cs.forEach(involve);
        if (nd.a === nd.b) { reach(nd.a, 'L', b.w / 2 + u * 0.5); reach(nd.a, 'R', b.w / 2 + u * 0.5); }
        else reqs.push({ a: nd.a, b: nd.b, W: b.w - 2 * u });
      } else {
        var c = colOf(s.leftOf !== undefined ? s.leftOf : s.rightOf);
        nd.a = nd.b = c; nd.side = s.leftOf !== undefined ? 'L' : 'R';
        involve(c);
        reach(c, nd.side, st.depth[c] * M.barStep + M.barW / 2 + u + b.w + u * 0.5);
      }
      return nd;
    }

    function buildState(s) {
      var c = colOf(s.on), w = Math.ceil(A.textWidth(s.state, 't-label-sm') + 3 * u);
      involve(c);
      reach(c, 'L', w / 2 + u * 0.5); reach(c, 'R', w / 2 + u * 0.5);
      return { t: 'state', col: c, w: w, text: s.state, path: st.path.slice(), frs: st.frames.slice() };
    }

    function closeFrame(F, needW) {
      var a = F.min, b = F.max;
      var children = F.children;
      var padL = Math.max(M.framePad, (F.reachL[a] || 0) + u * 0.5), padR = Math.max(M.framePad, (F.reachR[b] || 0) + u * 0.5);
      children.forEach(function (C) {
        if (C.min === a) padL = Math.max(padL, C.padL + u);
        if (C.max === b) padR = Math.max(padR, C.padR + u);
      });
      F.padL = padL; F.padR = padR;
      F.needW = needW;
      if (a === b) {
        var half = Math.max(padL + padR, needW) / 2;
        F.padL = Math.max(padL, half); F.padR = Math.max(padR, half);
        reach(a, 'L', F.padL); reach(a, 'R', F.padR);
      } else {
        reach(a, 'L', padL); reach(b, 'R', padR);
        reqs.push({ a: a, b: b, W: needW - padL - padR });
      }
    }

    function buildFragment(s) {
      var F = frameOf('frag', st.frames[st.frames.length - 1] || I.root);
      st.frames.push(F);
      var nd = { t: 'frag', op: s.fragment, F: F, ops: [], path: st.path.slice() };
      var tagW = Math.ceil(A.textWidth(s.fragment, 't-frame') + 2 * u * 1.0), needW = tagW;
      var entry = st.depth.slice();
      (s.operands || []).forEach(function (o, i) {
        var guard = o.guard ? '[' + o.guard + ']' : '';
        st.path.push(s.fragment + (o.guard ? ' [' + o.guard + ']' : ''));
        st.depth = entry.slice();
        var kids = buildSteps(o.steps);
        st.path.pop();
        nd.ops.push({ guard: guard, kids: kids });
        var gw = guard ? Math.ceil(A.textWidth(guard, 't-data')) : 0;
        needW = Math.max(needW, i === 0 && guard ? tagW + u + gw + u : gw + 2 * u);
      });
      st.depth = entry;
      st.frames.pop();
      closeFrame(F, needW);
      I.frames.push(F);
      return nd;
    }

    function buildRef(s) {
      var F = frameOf('ref', st.frames[st.frames.length - 1] || I.root), outer = st.frames.slice();
      st.frames.push(F);
      var over = (s.over || []).map(colOf);
      over.forEach(involve);
      var nd = { t: 'ref', name: s.ref, F: F, ins: [], outs: [], target: model.interactions.some(function (x) { return x.name === s.ref; }) ? s.ref : null,
        path: st.path.slice(), frs: outer, a: Math.min.apply(null, over), b: Math.max.apply(null, over) };
      function gateUse(g, dir) {
        var col = colOf(dir === 'in' ? g.from : g.to), lab = msgLabel(g.message);
        involve(col);
        return { dir: dir, col: col, gate: g.gate, kind: g.kind || 'async', text: g.message, lab: lab, depth: st.depth[col], path: st.path.slice() };
      }
      (s.in || []).forEach(function (g) { nd.ins.push(gateUse(g, 'in')); });
      (s.out || []).forEach(function (g) { nd.outs.push(gateUse(g, 'out')); });
      st.frames.pop();
      var needW = Math.ceil(Math.max(A.textWidth('ref', 't-frame') + 2 * u, A.textWidth(s.ref, 't-label') + 4 * u));
      var uses = nd.ins.concat(nd.outs);
      uses.forEach(function (g) {
        var need = g.lab.w + 3 * u + g.depth * M.barStep;
        g.need = need;
        /* the side: the nearer edge of the frame; the frame keeps room beside its edge column */
        var mid = (nd.a + nd.b) / 2;
        g.side = g.dir === 'in' ? (g.col <= mid ? 'L' : 'R') : (g.col >= mid ? 'R' : 'L');
        var map = g.side === 'L' ? F.reachL : F.reachR, edgeCol = g.side === 'L' ? nd.a : nd.b;
        if (g.col === edgeCol) map[edgeCol] = Math.max(map[edgeCol] || 0, need);
        involve(g.col);
      });
      F.min = nd.a; F.max = nd.b;
      /* gate uses outside the covered columns widen nothing: the message runs to the edge */
      closeFrame(F, needW);
      I.refs.push(nd);
      return nd;
    }

    function buildSteps(steps) {
      var out = [];
      (steps || []).forEach(function (s) {
        if (s.message !== undefined) out.push(buildMessage(s));
        else if (s.fragment) out.push(buildFragment(s));
        else if (s.ref) out.push(buildRef(s));
        else if (s.note !== undefined) { if (view.notes) out.push(buildNote(s)); }
        else if (s.state !== undefined) { if (view.notes) out.push(buildState(s)); }
        else if (s.destroy !== undefined) out.push(buildDestroy(s));
      });
      return out;
    }

    I.nodes = buildSteps(it.steps);

    /* boxes: a zone around the heads of its participants */
    var boxes = [];
    ctx.model.boxes && ctx.model.boxes.forEach(function (b) {
      var members = [];
      cols.forEach(function (p, i) { if (p.box === b.id) members.push(i); });
      if (!members.length) return;
      var a = members[0], z = members[members.length - 1], zp = ZM.pad;
      var labelW = Math.ceil(A.textWidth(b.label, 'zone-label') + 2 * ZM.labelX);
      reach(a, 'L', heads[a].w / 2 + zp); reach(z, 'R', heads[z].w / 2 + zp);
      if (a === z) { var half = Math.max(heads[a].w + 2 * zp, labelW) / 2; reach(a, 'L', half); reach(a, 'R', half); }
      else reqs.push({ a: a, b: z, W: labelW - heads[a].w / 2 - heads[z].w / 2 - 2 * zp });
      boxes.push({ box: b, a: a, z: z });
    });
    I.boxes = boxes;

    /* gaps: what the reaches of two neighbours need, then the label and frame constraints, shortest
       spans first, the deficit going to the narrowest gap of the span */
    var d = [], i;
    for (i = 0; i + 1 < n; i++) d.push(Math.ceil(R[i] + L[i + 1] + 2 * u));
    reqs.sort(function (p, q) { return (p.b - p.a) - (q.b - q.a) || p.a - q.a; });
    reqs.forEach(function (r) {
      var sum = 0, k;
      for (k = r.a; k < r.b; k++) sum += d[k];
      if (sum >= r.W) return;
      var at = r.a;
      for (k = r.a; k < r.b; k++) if (d[k] < d[at]) at = k;
      d[at] += Math.ceil(r.W - sum);
    });
    var x = [0];
    for (i = 0; i + 1 < n; i++) x.push(x[i] + d[i]);
    /* the frame's left edge is at 0: room for the reaches of the first column, the frames that start
       there, and a message that enters through a gate */
    var shift = L[0] + M.margin;
    gateL.forEach(function (g) { shift = Math.max(shift, g.need - x[g.col]); });
    I.x = x.map(function (v) { return v + shift; });
    var right = I.x[n - 1] + R[n - 1];
    gateR.forEach(function (g) { right = Math.max(right, I.x[g.col] + g.need); });
    I.width = Math.ceil(right + M.margin);
    I.L = L; I.R = R; I.created = st.created;
    return I;
  }

  /* ---------- placement: rows, bars, geometry for the renderer ---------- */

  function place(I, view, model) {
    var M = I.M, u = M.u, lh = M.lh, cols = I.cols, x = I.x, n = I.n;
    var G = { cols: [], boxes: [], messages: [], frames: [], refs: [], notes: [], states: [], bars: [], gates: [] };
    var hasBoxes = !!(model.boxes && model.boxes.length);
    var tagText = 'sd ' + I.name, tagW = Math.ceil(A.textWidth(tagText, 't-frame') + 2 * u);
    var y = M.tagH + u * 1.5;
    var zoneTop = y, headTop = y + (hasBoxes && I.boxes.length ? ZM.padTop : 0);
    var hh = 0;
    I.heads.forEach(function (h, i) { if (!I.created[i]) hh = Math.max(hh, h.h); });
    var stack = cols.map(function () { return []; });
    I.cols_ = cols.map(function (p, i) {
      return { index: i, p: p, h: I.heads[i], x: x[i], headY: headTop, created: !!I.created[i], lifeEnd: null, destroyY: null };
    });
    var C = I.cols_;
    y = headTop + hh + u * 1.5;

    function barEdge(col, dir) { /* the edge of the innermost open bar facing `dir` (1: right) */
      var s = stack[col];
      if (!s.length) return x[col];
      return x[col] + (s.length - 1) * M.barStep + dir * M.barW / 2;
    }
    function newBarEdge(col, dir) { return x[col] + stack[col].length * M.barStep + dir * M.barW / 2; }

    function msgRowTop(lab) { return y + lab.lines.length * lh + M.pad; }

    function addMessage(m) { G.messages.push(m); return m; }

    function dirOf(a, b) { return x[b] >= x[a] ? 1 : -1; }

    function labelBox(lab, x1, x2, lineY) {
      var w = lab.w, cx = (x1 + x2) / 2;
      return { x: cx - w / 2, y: lineY - M.pad - lab.lines.length * lh, w: w, h: lab.lines.length * lh, cx: cx, lines: lab.lines, num: lab.num };
    }

    function gateName(msg, name, edgeX, dir, lineY) {
      G.gates.push({ name: name, x: edgeX + dir * u * 0.5, y: lineY + u * 0.5 + lh / 2, anchor: dir > 0 ? 'start' : 'end', msg: msg });
    }

    function placeMsg(m, frame) {
      var lab = m.lab, lines = lab.lines.length, lineY, msg;
      var kind = m.kind;
      var rowExtra = (m.fromGate || m.toGate) ? lh : 0;
      if (kind === 'create') {
        var hc = I.heads[m.to];
        lineY = Math.max(y + lines * lh + M.pad, y + hc.h / 2);
      } else lineY = msgRowTop(lab);
      var fromX, toX, pts, dir;
      msg = { kind: kind, number: lab.num, text: m.text, lab: lab, from: m.from, to: m.to, y: lineY, found: m.found, lost: m.lost,
        fromGate: m.fromGate, toGate: m.toGate, path: m.path, frs: m.frs, dashed: kind === 'create', shape: kind === 'sync' ? 'head' : 'arrow' };
      if (m.self) {
        var x1 = barEdge(m.from, 1);
        pts = [{ x: x1, y: lineY }, { x: x1 + M.loopW, y: lineY }, { x: x1 + M.loopW, y: lineY + M.loopH }, { x: x1, y: lineY + M.loopH }];
        msg.pts = pts; msg.self = true;
        msg.labelBox = { x: x1 + M.loopW + u * 0.5, y: lineY + M.loopH / 2 - lines * lh / 2, w: lab.w, h: lines * lh, anchor: 'start', lines: lab.lines, num: lab.num };
        y = Math.max(lineY + M.loopH, msg.labelBox.y + msg.labelBox.h) + u;
        if (m.hasBar) {
          stack[m.to].push({ y1: lineY + M.loopH, depth: stack[m.to].length });
        }
        addMessage(msg);
        return { msg: msg, openY: lineY + M.loopH };
      }
      if (m.found) {
        dir = 1;
        toX = m.hasBar ? newBarEdge(m.to, -1) : barEdge(m.to, -1);
        fromX = null; msg.gateEdge = 'L'; msg.dot = 'from';
      } else if (m.lost) {
        dir = 1;
        fromX = barEdge(m.from, 1);
        toX = null; msg.gateEdge = 'R'; msg.dot = 'to';
      } else if (m.fromGate) {
        toX = m.hasBar ? newBarEdge(m.to, -1) : barEdge(m.to, -1);
        fromX = null; dir = 1; msg.gateEdge = 'L';
      } else if (m.toGate) {
        fromX = barEdge(m.from, 1); toX = null; dir = 1; msg.gateEdge = 'R';
      } else {
        dir = dirOf(m.from, m.to);
        fromX = barEdge(m.from, dir);
        if (kind === 'create') toX = x[m.to] - dir * I.heads[m.to].w / 2;
        else toX = m.hasBar ? newBarEdge(m.to, -dir) : barEdge(m.to, -dir);
      }
      msg.x1 = fromX; msg.x2 = toX;
      if (m.fromGate) gateName(msg, m.fromGate, 0, 1, lineY);
      if (m.toGate) gateName(msg, m.toGate, I.width, -1, lineY);
      if (m.hasBar && m.to >= 0) {
        stack[m.to].push({ y1: lineY, depth: stack[m.to].length });
      }
      if (kind === 'create') {
        var cr = C[m.to];
        cr.headY = lineY - I.heads[m.to].h / 2;
        y = Math.max(lineY + u, cr.headY + I.heads[m.to].h + u * 0.5);
      } else y = lineY + u + rowExtra;
      msg.labelBox = null;
      addMessage(msg);
      return { msg: msg, openY: lineY };
    }

    function closeBar(col, y2) {
      var b = stack[col].pop();
      G.bars.push({ col: col, depth: b.depth, y1: b.y1, y2: Math.max(y2, b.y1 + u * 1.5) });
    }

    function placeReply(m, mo) {
      var r = m.reply, lab = r.lab, lines = lab.lines.length, lineY = msgRowTop(lab);
      var msg = { kind: 'reply', number: lab.num, text: r.text, lab: lab, from: m.to, to: m.from, y: lineY, path: m.path, frs: m.frs, dashed: true, shape: 'arrow' };
      if (m.self) {
        var x1 = barEdge(m.from, 1);
        msg.pts = [{ x: x1, y: lineY }, { x: x1 + M.loopW, y: lineY }, { x: x1 + M.loopW, y: lineY + M.loopH }, { x: x1, y: lineY + M.loopH }];
        msg.self = true;
        msg.labelBox = { x: x1 + M.loopW + u * 0.5, y: lineY + M.loopH / 2 - lines * lh / 2, w: lab.w, h: lines * lh, anchor: 'start', lines: lab.lines, num: lab.num };
        y = Math.max(lineY + M.loopH, msg.labelBox.y + msg.labelBox.h) + u;
        addMessage(msg);
        return lineY;
      }
      var dir = dirOf(m.to, m.from);
      msg.x1 = barEdge(m.to, dir);
      msg.x2 = m.from >= 0 ? barEdge(m.from, -dir) : msg.x1;
      /* the reply returns to the sender's innermost bar, which is the sender's own, not the one the
         message opened on its receiver */
      y = lineY + u;
      addMessage(msg);
      return lineY;
    }

    function inFrames(path) { return path; }

    function placeNodes(nodes, frame) {
      nodes.forEach(function (nd) {
        var top;
        if (nd.t === 'msg') {
          var mo = placeMsg(nd, frame);
          var lineY = mo.openY;
          nd.kids.length && placeNodes(nd.kids, frame);
          if (nd.hasBar && nd.to >= 0) {
            var closeY;
            if (nd.reply && nd.reply.shown) {
              closeY = placeReply(nd, mo);
            } else closeY = Math.max(y - u, lineY + u * 1.5);
            closeBar(nd.to, closeY);
          } else if (nd.reply && nd.reply.shown) placeReply(nd, mo);
        } else if (nd.t === 'destroy') {
          var dy;
          if (nd.by >= 0) {
            var l = nd.lab, ly = y + l.lines.length * lh + M.pad, dir2 = dirOf(nd.by, nd.col);
            G.messages.push({ kind: 'destroy', number: l.num, text: nd.text, lab: l, from: nd.by, to: nd.col, y: ly, path: nd.path, frs: nd.frs, dashed: false, shape: 'head',
              x1: barEdge(nd.by, dir2), x2: x[nd.col] - dir2 * u * 0.8 });
            dy = ly; y = ly + u * 1.5;
          } else { dy = y + u * 0.8; y = dy + u; }
          C[nd.col].destroyY = dy;
        } else if (nd.t === 'note') {
          top = y;
          var b = nd.box, nx, s = nd.step;
          if (s.over) { var cx2 = (x[nd.a] + x[nd.b]) / 2; nx = nd.a === nd.b ? cx2 - b.w / 2 : x[nd.a] - u * 1.0; if (nd.a !== nd.b) b = { w: x[nd.b] - x[nd.a] + 2 * u, h: b.h, lines: b.lines, cls: b.cls, padX: b.padX }; }
          else if (nd.side === 'L') nx = x[nd.a] - (stack[nd.a].length * M.barStep + M.barW / 2 + u) - b.w;
          else nx = x[nd.a] + (stack[nd.a].length * M.barStep + M.barW / 2 + u);
          G.notes.push({ x: nx, y: top, w: b.w, h: b.h, lines: b.lines, cls: b.cls, padX: b.padX, stereotype: s.stereotype, path: nd.path, frs: nd.frs });
          y = top + b.h + u;
        } else if (nd.t === 'state') {
          G.states.push({ x: x[nd.col] - nd.w / 2, y: y, w: nd.w, h: M.stateH, text: nd.text, path: nd.path, frs: nd.frs });
          y += M.stateH + u * 0.75;
        } else if (nd.t === 'frag') {
          var y0 = y, F = nd.F, fx = x[F.min] - F.padL, fw = x[F.max] + F.padR - fx;
          var fr = { op: nd.op, x: fx, y: y0, w: fw, tag: { w: Math.ceil(A.textWidth(nd.op, 't-frame') + 2 * u) }, seps: [], guards: [], F: F, path: nd.path, depth: 0 };
          var anc = F.parent; while (anc && anc.kind !== 'sd') { fr.depth++; anc = anc.parent; }
          G.frames.push(fr);
          F.placed = fr;
          y = y0 + M.tagH + u * 0.5;
          nd.ops.forEach(function (o, i) {
            if (i === 0) {
              if (o.guard) fr.guards.push({ text: o.guard, x: fx + fr.tag.w + u, y: y0 + M.tagH / 2 });
            } else {
              y += u * 0.25;
              fr.seps.push(y);
              if (o.guard) fr.guards.push({ text: o.guard, x: fx + u, y: y + lh / 2 + u * 0.25 });
              y += lh + u * 0.5;
            }
            placeNodes(o.kids, frame);
          });
          fr.h = y - y0;
          y = y + u;
        } else if (nd.t === 'ref') {
          var r0 = y, F2 = nd.F, rx = x[F2.min] - F2.padL, rw = x[F2.max] + F2.padR - rx;
          var rf = { name: nd.name, x: rx, y: r0, w: rw, target: nd.target, F: F2, path: nd.path, frs: nd.frs, uses: [], nameY: 0 };
          F2.placed = rf;
          y = r0 + M.tagH + u * 0.5;
          rf.nameY = y + lh / 2;
          y += 2.25 * u;
          nd.ins.concat(nd.outs).forEach(function (g) {
            var lineY2 = y + g.lab.lines.length * lh + M.pad, dir3 = g.side === 'L' ? -1 : 1;
            var edgeX = g.side === 'L' ? rx : rx + rw;
            var m2 = { kind: g.kind, number: g.lab.num, text: g.text, lab: g.lab, from: g.dir === 'in' ? g.col : -1, to: g.dir === 'in' ? -1 : g.col, y: lineY2,
              path: g.path, frs: nd.frs, dashed: false, shape: g.kind === 'sync' ? 'head' : 'arrow', gate: g.gate, refGate: rf };
            if (g.dir === 'in') { m2.x1 = barEdge(g.col, dir3); m2.x2 = edgeX; }
            else { m2.x1 = edgeX; m2.x2 = barEdge(g.col, -dir3); m2.entering = true; }
            addMessage(m2); rf.uses.push(m2);
            gateName(m2, g.gate, edgeX, -dir3, lineY2);
            y = lineY2 + u + lh;
          });
          rf.h = y - r0;
          G.refs.push(rf);
          y = y + u;
        }
      });
    }

    placeNodes(I.nodes, null);
    var end = y + u * 0.5;
    C.forEach(function (c) { c.lifeEnd = c.destroyY !== null ? c.destroyY : end; });
    var bottom = end;
    if (hasBoxes && I.boxes.length) {
      I.boxes.forEach(function (b) {
        var a = b.a, z = b.z, zp = ZM.pad;
        var x1 = Math.min(x[a] - I.heads[a].w / 2 - zp, (x[a] + x[z]) / 2 - Math.max(0, (A.textWidth(b.box.label, 'zone-label') + 2 * ZM.labelX) / 2));
        var x2 = Math.max(x[z] + I.heads[z].w / 2 + zp, (x[a] + x[z]) / 2 + (A.textWidth(b.box.label, 'zone-label') + 2 * ZM.labelX) / 2);
        G.boxes.push({ box: b.box, x: x1, y: zoneTop, w: x2 - x1, h: end + ZM.pad - zoneTop, group: model.boxes.indexOf(b.box) + 1 });
      });
      bottom = end + ZM.pad;
    }
    var h = Math.ceil(bottom + u * 1.5);
    return { w: I.width, h: h, tag: { w: tagW, h: M.tagH, text: tagText }, headTop: headTop, headBottom: headTop + hh, G: G, cols: C };
  }

  /* ---------- entry point ---------- */

  /* view: {replies, notes} */
  S.layout = function (model, view) {
    var M = metrics();
    var boxGroup = {};
    (model.boxes || []).forEach(function (b, i) { boxGroup[b.id] = i + 1; });
    var ctx = { M: M, model: model, hasBoxes: !!(model.boxes && model.boxes.length), boxGroup: boxGroup };
    var out = { M: M, interactions: [], width: 0, height: 0 };
    var margin = M.margin * 1.25, y = margin;
    model.interactions.forEach(function (it, k) {
      var I = analyse(model, it, view, ctx), P = place(I, view, model);
      var entry = { index: k, name: it.name, x: margin, y: y, w: P.w, h: P.h, I: I, P: P, G: P.G, cols: P.cols, tag: P.tag, headTop: P.headTop, headBottom: P.headBottom, gates: it.gates || [] };
      out.interactions.push(entry);
      out.width = Math.max(out.width, P.w);
      y += P.h + M.margin;
    });
    out.width = Math.ceil(out.width + 2 * margin);
    out.height = Math.ceil(y - M.margin + margin);
    return out;
  };
})();
