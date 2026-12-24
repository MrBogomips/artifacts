/* agile-board.js: the agile board's page. It describes the views, the strip (release verdicts, figures,
   filters), the panel and the edits to shared/page/views.js and edit.js: drag a card to another sprint,
   change a field in the picked element's card, move a slider, freeze an automatic plan. The views draw the
   effective model (estimates used and planned sprints, agile-board-plan.js); every edit is a patch by key
   that goes through A.edit.change. */
(function () {
  "use strict";
  const A = window.Artifact, AB = window.AB, V = window.ABV, P = window.ABP, esc = A.esc, t = A.t, num = AB.num;
  const isAuto = () => A.base.meta.planning === "auto";
  let st = null;
  /* the filters, made when the first view is drawn: every area shown, nothing else chosen */
  function state() {
    if (!st) {
      const areas = A.base.areas || [];
      st = { areas: areas.length ? new Set(areas.map((a) => a.id)) : null, release: "", person: "", q: "", edit: () => !A.board.locked() };
    }
    return st;
  }
  const view = (fn) => (m) => fn(m, AB.index(m), state());

  function figures(m) {
    const p = AB.progress(m.items), out = m.items.filter((it) => !it.sprint).length;
    return (m.releases || []).map((r) => { const f = AB.releaseFit(m, r);
      return `<button type="button" class="tool ab-verdict" data-pick="release:${esc(r.id)}"><b>${esc(r.name)}</b> ${AB.fmtDate(r.date)} <i>${esc(f.fits ? "\u2713 " + t("fits") : "\u2717 " + t("notFits"))}</i></button>`; }).join("") +
      `<span class="muted">${esc([t("whole", { n: m.items.length, est: num(p.est), u: V.unit(), pct: Math.round(p.pct * 100) }), p.risk && t("riskN", { n: p.risk }), out && t("outN", { n: out })].filter(Boolean).join(" \u00b7 "))}</span>`;
  }

  function filters() {
    const s = state(), areas = A.base.areas || [];
    const sel = (id, all, list, cur) => (list.length ? `<select class="field" id="${id}" aria-label="${esc(all)}"><option value="">${esc(all)}</option>${list.map((x) => `<option value="${esc(x.id)}"${cur === x.id ? " selected" : ""}>${esc(x.name)}</option>`).join("")}</select>` : "");
    return areas.map((a, i) => `<button type="button" id="ab-a-${esc(a.id)}" class="tool" data-area="${esc(a.id)}" aria-pressed="${s.areas.has(a.id)}"><span class="swatch" style="--c:var(--group-${(i % 5) + 1})"></span>${esc(a.name)}</button>`).join("") +
      sel("ab-rel", t("allReleases"), A.base.releases || [], s.release) + sel("ab-person", t("allPeople"), (A.base.people || []).concat({ id: "_none", name: t("unassigned") }), s.person) +
      `<input type="search" class="field" id="ab-q" placeholder="${esc(t("search"))}" value="${esc(s.q)}" aria-label="${esc(t("search"))}">`;
  }

  /* Placing an item by hand pins it when planning is automatic; pinning keeps the sprint the plan gives. */
  const planned = (id) => (AB.effective(A.model).items.find((x) => x.id === id) || {}).sprint || null;
  const place = (id, sprint) => A.edit.change({ ["item:" + id]: isAuto() ? { sprint, pinned: sprint ? true : null } : { sprint } });
  function freeze() {
    const patches = {};
    AB.effective(A.model).items.forEach((it) => { if (it.status !== "done" && it.sprint) patches["item:" + it.id] = { sprint: it.sprint, pinned: true }; });
    A.edit.change(patches);
  }
  let current = null; /* the item whose card is open */
  function editField(id, f, el) {
    let v = el.value === "" ? null : el.value;
    if (el.validity.badInput) return;
    if (f === "estimate" || f === "size") { if (v != null) { v = Number(v); if (!(v >= 0)) return; } }
    if (f === "sprint") place(id, v);
    else A.edit.change({ ["item:" + id]: { [f]: f === "status" && v === "todo" && !A.base.items.find((x) => x.id === id).status ? null : v } });
  }

  document.addEventListener("change", (ev) => {
    const el = ev.target;
    if (el.id === "ab-rel") { state().release = el.value; A.redraw(); }
    else if (el.id === "ab-person") { state().person = el.value; A.redraw(); }
    else if (el.dataset && el.dataset.edit) editField(current, el.dataset.edit, el);
  });
  document.addEventListener("input", (ev) => {
    const el = ev.target;
    if (el.id === "ab-q") { state().q = el.value.trim().toLowerCase(); A.redraw(); }
    else if (el.dataset && el.dataset.rule) { A.edit.change({ ["rule:" + el.dataset.rule]: { value: Number(el.value) } }); document.getElementById("ab-rv-" + el.dataset.rule).textContent = `${num(Number(el.value))} ${V.unit()}`; }
  });
  document.addEventListener("click", (ev) => {
    const a = ev.target.closest("[data-area]");
    if (a) { const k = a.dataset.area, s = state(); if (!s.areas.delete(k)) s.areas.add(k); A.redraw(); }
    else if (ev.target.closest("#ab-freeze")) freeze();
  });
  const column = (ev) => ev.target.closest && A.edit && !A.board.locked() && ev.target.closest("[data-drop]");
  document.addEventListener("dragstart", (ev) => { const c = ev.target.closest && ev.target.closest(".ab-card"); if (c) ev.dataTransfer.setData("text/plain", c.dataset.pick.slice(5)); });
  document.addEventListener("dragover", (ev) => { const c = column(ev); if (c) { ev.preventDefault(); c.classList.add("over"); } });
  document.addEventListener("dragleave", (ev) => { const c = column(ev); if (c) c.classList.remove("over"); });
  document.addEventListener("drop", (ev) => {
    const c = column(ev);
    if (!c) return;
    ev.preventDefault(); c.classList.remove("over");
    const id = ev.dataTransfer.getData("text/plain"), to = c.dataset.drop || null;
    if (A.model.items.some((x) => x.id === id) && planned(id) !== to) place(id, to);
  });

  /* What a held answer may say of this board: references that exist, a status of the list, numbers that make
     sense. Anything else in an answer is dropped (the page draws nothing it did not check). */
  const STATUSES = ["todo", "active", "done", "risk", "blocked"];
  A.edit.accepts = (key, field, v) => {
    const m = A.base, ref = (list) => v === null || (typeof v === "string" && (list || []).some((x) => x.id === v));
    const number = v === null || (typeof v === "number" && v >= 0);
    if (key.startsWith("rule:")) return field === "value" && typeof v === "number" && v >= 0;
    if (field === "sprint") return ref(m.sprints);
    if (field === "assignee") return ref(m.people);
    if (field === "release") return ref(m.releases);
    if (field === "kind") return ref(P.rulesOf(m));
    if (field === "status") return typeof v === "string" && STATUSES.includes(v);
    if (field === "estimate" || field === "size") return number;
    if (field === "pinned") return v === null || typeof v === "boolean";
    return false;
  };

  /* the words of the list of changes */
  A.edit.labels = {
    element: (key) => P.label(key, A.views.current()) || key,
    field: (f) => P.fieldLabel(f),
    value: (f, v) => P.valueLabel(f, v)
  };

  A.views.register("agile-board", {
    derive: (m) => AB.effective(m),
    views: [{ id: "sprint", label: () => t("vSprint"), draw: view(V.sprintView) }, { id: "roadmap", label: () => t("vRoadmap"), draw: view(V.roadmapView) },
      { id: "progress", label: () => t("vProgress"), draw: view(V.progressView) }, { id: "people", label: () => t("vPeople"), draw: view(V.peopleView) }],
    panels: [{ id: "decide", order: 10, label: (m) => `${t("decide")} (${AB.findings(m).length})`, draw: P.findings },
      { id: "assume", order: 20, when: () => isAuto() || P.rulesOf(A.base).length, label: () => t("assume"), draw: () => P.assumptions(A.model) },
      { id: "info", order: 60, label: () => t("info"), draw: P.infoPanel }],
    open: (m) => (AB.findings(m).length ? "decide" : null),
    figures, filters,
    meta: (m) => m.meta.project || "",
    hint: () => t("hint"),
    label: P.label,
    pick: (key, m) => { current = key.startsWith("item:") ? key.slice(5) : null; return P.pick(key, m); }
  });
})();
