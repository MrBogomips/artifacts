/* UML timing diagram layout: one lane per lifeline over a shared time axis, computed from the model, the
   text measurements and the geometry unit u (the theme's --arrowhead), with no layout library: the same
   model always gives the same drawing. Loaded before the renderer (assets/ helper files come first);
   registers on Artifact.timing. No style value lives here: every size is a multiple of u or comes from
   the shared primitives' metrics (Artifact.headerMetrics, Artifact.zoneMetrics).

     time      to scale (every `at` a number: x is linear in time) or by order (every `at` names an
               instant of the model's `instants`: the instants are equally spaced)
     axis      ticks on round values (1, 2 or 5 times a power of ten), the least step whose pixel spacing
               takes the widest tick label and a gap, so tick labels never touch; by order, every instant
     scale     the narrowest segment of a timeline gets the least width that holds a short label, within
               a cap: a longer axis than the cap is drawn narrower, never wider
     lanes     one per lifeline in model order, a group's lifelines together; a state lane has one row per
               state (a row high enough for its label face), a value lane one row; the head, the state
               names and the plot share one x origin for every lane
     bands     above each lane, the room of what leaves the lane (a duration or time constraint) and of
               the horizontal run and the label of a message that arrives; items are packed into rows,
               from the lane up, so that no two labels meet and no extension line crosses a label
   T.layout(model, view) returns the geometry the renderer draws. */
(function () {
  'use strict';
  var A = window.Artifact;
  var T = (A.timing = A.timing || {});
  var HM = A.headerMetrics, ZM = A.zoneMetrics;

  function metrics() {
    var u = A.px('--arrowhead');
    return {
      u: u,
      lh: Math.round(u * 1.75),            /* a line of a label */
      rowH: Math.round(u * 2.75),          /* a state row: the label face and room above and below it */
      valueH: Math.round(u * 3.5),         /* a value lane's body */
      margin: Math.round(u * 2.5),
      gap: Math.round(u * 1.5),
      zoneGap: Math.round(u * 1.5),
      maxLabel: u * 24,                    /* a label wider than this wraps */
      minSeg: u * 5,                       /* the width a narrowest segment gets, when the cap allows */
      plotMin: u * 60,
      plotMax: u * 200,
      chev: u * 1.2,                       /* the slant at the end of a value segment */
      bandMin: u * 1.5,
      pad: u * 0.75,                       /* clearance around a label */
      tickLen: u * 0.6
    };
  }
  T.metrics = metrics;

  function wrap(text, cls, max) {
    var words = String(text).split(/\s+/), lines = [], cur = '';
    words.forEach(function (w) {
      var cand = cur ? cur + ' ' + w : w;
      if (cur && A.textWidth(cand, cls) > max) { lines.push(cur); cur = w; } else cur = cand;
    });
    if (cur) lines.push(cur);
    return lines.length ? lines : [''];
  }

  /* the text cut to `max` px with an ellipsis; '' when not even that fits */
  T.fit = function (text, cls, max) {
    if (A.textWidth(text, cls) <= max) return text;
    var t = String(text);
    while (t.length > 1 && A.textWidth(t + '\u2026', cls) > max) t = t.slice(0, -1);
    return t.length > 1 || A.textWidth('\u2026', cls) <= max ? t + '\u2026' : '';
  };

  /* ---------- the clock ---------- */

  function clockOf(model) {
    var c = { byOrder: !!model.instants, names: model.instants || [], unit: model.unit || '' };
    c.pos = function (v) { return c.byOrder ? c.names.indexOf(v) : v; };
    c.text = function (v) { return c.byOrder ? String(v) : T.num(v) + (c.unit ? ' ' + c.unit : ''); };
    return c;
  }

  /* a number as short as it reads: no trailing zeros */
  T.num = function (v) { return String(Number(v.toFixed(10))); };

  /* ---------- ticks on round values ---------- */

  /* ticks of [a, b] at the least round step whose spacing, in px, is at least the widest label and a gap */
  function ticksFor(a, b, k, M) {
    var span = b - a, e = Math.floor(Math.log10(span / 400)), m = [1, 2, 5], i = 0, step, decimals, out;
    for (var guard = 0; guard < 120; guard++) {
      step = m[i] * Math.pow(10, e);
      i += 1; if (i === 3) { i = 0; e += 1; }
      decimals = Math.max(0, -Math.floor(Math.log10(step) + 1e-9));
      out = [];
      var n0 = Math.ceil(a / step - 1e-9), n1 = Math.floor(b / step + 1e-9), widest = 0;
      for (var n = n0; n <= n1; n++) {
        var v = Number((n * step).toFixed(decimals)), text = v.toFixed(decimals);
        widest = Math.max(widest, A.textWidth(text, 't-data'));
        out.push({ v: v, text: text });
      }
      if (step * k >= widest + M.u * 2.5 || out.length <= 1) return out;
    }
    return out;
  }

  /* ---------- the model, prepared ---------- */

  /* the lifelines in model order, each group's lifelines together at the place of its first */
  function ordered(model) {
    var done = Object.create(null), out = [];
    model.lifelines.forEach(function (ll) {
      if (done[ll.name]) return;
      if (!ll.group) { done[ll.name] = true; out.push(ll); return; }
      model.lifelines.forEach(function (o) { if (o.group === ll.group && !done[o.name]) { done[o.name] = true; out.push(o); } });
    });
    return out;
  }

  function prepare(model, view) {
    var clock = clockOf(model), groups = model.groups || [], hasGroups = groups.length > 0, groupNo = Object.create(null), byName = Object.create(null);
    groups.forEach(function (g, i) { groupNo[g.id] = i + 1; });
    var lanes = ordered(model).map(function (ll, i) {
      var lane = { ll: ll, index: i, name: ll.name, kind: ll.kind, group: hasGroups ? (ll.group ? groupNo[ll.group] : 'neutral') : 0,
        groupId: ll.group || null, ungrouped: hasGroups && !ll.group };
      var used = Object.create(null);
      ll.timeline.forEach(function (e) { used[e.state] = true; });
      lane.valueLike = ll.kind === 'value' || view.detail === 'names';
      lane.states = ll.kind === 'state' ? (view.detail === 'all' ? ll.states.slice() : ll.states.filter(function (s) { return used[s]; })) : [];
      lane.entries = ll.timeline.map(function (e, j) {
        return { j: j, t: clock.pos(e.at), at: e.at, text: ll.kind === 'value' ? e.value : e.state, row: lane.states.indexOf(e.state) };
      });
      byName[ll.name] = lane;
      return lane;
    });
    var messages = (model.messages || []).map(function (m, i) {
      return { m: m, i: i, t1: clock.pos(m.at), t2: clock.pos(m.toAt !== undefined ? m.toAt : m.at), a: byName[m.from], b: byName[m.to] };
    });
    messages.sort(function (p, q) { return p.t1 - q.t1 || p.i - q.i; });
    messages.forEach(function (x, n) { x.num = n + 1; });
    var constraints = view.constraints ? (model.constraints || []).map(function (c, i) {
      return { c: c, i: i, lane: byName[c.lifeline], t1: clock.pos(c.kind === 'duration' ? c.from : c.at), t2: c.kind === 'duration' ? clock.pos(c.to) : null };
    }) : [];
    return { clock: clock, lanes: lanes, byName: byName, messages: messages, constraints: constraints, groups: groups, hasGroups: hasGroups, groupNo: groupNo };
  }

  /* ---------- the time scale ---------- */

  function scaleOf(model, P, M) {
    var c = P.clock, s = { byOrder: c.byOrder };
    if (c.byOrder) {
      var widest = 0;
      c.names.forEach(function (n) { widest = Math.max(widest, A.textWidth(n, 't-data')); });
      s.start = 0; s.end = c.names.length - 1;
      s.k = Math.max(M.u * 8, widest + M.u * 2.5);
      s.plotW = Math.ceil(s.k * s.end);
      s.ticks = c.names.map(function (n, i) { return { v: i, text: n }; });
      s.at = function (t) { return t * s.k; };
      return s;
    }
    var times = [];
    P.lanes.forEach(function (l) { l.entries.forEach(function (e) { times.push(e.t); }); });
    P.messages.forEach(function (x) { times.push(x.t1, x.t2); });
    (model.constraints || []).forEach(function (x) { times.push(x.kind === 'duration' ? x.from : x.at); if (x.kind === 'duration') times.push(x.to); });
    var lo = Math.min.apply(null, times), hi = Math.max.apply(null, times);
    s.start = typeof model.start === 'number' ? model.start : lo;
    s.end = typeof model.end === 'number' ? model.end : hi + (hi > s.start ? (hi - s.start) * 0.1 : 1);
    var span = s.end - s.start, need = 0;
    P.lanes.forEach(function (l) {
      l.entries.forEach(function (e, j) {
        var next = j + 1 < l.entries.length ? l.entries[j + 1].t : s.end, dur = next - e.t;
        if (dur <= 0) return;
        /* a value segment gets the room of its text (up to a cap), a state segment the least width */
        var px = l.valueLike ? Math.min(A.textWidth(e.text, 't-label') + 2 * M.chev + M.u, M.u * 16) : M.minSeg;
        need = Math.max(need, px / dur);
      });
    });
    s.plotW = Math.ceil(Math.max(M.plotMin, Math.min(M.plotMax, need ? span * need : M.plotMin)));
    s.k = s.plotW / span;
    s.ticks = ticksFor(s.start, s.end, s.k, M);
    s.at = function (t) { return (t - s.start) * s.k; };
    return s;
  }

  /* ---------- bands: what lies above a lane ---------- */

  /* an item is {x0, x1 (its extent along the axis, label included), h, ext: [{x, dir}]}; ext lists the
     vertical lines it brings into the band: dir 'up' crosses the rows above its own, 'down' the rows below,
     'both' all of them. Rows count from the lane upwards. */
  function covers(dir, from, to) { return dir === 'both' || (dir === 'up' && to > from) || (dir === 'down' && to < from); }

  /* a vertical line that another item brings at the same x is the same line, not a crossing */
  function sameLine(item, x) { return item.ext.some(function (e) { return Math.abs(e.x - x) < 1; }); }

  function clashes(item, r, placed, pad) {
    for (var q = 0; q < placed.length; q++) {
      var o = placed[q];
      if (o.row === r) {
        if (item.x0 < o.x1 + pad && o.x0 < item.x1 + pad) return true;
        continue;
      }
      for (var a = 0; a < item.ext.length; a++) {
        var ea = item.ext[a];
        if (covers(ea.dir, r, o.row) && ea.x > o.x0 - pad / 2 && ea.x < o.x1 + pad / 2 && !sameLine(o, ea.x)) return true;
      }
      for (var b = 0; b < o.ext.length; b++) {
        var eb = o.ext[b];
        if (covers(eb.dir, o.row, r) && eb.x > item.x0 - pad / 2 && eb.x < item.x1 + pad / 2 && !sameLine(item, eb.x)) return true;
      }
    }
    return false;
  }

  var PRIORITY = { dur: 0, time: 0, msgV: 1, msgZ: 1 };

  function packBand(items, M) {
    var placed = [], heights = [];
    /* constraints first: they hold the rows nearest the lane, messages go above them */
    items.slice().sort(function (p, q) { return PRIORITY[p.kind] - PRIORITY[q.kind] || p.x0 - q.x0 || (q.x1 - q.x0) - (p.x1 - p.x0); }).forEach(function (it) {
      var r = 0;
      while (r <= heights.length - 1 && clashes(it, r, placed, M.pad)) r += 1;   /* none free: a row of its own */
      it.row = r;
      heights[r] = Math.max(heights[r] || 0, it.h);
      placed.push(it);
    });
    var total = 0;
    heights.forEach(function (h) { total += h || 0; });
    return { rows: heights, h: items.length ? Math.round(total + M.u * 0.5) : M.bandMin };
  }

  /* the y of the bottom of row r in a band whose bottom is at `bottom` */
  function rowBottom(band, r, bottom) {
    var y = bottom;
    for (var i = 0; i < r; i++) y -= band.rows[i] || 0;
    return y;
  }

  /* ---------- the layout ---------- */

  function headOf(l, M, hasGroups) {
    var chips = (l.ll.stereotypes || []).map(function (s) { return { label: '\u00ab' + s + '\u00bb', role: 'stereotype' }; });
    var rows = l.ll.type ? 1 : 0;
    var typeW = l.ll.type ? A.textWidth(l.ll.type, 't-data') + 2 * HM.padX : 0;
    return { chips: chips, rows: rows, h: A.headerNodeHeight(rows), w: Math.ceil(Math.max(M.u * 9, A.headerNodeMinWidth(l.name, chips), typeW)) };
  }

  function labelBlock(text, M, numW) {
    var lines = wrap(text, 'edge-label', M.maxLabel - (numW || 0)), w = 0;
    lines.forEach(function (ln, i) { w = Math.max(w, A.textWidth(ln, 'edge-label') + (i ? 0 : numW || 0)); });
    return { lines: lines, w: Math.ceil(w), h: lines.length * M.lh };
  }

  T.layout = function (model, view) {
    var M = metrics(), u = M.u, P = prepare(model, view), S = scaleOf(model, P, M);
    var lanes = P.lanes, n = lanes.length;

    /* columns */
    var heads = lanes.map(function (l) { l.head = headOf(l, M, P.hasGroups); return l.head; });
    var headW = 0, namesW = 0;
    heads.forEach(function (h) { headW = Math.max(headW, h.w); });
    lanes.forEach(function (l) { l.states.forEach(function (s) { if (!l.valueLike) namesW = Math.max(namesW, A.textWidth(s, 't-label')); }); });
    heads.forEach(function (h) { h.w = headW; });
    var zoneIn = P.hasGroups ? Math.round(u * 1.5) : 0;
    var headX = M.margin + zoneIn;
    var plotX0 = headX + headW + M.gap + (namesW ? Math.ceil(namesW) + M.gap : 0);
    var lastTick = S.ticks.length ? A.textWidth(S.ticks[S.ticks.length - 1].text, 't-data') / 2 : 0;
    var plotX1 = plotX0 + S.plotW;
    var X = function (t) { return plotX0 + S.at(t); };

    /* lane heights and the segments of a lane */
    lanes.forEach(function (l) {
      l.h = Math.max(l.head.h + Math.round(u * 0.5), l.valueLike ? M.valueH : l.states.length * M.rowH + u);
      if (l.valueLike) { l.bodyH = M.valueH; } else { l.bodyH = l.states.length * M.rowH; }
      l.segs = l.entries.map(function (e, j) {
        var nextT = j + 1 < l.entries.length ? l.entries[j + 1].t : S.end;
        return { e: e, j: j, x0: X(e.t), x1: X(nextT) };
      });
    });

    /* the items of each band: a band is above its lane */
    var bandItems = lanes.map(function () { return []; });
    function sideOf(from, to) { return to.index > from.index ? 1 : -1; }
    P.messages.forEach(function (x) {
      var down = x.b.index > x.a.index, band = down ? x.b.index : x.b.index + 1, xa = X(x.t1), xb = X(x.t2);
      var lab = labelBlock(x.m.message, M, A.textWidth(String(x.num), 't-data') + u * 0.5);
      x.lab = lab; x.band = band; x.xa = xa; x.xb = xb; x.down = down;
      var item;
      if (x.t1 === x.t2) {
        item = { kind: 'msgV', x0: xa, x1: xa + M.pad + lab.w, h: Math.max(lab.h, M.lh) + Math.round(u * 0.5), ext: [{ x: xa, dir: 'both' }] };
      } else {
        /* the label sits right of the line that leaves the sender, on the side that line does not cross */
        item = { kind: 'msgZ', x0: xa, x1: Math.max(xb, xa + M.pad + lab.w), h: lab.h + Math.round(u * 1.25),
          ext: [{ x: xa, dir: down ? 'up' : 'down' }, { x: xb, dir: down ? 'down' : 'up' }] };
      }
      item.msg = x; x.item = item;
      bandItems[band].push(item);
    });
    P.constraints.forEach(function (x) {
      var lab = labelBlock(x.c.label + (x.c.violated ? ' (violated)' : ''), M, 0), xa = X(x.t1), item;
      x.lab = lab;
      if (x.t2 !== null) {
        var xb = X(x.t2), mid = (xa + xb) / 2;
        /* an interval narrower than three u keeps its arrowheads outside, pointing in */
        x.narrow = xb - xa < u * 3;
        var out0 = x.narrow ? u * 2 : 0;
        item = { kind: 'dur', x0: Math.min(xa - out0, mid - lab.w / 2), x1: Math.max(xb + out0, mid + lab.w / 2), h: lab.h + Math.round(u * 1.25),
          ext: [{ x: xa, dir: 'down' }, { x: xb, dir: 'down' }] };
        x.xa = xa; x.xb = xb;
      } else {
        item = { kind: 'time', x0: xa - lab.w / 2, x1: xa + lab.w / 2, h: lab.h + Math.round(u * 1.0), ext: [{ x: xa, dir: 'down' }] };
        x.xa = xa;
      }
      item.con = x; x.item = item;
      bandItems[x.lane.index].push(item);
    });
    var bands = bandItems.map(function (items) { return packBand(items, M); });

    /* vertical positions: bands, lanes, the zones around groups */
    var y = M.margin, zones = [], cur = null;
    function closeZone() { y = cur.bottom = cur.bottom + ZM.pad / 2; cur = null; }
    lanes.forEach(function (l, i) {
      var g = l.groupId;
      if (cur && cur.id !== g) { closeZone(); y += M.zoneGap; }
      if (g && !cur) {
        cur = { id: g, group: P.groupNo[g], label: P.groups[P.groupNo[g] - 1].label || g, y: y, bottom: y };
        zones.push(cur);
        y += ZM.padTop;
      }
      l.bandTop = y; l.bandH = bands[i].h;
      l.top = y + bands[i].h; l.bottom = l.top + l.h;
      y = l.bottom;
      if (cur) cur.bottom = y;
      l.rowsTop = l.top + (l.h - l.bodyH) / 2;
      l.bodyTop = l.rowsTop; l.bodyBottom = l.rowsTop + l.bodyH;
      l.head.x = headX; l.head.y = l.top + (l.h - l.head.h) / 2;
      l.stateRows = l.valueLike ? [] : l.states.map(function (s, r) { return { name: s, y: l.rowsTop + r * M.rowH + M.rowH / 2 }; });
    });
    if (cur) closeZone();
    zones.forEach(function (z) { z.x = M.margin; z.w = plotX1 + zoneIn - M.margin; z.h = z.bottom - z.y; });
    var lanesBottom = lanes[n - 1].bottom;
    y = Math.max(y, lanesBottom) + Math.round(u * 1.5);
    var axisY = y;
    var axisBottom = axisY + M.tickLen + Math.round(u * 0.5) + M.lh;
    var reach = plotX1;
    bandItems.forEach(function (items) { items.forEach(function (it) { reach = Math.max(reach, it.x1); }); });
    var width = Math.ceil(Math.max(plotX1 + zoneIn + M.margin, reach + M.margin, plotX1 + lastTick + M.margin));
    var height = Math.ceil(axisBottom + M.margin);

    /* the level of a lane at a time, and where a message or a constraint meets it */
    function entryAt(l, t) {
      var e = null;
      l.entries.forEach(function (q) { if (q.t <= t) e = q; });
      return e || l.entries[0];
    }
    function levelY(l, t, side) {
      if (l.valueLike) return side > 0 ? l.bodyBottom : l.bodyTop;
      return l.stateRows[Math.max(0, entryAt(l, t).row)].y;
    }

    /* messages: their routes, once the rows have a place */
    P.messages.forEach(function (x) {
      var item = x.item, band = bands[x.band], bandBottom = lanes[x.band].top;
      var bottom = rowBottom(band, item.row, bandBottom), rowTop = bottom - (band.rows[item.row] || item.h);
      var ys = levelY(x.a, x.t1, sideOf(x.a, x.b)), yd = levelY(x.b, x.t2, -sideOf(x.a, x.b));
      if (x.t1 === x.t2) {
        x.pts = [{ x: x.xa, y: ys }, { x: x.xb, y: yd }];
        x.box = { x: x.xa + M.pad, y: bottom - item.h + u * 0.25, anchor: 'start', w: x.lab.w, lines: x.lab.lines, h: x.lab.h };
      } else {
        var run = x.down ? bottom - Math.round(u * 0.5) : rowTop + Math.round(u * 0.5);
        x.pts = [{ x: x.xa, y: ys }, { x: x.xa, y: run }, { x: x.xb, y: run }, { x: x.xb, y: yd }];
        x.box = { x: x.xa + M.pad, y: x.down ? run - u * 0.25 - x.lab.h : run + u * 0.25, anchor: 'start', w: x.lab.w, lines: x.lab.lines, h: x.lab.h };
      }
      x.numW = A.textWidth(String(x.num), 't-data') + u * 0.5;
    });
    P.constraints.forEach(function (x) {
      var item = x.item, band = bands[x.lane.index], bottom = rowBottom(band, item.row, x.lane.top);
      var rowTop = bottom - (band.rows[item.row] || item.h);
      var yl = levelY(x.lane, x.t1, -1);
      x.ys = [yl, x.t2 !== null ? levelY(x.lane, x.t2, -1) : yl];
      if (x.t2 !== null) {
        x.line = bottom - Math.round(u * 0.5);
        x.box = { x: (x.xa + x.xb) / 2 - x.lab.w / 2, y: rowTop + u * 0.25, w: x.lab.w, lines: x.lab.lines, h: x.lab.h };
      } else {
        x.line = bottom - Math.round(u * 0.25);
        x.box = { x: x.xa - x.lab.w / 2, y: rowTop + u * 0.25, w: x.lab.w, lines: x.lab.lines, h: x.lab.h };
      }
    });

    /* a message's label that another message's line runs through moves to the other side of its own line */
    function struck(box, own) {
      var r = { x1: box.x, x2: box.x + box.w, y1: box.y, y2: box.y + box.h }, hit = false;
      P.messages.forEach(function (o) {
        if (o === own) return;
        for (var k = 0; k + 1 < o.pts.length; k++) {
          var a = o.pts[k], b = o.pts[k + 1];
          if (Math.max(a.x, b.x) > r.x1 && Math.min(a.x, b.x) < r.x2 && Math.max(a.y, b.y) > r.y1 && Math.min(a.y, b.y) < r.y2) hit = true;
        }
      });
      return hit;
    }
    P.messages.forEach(function (x) {
      if (!struck(x.box, x)) return;
      var left = { x: x.xa - M.pad - x.lab.w, y: x.box.y, anchor: 'start', w: x.lab.w, lines: x.lab.lines, h: x.lab.h };
      if (left.x >= plotX0 - M.gap && !struck(left, x)) { x.box = left; return; }
      var right = { x: x.xb + M.pad, y: x.box.y, anchor: 'start', w: x.lab.w, lines: x.lab.lines, h: x.lab.h };
      if (x.t1 !== x.t2 && !struck(right, x)) x.box = right;
    });

    return { M: M, u: u, P: P, S: S, lanes: lanes, zones: zones, messages: P.messages, constraints: P.constraints, bands: bands,
      plotX0: plotX0, plotX1: plotX1, namesX: plotX0 - M.gap, headX: headX, axisY: axisY, X: X, levelY: levelY,
      width: width, height: height, top: lanes[0].bandTop, bottom: lanesBottom };
  };
})();
