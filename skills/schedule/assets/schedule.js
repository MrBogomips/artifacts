/* schedule.js: the schedule's page. It describes the views, the strip, the panel and the edits to
   shared/page/views.js and edit.js. The dates are computed once per change (derive) by schedule-cpm.js; every
   edit is a patch by key that goes through A.edit.change. */
(function () {
  "use strict";
  const A = window.Artifact, SCH = window.SCH, t = (k, v) => A.t(k, v);
  const st = { deps: true, baseline: true, critical: false, scale: "", shown: "", drawn: null };
  const ACT = "activity:";
  let now = null, picked = null, scrolled = "";

  const derive = (m) => (now = SCH.derive(m, st.shown));

  /* the picked activity, what it follows and what follows it; the rest of the Gantt dims */
  function highlight() {
    const chart = document.querySelector("#drawing .sch-gantt");
    if (!chart) return;
    const on = chart.querySelector(".sch-name.is-picked");
    const id = on ? on.getAttribute("data-pick").slice(ACT.length) : null;
    const near = new Set(id === null ? [] : [id]);
    chart.querySelectorAll(".edge-group").forEach((g) => {
      const from = g.getAttribute("data-from"), to = g.getAttribute("data-to"), hit = from === id || to === id;
      g.classList.toggle("hl", hit);
      if (hit) { near.add(from); near.add(to); }
    });
    chart.classList.toggle("hovering", id !== null);
    chart.querySelectorAll("[data-pick]").forEach((e) => e.classList.toggle("near", near.has(e.getAttribute("data-pick").slice(ACT.length))));
  }
  const later = () => setTimeout(highlight, 0);

  /* a Gantt opens on the work ahead, once per scale: the status date in sight and the first activity not
     finished near the top, under the header */
  let at = null, watched = false; /* where this page scrolled to: a frame resized before the reader scrolls is placed again */
  function scrollToToday() {
    const frame = document.getElementById("frame"), chart = document.querySelector("#drawing .sch-chart");
    if (!watched && window.ResizeObserver) {
      watched = true; /* a board's decision bar shortens the frame after the first drawing */
      new ResizeObserver(() => { if (at !== null && Math.abs(frame.scrollTop - at) < 1) { scrolled = ""; scrollToToday(); } }).observe(frame);
    }
    if (!chart) { scrolled = ""; at = null; return; }
    if (!st.drawn || scrolled === st.drawn.scale) return;
    scrolled = st.drawn.scale;
    frame.scrollLeft = Math.max(0, st.drawn.today - (frame.clientWidth - chart.previousElementSibling.offsetWidth) * 0.3);
    const open = [...document.querySelectorAll("#drawing .sch-name[data-pick]")]
      .find((e) => (now.byId.get(e.dataset.pick.slice(ACT.length)) || {}).progress !== 100);
    if (!open) { at = null; return; }
    const head = document.querySelector("#drawing .sch-head");
    frame.scrollTop += open.getBoundingClientRect().top - frame.getBoundingClientRect().top - head.offsetHeight - open.offsetHeight;
    at = frame.scrollTop;
  }

  A.on("drawn", () => { later(); setTimeout(scrollToToday, 0); });
  document.addEventListener("keydown", later);
  document.addEventListener("click", (ev) => {
    const sw = ev.target.closest && ev.target.closest("[data-switch]");
    if (sw) { st[sw.dataset.switch] = !st[sw.dataset.switch]; A.redraw(); }
    later();
  });

  function edit(el) {
    const field = el.dataset.edit;
    let value = el.value.trim() === "" ? null : el.value.trim();
    if (el.validity.badInput || picked === null) return;
    if (field === "duration" || field === "progress") {
      if (value !== null) value = /^\d+$/.test(value) ? Number(value) : NaN;
    } else if (value !== null && !(value >= "1990-01-01" && value <= "2199-12-31")) return; /* a year still being typed */
    const patch = SCH.patch(now, A.base, picked, field, value);
    /* a change that makes no sense, or that the page refuses, leaves the field as the model has it */
    if (!patch || !A.edit.change({ [ACT + picked]: patch })) el.value = String((now.byId.get(picked) || {})[field] ?? "");
  }

  /* A date typed by hand is a valid date at more than one keystroke: it is taken when the field is left,
     however it is left, or on Enter; never while it is typed. */
  const isDate = (el) => !!el && el.type === "date" && !!el.dataset && !!el.dataset.edit;
  const take = (el) => { if (now && picked !== null && el.value !== ((now.byId.get(picked) || {})[el.dataset.edit] || "")) edit(el); };
  document.addEventListener("focusout", (ev) => { if (isDate(ev.target)) take(ev.target); });
  document.addEventListener("keydown", (ev) => { if (ev.key === "Enter" && isDate(ev.target)) take(ev.target); });

  document.addEventListener("change", (ev) => {
    const el = ev.target;
    if (el.id === "sch-scale") { st.scale = el.value; scrolled = ""; A.redraw(); }
    else if (el.id === "sch-base-pick") { st.shown = el.value; A.redraw(); }
    else if (el.dataset && el.dataset.edit && !isDate(el)) edit(el);
  });

  /* What a held answer may say of this plan: an activity of the model, whole numbers in range, real dates. */
  const DATE = /^(19[9]\d|2[01]\d\d)-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
  A.edit.accepts = (key, field, v) => {
    if (!key.startsWith(ACT) || !A.base.activities.some((a) => a.id === key.slice(ACT.length))) return false;
    if (field === "duration") return Number.isInteger(v) && v >= 0 && v <= 10000;
    if (field === "progress") return v === null || (Number.isInteger(v) && v >= 0 && v <= 100);
    if (["start", "finish", "deadline"].includes(field)) return v === null || (typeof v === "string" && DATE.test(v) && SCH.isoOf(SCH.dayOf(v)) === v);
    return false;
  };

  A.edit.refusal = (next) => SCH.refusal(next) && t(SCH.refusal(next));

  const named = (key) => (key.startsWith(ACT) && now && now.byId.get(key.slice(ACT.length))) || null;
  A.edit.labels = {
    element: (key) => (named(key) ? named(key).name : key),
    field: (f) => SCH.fieldLabel(f),
    value: (f, v) => SCH.valueLabel(f, v)
  };

  A.views.register("schedule", {
    derive,
    views: [{ id: "gantt", label: () => t("vGantt"), draw: (d) => SCH.ganttView(d, st) },
      { id: "milestones", label: () => t("vMilestones"), draw: (d) => SCH.milestonesView(d) },
      { id: "path", label: () => t("criticalPath"), draw: (d) => SCH.pathView(d) }],
    panels: [{ id: "decide", order: 10, label: (d) => `${t("decide")} (${d.findings.length})`, draw: () => SCH.findingsPanel(now) },
      { id: "info", order: 60, label: () => t("info"), draw: () => SCH.info(now) }],
    open: (d) => (d.findings.length ? "decide" : null),
    figures: (d) => SCH.figures(d),
    filters: (d) => (A.view.view === "gantt" ? SCH.filters(d, st) : ""),
    meta: (d) => d.meta.project || "",
    hint: () => t("hint"),
    label: (key) => (named(key) ? named(key).name : null),
    pick: (key, d) => { picked = key.startsWith(ACT) ? key.slice(ACT.length) : null; return SCH.card(picked, d); }
  });
})();
