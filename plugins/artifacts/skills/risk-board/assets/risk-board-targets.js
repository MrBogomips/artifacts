/* risk-board-targets.js: the targets on the matrix. An open mark in the target's cell (drawn hidden by
   risk-board-draw.js) is shown for the picked risk, or for all of them, and joined from the risk's own mark
   by the shared connector. Positions are read from the laid out page, so this runs after a drawing, a
   change of the picked element and a change of size. */
(function () {
  "use strict";
  const A = window.Artifact;
  let showAll = () => false, frame = 0;

  /* orthogonal, from the edge of one mark to the edge of the other. In one column the line runs beside the
     marks, each in its own lane, so that it crosses none and two lines are not taken for one. */
  function route(a, b, lane) {
    const overlap = (lo, hi, lo2, hi2) => (Math.min(hi, hi2) - Math.max(lo, lo2) > 4 ? (Math.max(lo, lo2) + Math.min(hi, hi2)) / 2 : null);
    const x = overlap(a.left, a.right, b.left, b.right), y = overlap(a.top, a.bottom, b.top, b.bottom);
    if (x !== null) {
      const beside = Math.max(a.right, b.right) + 9 + 6 * lane, ay = (a.top + a.bottom) / 2, by = (b.top + b.bottom) / 2;
      return [{ x: a.right, y: ay }, { x: beside, y: ay }, { x: beside, y: by }, { x: b.right, y: by }];
    }
    const right = b.left > a.left;
    if (y !== null) return [{ x: right ? a.right : a.left, y }, { x: right ? b.left : b.right, y }];
    const cy = (a.top + a.bottom) / 2, cx = (b.left + b.right) / 2;
    return [{ x: right ? a.right : a.left, y: cy }, { x: cx, y: cy }, { x: cx, y: b.top > a.top ? b.top : b.bottom }];
  }

  function join(matrix) {
    const old = matrix.querySelector(".rk-links");
    if (old) old.remove();
    const origin = matrix.getBoundingClientRect(), links = [];
    const box = (el) => { const r = el.getBoundingClientRect();
      return { left: r.left - origin.left, right: r.right - origin.left, top: r.top - origin.top, bottom: r.bottom - origin.top }; };
    const marks = Array.from(matrix.querySelectorAll("[data-pick]"));
    const shown = Array.from(matrix.querySelectorAll("[data-target]")).map((target) => {
      const mine = marks.find((e) => e.dataset.pick === target.dataset.target), picked = mine.classList.contains("is-picked");
      target.hidden = !(picked || showAll());
      return { target, mine, picked };
    }).filter((s) => !s.target.hidden);
    const lanes = new Map(); /* lines already running beside each column */
    shown.forEach((s) => {
      const a = box(s.mine), column = Math.round(a.left), lane = lanes.get(column) || 0, b = box(s.target);
      const points = route(a, b, lane);
      if (points.length === 4) lanes.set(column, lane + 1);
      links.push({ points, picked: s.picked });
    });
    if (!links.length) return;
    const hops = A.hops(links.map((l) => l.points));
    const lines = links.map((l, i) => {
      const g = A.edgePath(l.points, { head: true, hops: hops[i] });
      if (l.picked) g.classList.add("hl");
      return g;
    });
    matrix.appendChild(A.el("svg", { "class": "rk-links", "aria-hidden": "true" }, lines));
  }

  function draw() {
    if (frame) return;
    frame = requestAnimationFrame(() => { frame = 0; document.querySelectorAll("#drawing .rk-matrix").forEach(join); });
  }

  /* all(): whether every target is shown */
  function watch(all) {
    showAll = all;
    const drawing = document.getElementById("drawing");
    A.on("drawn", draw);
    /* only class changes (the picked element): what join() changes is not observed */
    new MutationObserver(draw).observe(drawing, { subtree: true, attributes: true, attributeFilter: ["class"] });
    if (typeof ResizeObserver !== "undefined") new ResizeObserver(draw).observe(drawing);
  }

  window.RBT = { watch };
})();
