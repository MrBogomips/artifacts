/* roadmap-drag.js: a bar or a milestone taken by hand (the gesture is shared/page/drag.js). The body moves
   it, an edge changes one end. It follows the pointer without the page being drawn again; the dates it would take
   show beside it and a dashed outline shows where it would land; nothing changes until it is dropped.
   RM.drag(host): host.layout() the chart's layout, host.snap(), host.picked(key), host.drop(key, patch). */
(function () {
  "use strict";
  const A = window.Artifact, RM = (window.RM = window.RM || {}), t = (k, v) => A.t(k, v);
  const EDGE = 36; /* near the frame's edge the view scrolls */

  RM.drag = function (host) {
    const frame = () => document.getElementById("frame");
    const box = (cls, parent) => { const e = document.createElement("div"); e.className = cls; parent.appendChild(e); return e; };

    function lift(g) {
      const grip = g.target.closest("[data-grip]");
      const chart = g.el.closest(".rm-chart"), l = host.layout(), m = A.model;
      const item = g.key.startsWith("item:"), list = item ? m.items : m.milestones;
      const data = list.find((x) => x.id === g.key.slice(g.key.indexOf(":") + 1));
      Object.assign(g, { mode: grip ? grip.getAttribute("data-grip") : "move", chart, l, item, data, left: parseFloat(g.el.style.left), width: parseFloat(g.el.style.width) || 0,
        top: parseFloat(g.el.style.top), from: g.x - chart.getBoundingClientRect().left, lane: data.lane || "", full: chart.style.width });
      g.bar = item ? { start: RM.dayOf(data.start), end: RM.dayOf(data.end) } : { start: RM.dayOf(data.date), end: RM.dayOf(data.date) };
      g.ghost = box("rm-ghost" + (item ? "" : " mile"), chart);
      g.ghost.style.cssText = `left:${g.left}px;top:${g.top}px;width:${g.width}px`;
      g.land = box("rm-land" + (item ? "" : " mile"), chart);
      g.tip = box("rm-tip data", chart);
      g.el.classList.add("is-dragged");
      chart.classList.add("is-dragging");
    }

    /* what the drop would set, from where the pointer is over the chart */
    function target(g) {
      const rect = g.chart.getBoundingClientRect(), dx = g.px - rect.left - g.from, delta = Math.round(dx / g.l.ppd);
      const snap = g.alt ? "day" : host.snap(), mode = g.item ? g.mode : "move";
      const next = g.item ? (mode === "move" ? RM.move(g.bar, delta, snap) : RM.resize(g.bar, mode, delta, snap))
        : RM.move(g.bar, delta, "day"); /* a milestone is a day, taken by the day */
      const y = g.py - rect.top;
      const row = mode === "move" ? g.l.rows.find((r) => y >= r.top && y < r.top + r.height && (r.lane || !g.item)) : null;
      return { dx, next, lane: row ? (row.lane ? row.lane.id : "") : g.lane, row };
    }

    function follow(g) {
      const { dx, next, lane, row } = target(g), l = g.l, move = g.mode === "move" || !g.item;
      let left = g.left, width = g.width;
      if (move) left += dx;
      else if (g.mode === "end") width = Math.max(l.ppd, g.width + dx);
      else { width = Math.max(l.ppd, g.width - dx); left = g.left + g.width - width; }
      g.el.style.left = left + "px";
      if (g.item) g.el.style.width = width + "px";
      const home = l.rows.find((r) => g.top >= r.top && g.top < r.top + r.height);
      const top = row && lane !== g.lane ? row.top + (g.top - home.top < row.height - RM.LINE ? g.top - home.top : RM.PAD / 2) : g.top;
      g.el.style.top = top + "px";
      g.chart.querySelectorAll(".rm-lane").forEach((e) => e.classList.toggle("is-target", move && e.getAttribute("data-lane") === lane));
      const x = g.item ? l.x(next.start) : l.x(next.start) + l.ppd / 2;
      g.land.style.cssText = `left:${x}px;top:${top}px;width:${g.item ? l.x(next.end + 1) - x : 0}px`;
      const dates = g.item ? `${RM.range(RM.isoOf(next.start), RM.isoOf(next.end))} · ${t("wk", { n: RM.weeks(next) })}` : A.date(RM.isoOf(next.start));
      g.tip.textContent = dates;
      const end = left + width;
      if (end + 60 > parseFloat(g.chart.style.width)) g.chart.style.width = end + 160 + "px"; /* the period grows with the bar */
      g.tip.style.left = seen(g, g.px - g.tip.offsetWidth / 2, g.tip.offsetWidth) + "px";
      g.tip.style.top = (top >= RM.LINE ? top - 24 : top + RM.LINE) + "px";
    }

    /* a left edge, in the chart, that keeps a box `w` wide in sight: right of the names, left of the frame's end */
    function seen(g, x, w) {
      const rect = g.chart.getBoundingClientRect(), f = frame();
      const low = g.chart.previousElementSibling.getBoundingClientRect().right, high = f.getBoundingClientRect().left + f.clientWidth;
      return Math.max(low + 2, Math.min(x, high - w - 4)) - rect.left;
    }

    function area(g) {
      const f = frame().getBoundingClientRect(), names = g.chart.previousElementSibling.getBoundingClientRect().right;
      return { left: names + EDGE / 2, right: f.right - EDGE, top: f.top + EDGE * 2, bottom: f.bottom - EDGE };
    }

    function restore(g) {
      g.el.style.left = g.left + "px";
      g.el.style.top = g.top + "px";
      if (g.item) g.el.style.width = g.width + "px";
      g.el.classList.remove("is-dragged");
      g.chart.classList.remove("is-dragging");
      g.chart.style.width = g.full;
      g.chart.querySelectorAll(".rm-lane").forEach((e) => e.classList.remove("is-target"));
      [g.ghost, g.land, g.tip].forEach((e) => e.remove());
    }

    function drop(g) {
      const { next, lane } = target(g), was = g.bar, item = g.item;
      const patch = {};
      if (next.start !== was.start) patch[item ? "start" : "date"] = RM.isoOf(next.start);
      if (item && next.end !== was.end) patch.end = RM.isoOf(next.end);
      if (lane !== g.lane) patch.lane = lane || null;
      g.end();
      host.drop(g.key, patch);
    }

    A.drag({ selector: ".rm-item, .rm-mile", picked: host.picked, lift, follow, area, restore, drop });
  };
})();
