/* risk-board.js: the risk board's page. It describes the views, the strip (figures and filters), the panel
   and the edits to shared/page/views.js and edit.js. A change of the picked risk's card is a patch by key
   that goes through A.edit.change; a select commits on change, a text on leaving the field, a date on
   leaving the field or Enter, so that nothing is redrawn under a value being typed. Adding and removing
   risks is risk-board-add.js, moving them on the matrix risk-board-drag.js. */
(function () {
  "use strict";
  const A = window.Artifact, RB = window.RB, V = window.RBV, P = window.RBP, esc = A.esc, t = A.t;
  const st = { category: "", owner: "", status: "", q: "", targets: false };
  const NUMBERS = ["probability", "impact", "targetProbability", "targetImpact"];
  const ONE_LINE = ["title", "owner", "category"];
  const risk = (m, id) => m.risks.find((r) => r.id === id);

  const adding = window.RBA(st);
  window.RBD(adding.set);
  const narrow = window.matchMedia("(max-width: 620px)");
  narrow.addEventListener("change", () => A.redraw());

  function figures(m) {
    const count = (fn) => m.risks.filter(fn).length;
    const open = count((r) => r.status === "open"), high = count((r) => r.status !== "closed" && r.type === "threat" && RB.level(m, RB.score(r)) === "high");
    const parts = [["nOpen", open], ["nHigh", high], ["nOccurred", count((r) => r.status === "occurred")],
      ["nOverdue", count((r) => RB.overdue(m, r))], ["nClosed", count((r) => r.status === "closed")]];
    return `<span class="muted">${esc(parts.filter(([, n], i) => n || i < 2).map(([k, n]) => t(k, { n })).join(" \u00b7 "))}</span>${adding.line()}`;
  }

  function filter(id, key, all, values) {
    if (st[key] && !values.some((v) => v[0] === st[key])) values = values.concat([[st[key], st[key].slice(2) || "\u2014"]]);
    return `<select class="field" id="${id}" data-filter="${key}" aria-label="${esc(all)}"><option value="">${esc(all)}</option>` +
      values.map(([v, label]) => `<option value="${esc(v)}"${st[key] === v ? " selected" : ""}>${esc(label)}</option>`).join("") + "</select>";
  }
  function filters(m) {
    const unique = (list) => Array.from(new Set(list));
    const cats = unique(m.risks.map((r) => r.category || "").filter(Boolean)).map((c) => ["c:" + c, V.category(m, { category: c })]);
    const owners = unique(m.risks.map((r) => (r.owner || "").trim())).sort().map((o) => ["o:" + o, o || t("noOwner")]);
    const aimed = m.risks.some((r) => r.status !== "closed" && RB.targetScore(r) !== null);
    /* a narrow strip has narrow controls: a short word says which is which */
    const word = (long, short) => t(narrow.matches ? short : long);
    const targets = aimed ? `<button type="button" class="tool" id="rk-targets" aria-pressed="${st.targets}">${esc(t("targets"))}</button>` : "";
    return adding.buttons() + targets + (cats.length ? filter("rk-cat", "category", word("allCats", "category"), cats) : "") + filter("rk-owner", "owner", word("allOwners", "ownerShort"), owners) +
      filter("rk-status", "status", word("allStatus", "status"), RB.STATUSES.map((s) => [s, t("st_" + s)])) +
      `<input type="search" class="field" id="rk-q" placeholder="${esc(t("search"))}" aria-label="${esc(t("search"))}" value="${esc(st.q)}">`;
  }

  /* what the control holds, as the model writes it: null when empty */
  function read(el, field) {
    const v = ONE_LINE.includes(field) ? el.value.replace(/\s*[\r\n]+\s*/g, " ") : el.value;
    if (v.trim() === "") return null;
    return NUMBERS.includes(field) ? Number(v) : v;
  }

  function commit(el) {
    const id = el.dataset.risk, field = el.dataset.field, r = risk(A.model, id);
    if (!r || A.board.locked() || (el.validity && el.validity.badInput)) return;
    const v = read(el, field), was = r[field] ?? null, box = document.getElementById("rk-error-" + field);
    if (box) box.textContent = "";
    if (v === was || (v === null && RB.blank(was))) return;
    let why = "";
    if (field === "risk" && v === null) { el.value = was; why = t("required"); }
    else if (!RB.accepts(A.model, r, field, v)) why = t("badText", { n: RB.MAX_TEXT }); /* the risk may be one just added */
    else if (!adding.set("risk:" + id, { [field]: v })) why = A.edit.refused();
    const said = why && document.getElementById("rk-error-" + field);
    if (said) said.textContent = `${t(field)}: ${why}`;
  }

  const field = (ev) => (ev.target.dataset && ev.target.dataset.field ? ev.target : null);
  document.addEventListener("change", (ev) => {
    const el = ev.target;
    if (el.dataset && el.dataset.filter) { st[el.dataset.filter] = el.value; A.redraw(); }
    else if (field(ev) && el.type !== "date") commit(el);
  });
  document.addEventListener("click", (ev) => {
    if (ev.target.closest && ev.target.closest("#rk-targets")) { st.targets = !st.targets; A.redraw(); }
  });
  window.RBT.watch(() => st.targets);
  document.addEventListener("focusout", (ev) => { if (field(ev) && ev.target.type === "date") commit(ev.target); });
  document.addEventListener("keydown", (ev) => { if (ev.key === "Enter" && !ev.shiftKey && field(ev) && ev.target.type === "date") commit(ev.target); });
  /* a title, an owner or a category is one line: Enter takes it instead of breaking it */
  document.addEventListener("keydown", (ev) => {
    if (ev.key === "Enter" && !ev.shiftKey && field(ev) && ONE_LINE.includes(ev.target.dataset.field)) { ev.preventDefault(); ev.target.blur(); }
  });
  document.addEventListener("input", (ev) => {
    if (ev.target.id === "rk-q") { st.q = ev.target.value.trim().toLowerCase(); A.redraw(); }
  });

  /* what a held answer may say of this register: a risk it holds or adds, a value the validator would take */
  A.edit.accepts = (key, name, v, added) => {
    if (!key.startsWith("risk:")) return false;
    const r = added ? undefined : risk(A.base, key.slice(5));
    return (added || !!r) && RB.accepts(A.base, r, name, v, added);
  };
  A.edit.refusal = (next) => { const id = RB.misfit(next); return id ? t("badStrategy", { id }) : ""; };

  const label = (key, m) => {
    const r = key.startsWith("risk:") ? risk(m, key.slice(5)) || risk(A.base, key.slice(5)) : null;
    return r ? `${r.id} ${V.name(r)}` : null;
  };
  A.edit.labels = {
    element: (key, x) => (x ? `${x.id} ${V.name(x)}` : label(key, A.views.current()) || key),
    field: (f) => t(f),
    value: (f, v) => P.valueLabel(f, v)
  };

  const view = (draw) => (m) => draw(m, st);
  A.views.register("risk-board", {
    views: [{ id: "matrix", label: () => t("vMatrix"), draw: view(V.matrixView) }, { id: "register", label: () => t("vRegister"), draw: view(V.registerView) },
      { id: "reviews", label: () => t("vReviews"), draw: view(V.reviewsView) }],
    panels: [{ id: "decide", order: 10, label: (m) => `${t("decide")} (${RB.findings(m).length})`, draw: () => P.findings(A.views.current()) },
      { id: "info", order: 60, label: () => t("info"), draw: () => P.info(A.views.current()) }],
    open: (m) => (window.innerWidth > 1100 && RB.findings(m).length ? "decide" : null),
    figures, filters,
    meta: (m) => [m.meta.project, m.meta.date && t("today", { d: A.date(m.meta.date) })].filter(Boolean).join(" \u00b7 "),
    hint: () => t("hint"),
    label,
    pick: P.card
  });

  /* the board shuts the page without drawing it again: its decision buttons say when */
  let watched = false, locked = false;
  A.on("drawn", () => setTimeout(() => {
    adding.settle();
    if (watched) return;
    watched = true;
    new MutationObserver(() => {
      if (A.board.locked() !== locked) { locked = A.board.locked(); A.redraw(); }
    }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ["disabled"] });
  }, 0));
})();
