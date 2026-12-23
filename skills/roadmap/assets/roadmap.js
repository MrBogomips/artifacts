/* roadmap.js: the roadmap's page. It describes the views, the strip, the panel and the edits to
   shared/page/views.js and edit.js. A drag (roadmap-drag.js), the arrows and the card's fields all set
   their fields through A.edit.change, and each step can be taken back (roadmap-steps.js). */
(function () {
  "use strict";
  const A = window.Artifact, RM = (window.RM = window.RM || {}), t = (k, v) => A.t(k, v);
  const st = { zoom: "", snap: "", layout: null, first: null, width: 0, opened: false };
  let now = null, picked = null, follow = null, live = null;

  const derive = (m) => {
    RM.steps.prune(m);
    st.snap = st.snap || m.meta.snap || "week";
    return (now = RM.derive(m));
  };
  const change = (patches) => A.edit.change(patches);
  const names = () => (window.innerWidth <= 620 ? 110 : 170);
  const room = () => Math.max(200, document.getElementById("frame").clientWidth - names() - 28);

  function say(text) {
    if (!live) {
      live = document.createElement("div");
      live.id = "rm-live";
      live.className = "rm-live";
      live.setAttribute("role", "status");
      document.body.appendChild(live);
    }
    live.textContent = text;
  }

  const describe = (key) => {
    const x = (key.startsWith("item:") ? A.model.items : A.model.milestones).find((e) => e.id === key.slice(key.indexOf(":") + 1));
    const lane = A.model.lanes.find((l) => l.id === x.lane);
    return `${x.name}, ${x.start ? RM.range(x.start, x.end) : A.date(x.date)}, ${lane ? lane.name : t("wholePlan")}`;
  };

  function set(key, patch, arrows) {
    if (!RM.steps.take(A.model, key, patch, change, arrows)) {
      if (A.edit.refused()) say(A.edit.refused());
      return false;
    }
    say(describe(key));
    stepsShown();
    return true;
  }

  /* the strip is drawn before a step is remembered: its button follows here */
  function stepsShown() {
    const button = document.getElementById("rm-undo");
    if (button) button.disabled = !RM.steps.count() || A.board.locked();
  }

  function undo() {
    const key = RM.steps.back(A.model, change);
    if (key) say(describe(key));
    stepsShown();
  }

  /* ---------- the arrows on a focused bar ---------- */

  function arrow(ev, key) {
    const item = key.startsWith("item:"), id = key.slice(key.indexOf(":") + 1);
    const x = (item ? now.item : now.milestone).get(id);
    if (ev.key === "ArrowUp" || ev.key === "ArrowDown") {
      const order = (item ? [] : [null]).concat(now.lanes.map((l) => l.id));
      const at = order.indexOf(x.lane || null) + (ev.key === "ArrowUp" ? -1 : 1);
      return at >= 0 && at < order.length ? { lane: order[at] } : {};
    }
    const dir = ev.key === "ArrowLeft" ? -1 : 1;
    const bar = { start: RM.dayOf(item ? x.start : x.date), end: RM.dayOf(item ? x.end : x.date) };
    const next = RM.step(bar, item && ev.shiftKey ? "end" : item && ev.altKey ? "start" : "move", dir, st.snap);
    return item ? { start: RM.isoOf(next.start), end: RM.isoOf(next.end) } : { date: RM.isoOf(next.start) };
  }

  document.addEventListener("keydown", (ev) => {
    const el = ev.target.closest && ev.target.closest(".rm-item, .rm-mile");
    if ((ev.ctrlKey || ev.metaKey) && !ev.shiftKey && ev.key.toLowerCase() === "z") {
      if (!ev.target.closest("input, textarea, select") && RM.steps.count()) { ev.preventDefault(); undo(); }
    } else if (el && /^Arrow/.test(ev.key) && !ev.ctrlKey && !ev.metaKey && !A.board.locked()) {
      ev.preventDefault();
      const key = el.getAttribute("data-pick");
      follow = key;
      set(key, arrow(ev, key), true);
    } else if (!["Shift", "Alt", "Control", "Meta"].includes(ev.key)) RM.steps.endRun();
  }, true);
  document.addEventListener("pointerdown", () => RM.steps.endRun(), true);

  /* ---------- the card's fields ---------- */

  function commit(el) {
    if (!picked || (el.validity && el.validity.badInput)) return;
    const field = el.dataset.edit, item = picked.startsWith("item:");
    const x = (item ? now.item : now.milestone).get(picked.slice(picked.indexOf(":") + 1));
    if (!x) return;
    let v = el.value.trim() === "" ? null : el.value.trim();
    const was = x[field] === undefined ? null : x[field];
    if (field === "status" && v === "planned" && was === null) v = null;
    if (v === was) return;
    const box = document.getElementById("rm-error");
    const ok = A.edit.accepts(picked, field, v) && set(picked, { [field]: v });
    if (ok) return;
    el.value = was === null ? (field === "status" ? "planned" : "") : was;
    if (box) box.textContent = A.edit.refused() || t("badValue", { field: t(field) });
  }

  const field = (ev) => (ev.target.dataset && ev.target.dataset.edit ? ev.target : null);
  document.addEventListener("change", (ev) => {
    const el = ev.target;
    if (el.id === "rm-zoom") { st.zoom = el.value; st.opened = false; st.width = 0; A.redraw(); }
    else if (el.id === "rm-snap") st.snap = el.value;
    else if (field(ev) && el.type !== "date") commit(el);
  });
  /* a date typed by hand is valid at more than one keystroke: taken when the field is left, or on Enter */
  document.addEventListener("focusout", (ev) => { if (field(ev) && ev.target.type === "date") commit(ev.target); });
  document.addEventListener("keydown", (ev) => { if (ev.key === "Enter" && field(ev) && /^(date|text)$/.test(ev.target.type)) commit(ev.target); });
  document.addEventListener("click", (ev) => { if (ev.target.closest && ev.target.closest("#rm-undo")) undo(); });

  /* ---------- where the view stands ---------- */

  function place() {
    const frame = document.getElementById("frame"), chart = document.querySelector("#drawing .rm-chart"), l = st.layout;
    if (!chart || !l) { st.opened = false; st.first = null; return; }
    if (!st.opened) { /* opens on today when the period does not fit */
      st.opened = true;
      frame.scrollLeft = now.meta.today ? Math.max(0, l.x(RM.dayOf(now.meta.today)) - room() * 0.3) : 0;
    } else if (st.first !== null && st.first > l.first) frame.scrollLeft += (st.first - l.first) * l.ppd;
    st.first = l.first;
    const el = follow && chart.querySelector(`[data-pick="${window.CSS.escape(follow)}"]`);
    if (el) el.scrollIntoView({ block: "nearest", inline: "nearest" });
    follow = null;
  }

  /* The time is fitted to the width while the page settles (the side panel opens after the first drawing).
     Once the reader has touched it the scale stays: a panel opening must not move the bar just dropped.
     A new window size or zoom fits it again. */
  let watched = false, touched = false, locked = false;
  const refit = () => { if (st.layout && !document.querySelector(".rm-chart.is-dragging") && Math.abs(room() - st.width) > 2) { st.width = 0; A.redraw(); } };
  ["pointerdown", "keydown"].forEach((type) => document.addEventListener(type, () => { touched = true; }, true));
  window.addEventListener("resize", () => setTimeout(refit, 0));
  A.on("drawn", () => setTimeout(() => {
    place();
    stepsShown();
    if (watched) return;
    watched = true;
    if (window.ResizeObserver) new ResizeObserver(() => { if (!touched) refit(); }).observe(document.getElementById("frame"));
    /* the board shuts the page without drawing it again: its decision buttons say when */
    new MutationObserver(() => {
      if (A.board.locked() !== locked) { locked = A.board.locked(); A.redraw(); }
    }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ["disabled"] });
  }, 0));

  RM.drag({ layout: () => st.layout, snap: () => st.snap, picked: () => picked,
    drop: (key, patch) => { set(key, patch); A.hl.pick(key); } });

  const labels = RM.labels(() => now);
  A.edit.accepts = (key, f, v) => RM.accepts(A.base, key, f, v);
  A.edit.refusal = (next) => { const why = RM.refusal(next); return why ? t(why) : ""; };
  A.edit.labels = labels;

  const draw = (d) => { st.width = st.width || room(); return RM.chartView(d, st, st.width); };
  A.views.register("roadmap", {
    derive,
    views: [{ id: "roadmap", label: () => t("vRoadmap"), draw }, { id: "list", label: () => t("vList"), draw: (d) => RM.listView(d) }],
    panels: [{ id: "decide", order: 10, label: (d) => `${t("decide")} (${d.findings.length})`, draw: () => RM.findingsPanel(now) },
      { id: "info", order: 60, label: () => t("info"), draw: () => RM.info(now) }],
    open: (d) => (d.findings.length && window.innerWidth > 1100 ? "decide" : null),
    figures: (d) => RM.figures(d),
    filters: (d) => (A.view.view === "roadmap" ? RM.filters(d, st, RM.steps.count()) : ""),
    meta: (d) => d.meta.project || "",
    hint: () => t("how"),
    label: (key) => (labels.named(key) ? labels.named(key).name : null),
    pick: (key) => {
      picked = key;
      const card = RM.card(key, now);
      if (card) card.html += '<p class="rm-error" id="rm-error" role="alert"></p>';
      return card;
    }
  });
})();
