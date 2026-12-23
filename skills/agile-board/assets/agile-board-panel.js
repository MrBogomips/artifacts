/* agile-board-panel.js: what the side panel shows: the findings to decide on, the estimation
   assumptions (one slider per rule), the picked item, epic, sprint, person or release, and the
   words of the list of changes. */
(function () {
  "use strict";
  const A = window.Artifact, AB = window.AB, esc = A.esc, t = A.t, num = AB.num;
  const rulesOf = (m) => (m.estimation && m.estimation.rules) || [];
  const locked = () => (A.board.locked() ? " disabled" : "");

  function findings(m) {
    const f = AB.findings(m);
    return ["over", "dep", "slip", "est"].map((k) => [k, f.filter((x) => x.kind === k)]).filter(([, xs]) => xs.length).map(([k, xs]) =>
      `<h3>${esc(t("k_" + k))} (${xs.length})</h3><ul class="link-list">${xs.map((x) => `<li${x.pick ? ` data-pick="${esc(x.pick)}" tabindex="0"` : ""}>${esc(x.text)}</li>`).join("")}</ul>`).join("") || `<p>${esc(t("nothing"))}</p>`;
  }

  /* The slider's range; read from the plan's own value, so it does not move under the pointer. */
  function bounds(r) {
    const v = r.value || 1, step = r.step != null ? r.step : (v >= 2 ? 0.5 : 0.05);
    return { min: r.min != null ? r.min : Math.max(step, Math.round(v / 3 / step) * step), max: r.max != null ? r.max : v * 3, step };
  }
  function assumptions(m) {
    const auto = m.meta.planning === "auto", off = locked();
    return rulesOf(A.base).map((r) => {
      const b = bounds(r), v = rulesOf(m).find((x) => x.id === r.id).value;
      return `<div class="ab-rule"><label for="ab-r-${esc(r.id)}">${esc(r.label)}</label><output id="ab-rv-${esc(r.id)}">${num(v)} ${window.ABV.unit()}</output>` +
        `<input type="range" id="ab-r-${esc(r.id)}" data-rule="${esc(r.id)}" min="${esc(b.min)}" max="${esc(b.max)}" step="${esc(b.step)}" value="${esc(v)}"${off}>` +
        `<span class="muted">${esc(r.per === "size" ? t("perSize", { what: r.sizeLabel || t("sizeDefault") }) : t("perItem"))} · ${esc(t("modelValue", { v: num(r.value) }))}</span></div>`;
    }).join("") + (auto ? `<p><button type="button" class="tool" id="ab-freeze" title="${esc(t("freezeHint"))}"${off}>${esc(t("freeze"))}</button></p>` : "") +
      `<p class="muted">${esc(t(auto ? "autoNote" : "manualNote"))}</p>`;
  }

  const FIELDS = { sprint: "sprint", assignee: "assignee", status: "status", release: "release", estimate: "estimate", size: "size", kind: "kind", pinned: "planning", value: "estTitle" };
  /* the words of a field's value, for the panel and the list of changes */
  function valueLabel(f, v) {
    if (f === "status") return t("st_" + (v || "todo"));
    if (f === "pinned") return t(v ? "plPinned" : "plAuto");
    if (v == null) return "\u2014";
    const list = { sprint: A.base.sprints, assignee: A.base.people, release: A.base.releases }[f];
    const x = list && list.find((y) => y.id === v);
    if (f === "kind") return (rulesOf(A.base).find((r) => r.id === v) || {}).label || v;
    return x ? x.name : typeof v === "number" ? num(v) : v;
  }
  const dl = (rows) => `<dl>${rows.filter(Boolean).map(([k, v]) => `<dt>${esc(k)}</dt><dd>${v}</dd>`).join("")}</dl>`;
  const link = (key, text) => `<button type="button" class="link" data-pick="${esc(key)}">${esc(text)}</button>`;

  function item(id, m, ix) {
    const it = ix.items[id], src = A.model.items.find((x) => x.id === id);
    if (!it) return null;
    const off = locked(), rules = rulesOf(A.model), e = it._est || {};
    const sel = (f, ids, cur = src[f] ?? null, none) => `<select class="field" id="ab-f-${f}" data-edit="${f}" aria-label="${esc(t(FIELDS[f]))}"${off}>${ids.map((v) => `<option value="${esc(v ?? "")}"${cur === v ? " selected" : ""}>${esc(v == null && none ? none : valueLabel(f, v))}</option>`).join("")}</select>`;
    const inp = (f) => `<input class="field" type="number" id="ab-f-${f}" min="0" step="0.5" data-edit="${f}" aria-label="${esc(t(FIELDS[f]))}" value="${esc(src[f] ?? "")}"${off}>`;
    const ids = (list) => [null].concat((list || []).map((x) => x.id));
    const used = it.estimate == null ? esc(t("estNone")) : `${num(it.estimate)} ${window.ABV.unit()} · ` + esc(e.source === "explicit" ? t("estExplicit") : e.size != null ? t("estRuleSize", { rule: e.rule.label, size: num(e.size), v: num(e.rule.value) }) : t("estRule", { rule: e.rule.label }));
    const where = it.sprint ? ix.sprints[it.sprint].name : t(it._beyond ? "beyond" : "backlog");
    const links = (list) => list.map((d) => link("item:" + d, d)).join(" ") || esc(t("none"));
    const auto = m.meta.planning === "auto";
    return { kind: `${t("ty_" + (it.type || "story"))} \u00b7 ${it.id}`, title: it.title, html: dl([
      [t("status"), sel("status", ["todo", "active", "done", "risk", "blocked"])],
      [t("sprint"), auto && !src.pinned && it.status !== "done" && it.status !== "active" ? sel("sprint", ids(A.model.sprints), null, `${t("plAuto")} (${where})`) : sel("sprint", ids(A.model.sprints), src.sprint ?? null, auto ? t("plAuto") : null)],
      [t("assignee"), sel("assignee", ids(A.model.people))], [t("release"), sel("release", ids(A.model.releases))],
      [t("estUsed"), used], [t("estimate"), inp("estimate")], rules.length && [t("size"), inp("size")],
      rules.length && [t("kind"), sel("kind", ids(rules))],
      [t("epic"), link("epic:" + it.epic, (ix.epics[it.epic] || {}).title || it.epic)], it.reqs && [t("reqs"), esc(it.reqs)],
      [t("deps"), links(it.deps || [])], [t("dependents"), links(m.items.filter((x) => (x.deps || []).includes(id)).map((x) => x.id))]]) +
      (it.desc ? `<div class="ab-desc">${esc(it.desc)}</div>` : "") };
  }
  const table = (its, ix) => `<div class="scroll"><table class="details wrap">${window.ABV.itemHead()}${window.ABV.itemRows(its, ix)}</table></div>`;
  function pick(key, m) {
    const ix = AB.index(m), kind = key.slice(0, key.indexOf(":")), id = key.slice(kind.length + 1);
    if (kind === "item") return item(id, m, ix);
    const of = (f) => m.items.filter(f);
    if (kind === "epic") { const e = ix.epics[id], its = of((it) => it.epic === id), p = AB.progress(its);
      return e && { kind: t("epic"), title: e.title, html: (e.goal ? `<p>${esc(e.goal)}</p>` : "") + dl([e.area && [t("area"), esc((ix.areas[e.area] || {}).name)], [t("progress"), `${p.done}/${p.count} \u00b7 ${num(p.estDone)}/${num(p.est)} ${window.ABV.unit()}`], e.reqs && [t("reqs"), esc(e.reqs)]]) + table(its, ix) }; }
    if (kind === "sprint") { const s = ix.sprints[id]; return s && { kind: `${AB.fmtDate(s.start)} \u2013 ${AB.fmtDate(s.end)}`, title: s.name, html: `<h3>${esc(t("teamLoad"))}</h3>${window.ABV.teamRows(m, s)}` }; }
    if (kind === "person") { const p = ix.people[id]; return p && { kind: p.role || t("person"), title: p.name, html: table(of((it) => it.assignee === id), ix) }; }
    if (kind === "release") { const r = ix.releases[id]; if (!r) return null; const f = AB.releaseFit(m, r);
      return { kind: t("release"), title: r.name, html: window.ABV.releaseCard(m, f, true) + table(f.late.concat(f.unplanned), ix) }; }
    return null;
  }
  /* the name of an element, for a comment and for the list of changes; null when the model has none such */
  function label(key, m) {
    const ix = AB.index(m), kind = key.slice(0, key.indexOf(":")), id = key.slice(kind.length + 1);
    if (kind === "item") return ix.items[id] ? `${id} ${ix.items[id].title || ""}` : null;
    if (kind === "rule") { const r = rulesOf(m).find((x) => x.id === id); return r ? `${t("estTitle")}: ${r.label}` : null; }
    const lists = { epic: ix.epics, sprint: ix.sprints, person: ix.people, release: ix.releases };
    const x = AB.own(lists, kind) ? lists[kind][id] : null;
    return x ? x.title || x.name || id : null;
  }
  function infoPanel(m) {
    const meta = m.meta, link = /^https?:\/\//i.test(meta.sourceLink || "");
    return [meta.project && `<p>${esc(meta.project)}</p>`, ...(meta.notes || []).map((n) => `<p>${esc(n)}</p>`),
      link && `<p>${esc(t("source"))}: <a class="own" href="${esc(meta.sourceLink)}" target="_blank" rel="noopener">${esc(meta.sourceLink)}</a><span class="board">${esc(meta.sourceLink)}</span></p>`].filter(Boolean).join("");
  }
  window.ABP = { findings, assumptions, infoPanel, bounds, pick, label, valueLabel, rulesOf, fieldLabel: (f) => t(FIELDS[f]) };
})();
