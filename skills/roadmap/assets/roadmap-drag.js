/* roadmap-drag.js: a bar or a milestone taken by hand: mouse, pen and touch alike. The body moves it, an
   edge changes one end. It follows the pointer without the page being drawn again; the dates it would take
   show beside it and a dashed outline shows where it would land; nothing changes until it is dropped.
   RM.drag(host): host.layout() the chart's layout, host.snap(), host.picked(key), host.drop(key, patch). */
(function () {
  "use strict";
  const A = window.Artifact, RM = (window.RM = window.RM || {}), t = (k, v) => A.t(k, v);
  const START = 4, EDGE = 36, SPEED = 12, INTENT = 8; /* a drag begins; near the frame's edge the view scrolls */

  RM.drag = function (host) {
    let g = null, swallow = false;
    const frame = () => document.getElementById("frame");
    const box = (cls, parent) => { const e = document.createElement("div"); e.className = cls; parent.appendChild(e); return e; };

    function begin(ev) {
      if (ev.button !== 0 || !ev.isPrimary || A.board.locked()) return;
      const el = ev.target.closest && ev.target.closest(".rm-item, .rm-mile");
      if (!el) return;
      const key = el.getAttribute("data-pick");
      /* a swipe over a bar not picked scrolls the page: by touch a bar is picked first */
      if (ev.pointerType === "touch" && host.picked() !== key) return;
      const grip = ev.target.closest("[data-grip]");
      ev.stopPropagation(); /* the frame pans on a drag of its empty part: a bar taken is not that */
      g = { el, key, id: ev.pointerId, mode: grip ? grip.getAttribute("data-grip") : "move", x: ev.clientX, y: ev.clientY, on: false };
    }

    function lift() {
      const chart = g.el.closest(".rm-chart"), l = host.layout(), m = A.model;
      const item = g.key.startsWith("item:"), list = item ? m.items : m.milestones;
      const data = list.find((x) => x.id === g.key.slice(g.key.indexOf(":") + 1));
      Object.assign(g, { on: true, chart, l, item, data, left: parseFloat(g.el.style.left), width: parseFloat(g.el.style.width) || 0,
        top: parseFloat(g.el.style.top), from: g.x - chart.getBoundingClientRect().left, lane: data.lane || "", full: chart.style.width });
      g.bar = item ? { start: RM.dayOf(data.start), end: RM.dayOf(data.end) } : { start: RM.dayOf(data.date), end: RM.dayOf(data.date) };
      g.ghost = box("rm-ghost" + (item ? "" : " mile"), chart);
      g.ghost.style.cssText = `left:${g.left}px;top:${g.top}px;width:${g.width}px`;
      g.land = box("rm-land" + (item ? "" : " mile"), chart);
      g.tip = box("rm-tip data", chart);
      g.el.classList.add("is-dragged");
      chart.classList.add("is-dragging");
      try { g.el.setPointerCapture(g.id); } catch (e) { /* a pointer already gone */ }
      g.timer = setInterval(scrollNear, 30);
    }

    /* what the drop would set, from where the pointer is over the chart */
    function target() {
      const rect = g.chart.getBoundingClientRect(), dx = g.px - rect.left - g.from, delta = Math.round(dx / g.l.ppd);
      const snap = g.alt ? "day" : host.snap(), mode = g.item ? g.mode : "move";
      const next = g.item ? (mode === "move" ? RM.move(g.bar, delta, snap) : RM.resize(g.bar, mode, delta, snap))
        : RM.move(g.bar, delta, "day"); /* a milestone is a day, taken by the day */
      const y = g.py - rect.top;
      const row = mode === "move" ? g.l.rows.find((r) => y >= r.top && y < r.top + r.height && (r.lane || !g.item)) : null;
      return { dx, next, lane: row ? (row.lane ? row.lane.id : "") : g.lane, row };
    }

    function follow() {
      const { dx, next, lane, row } = target(), l = g.l, move = g.mode === "move" || !g.item;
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
      g.tip.style.left = seen(g.px - g.tip.offsetWidth / 2, g.tip.offsetWidth) + "px";
      g.tip.style.top = (top >= RM.LINE ? top - 24 : top + RM.LINE) + "px";
    }

    /* a left edge, in the chart, that keeps a box `w` wide in sight: right of the names, left of the frame's end */
    function seen(x, w) {
      const rect = g.chart.getBoundingClientRect(), f = frame();
      const low = g.chart.previousElementSibling.getBoundingClientRect().right, high = f.getBoundingClientRect().left + f.clientWidth;
      return Math.max(low + 2, Math.min(x, high - w - 4)) - rect.left;
    }

    function scrollNear() {
      const f = frame().getBoundingClientRect(), names = g.chart.previousElementSibling.getBoundingClientRect().right;
      /* only towards where the pointer is going: a bar taken near an edge does not send the view off */
      const dx = g.px > f.right - EDGE && g.px > g.x + INTENT ? SPEED : g.px < names + EDGE / 2 && g.px < g.x - INTENT ? -SPEED : 0;
      const dy = g.py > f.bottom - EDGE && g.py > g.y + INTENT * 3 ? SPEED : g.py < f.top + EDGE * 2 && g.py < g.y - INTENT * 3 ? -SPEED : 0;
      if (dx) frame().scrollLeft += dx;
      if (dy) frame().scrollTop += dy;
      if (dx || dy) follow(); /* at once: the scroll event comes a frame later */
    }

    function move(ev) {
      if (!g || ev.pointerId !== g.id) return;
      if (!ev.buttons) { down(); return; } /* the release was never seen: the drag ends, nothing is set */
      g.px = ev.clientX;
      g.py = ev.clientY;
      g.alt = ev.altKey;
      if (!g.on && Math.hypot(g.px - g.x, g.py - g.y) < START) return;
      if (!g.on) lift();
      ev.preventDefault();
      follow();
    }

    /* put back everything the drag touched: nothing is left to a redraw */
    function down() {
      if (!g) return;
      if (g.on) {
        clearInterval(g.timer);
        g.el.style.left = g.left + "px";
        g.el.style.top = g.top + "px";
        if (g.item) g.el.style.width = g.width + "px";
        g.el.classList.remove("is-dragged");
        g.chart.classList.remove("is-dragging");
        g.chart.style.width = g.full;
        g.chart.querySelectorAll(".rm-lane").forEach((e) => e.classList.remove("is-target"));
        [g.ghost, g.land, g.tip].forEach((e) => e.remove());
      }
      g = null;
    }

    function drop(ev) {
      if (!g || ev.pointerId !== g.id) return;
      if (!g.on) { g = null; return; } /* a click: views.js picks */
      g.px = ev.clientX;
      g.py = ev.clientY;
      const { next, lane } = target(), was = g.bar, key = g.key, item = g.item;
      const patch = {};
      if (next.start !== was.start) patch[item ? "start" : "date"] = RM.isoOf(next.start);
      if (item && next.end !== was.end) patch.end = RM.isoOf(next.end);
      if (lane !== g.lane) patch.lane = lane || null;
      down();
      swallow = true; /* the click that ends a drag is not a pick of whatever is under it now */
      setTimeout(() => { swallow = false; }, 0);
      host.drop(key, patch);
    }

    document.getElementById("drawing").addEventListener("pointerdown", begin); /* under #frame, so before its pan */
    document.addEventListener("pointermove", move);
    document.addEventListener("pointerup", drop);
    document.addEventListener("pointercancel", (ev) => { if (g && ev.pointerId === g.id) down(); });
    document.addEventListener("lostpointercapture", (ev) => { if (g && g.on && ev.pointerId === g.id && ev.target === g.el) down(); });
    document.addEventListener("click", (ev) => { if (swallow) { ev.stopPropagation(); ev.preventDefault(); swallow = false; } }, true);
    document.addEventListener("keydown", (ev) => {
      if (!g || !g.on) return;
      if (ev.key === "Escape") { ev.preventDefault(); ev.stopImmediatePropagation(); down(); swallow = true; document.addEventListener("pointerup", () => setTimeout(() => { swallow = false; }, 0), { once: true }); }
      else if (ev.key === "Alt") { g.alt = true; follow(); }
    }, true);
    document.addEventListener("keyup", (ev) => { if (g && g.on && ev.key === "Alt") { g.alt = false; follow(); } });
    document.addEventListener("scroll", () => { if (g && g.on) follow(); }, true);
    document.addEventListener("dragstart", (ev) => { if (ev.target.closest && ev.target.closest(".rm")) ev.preventDefault(); });
    /* a drawing in the middle of a drag (the board's state, a new size) ends it: the bar under it is gone */
    A.on("drawn", () => { if (g && g.on && !document.contains(g.el)) down(); });
  };
})();
