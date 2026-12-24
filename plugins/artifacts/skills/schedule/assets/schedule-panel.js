/* schedule-panel.js: what the side panel shows: the findings to decide on, the card of an activity with its
   editable fields, the notes of the plan, and the words of the list of changes. */
(function () {
  "use strict";
  const A = window.Artifact, SCH = window.SCH, esc = (s) => A.esc(s), t = (k, v) => A.t(k, v);
  const KINDS = ["deadline", "float", "baseline", "open-start", "open-end", "overdue"];

  function findings(d) {
    return KINDS.map((k) => [k, d.findings.filter((f) => f.kind === k)]).filter((g) => g[1].length).map(([k, list]) =>
      `<h3>${esc(t("k_" + k))} (${list.length})</h3><ul class="link-list">${list.map((f) =>
        `<li data-pick="activity:${esc(f.id)}" tabindex="0">${esc(t("f_" + k, { name: d.byId.get(f.id).name, n: f.days }))}</li>`).join("")}</ul>`).join("") ||
      `<p>${esc(t("nothing"))}</p>`;
  }

  const dl = (rows) => `<dl>${rows.filter(Boolean).map(([k, v]) => `<dt>${esc(k)}</dt><dd>${v}</dd>`).join("")}</dl>`;
  const link = (d, id, extra) => `<button type="button" class="link" data-pick="activity:${esc(id)}">${esc(d.byId.get(id).name)}</button>${extra || ""}`;

  function card(id, d) {
    const a = d.byId.get(id);
    if (!a) return null;
    const r = d.rows.get(id), off = A.board.locked() ? " disabled" : "", fmt = SCH.fmt;
    const num = (f, v) => `<input class="field" type="text" inputmode="numeric" id="sch-f-${f}" data-edit="${f}" aria-label="${esc(t(f))}" value="${esc(v)}"${off}>`;
    const date = (f) => `<input class="field" type="date" id="sch-f-${f}" data-edit="${f}" aria-label="${esc(t(f))}" min="1990-01-01" max="2199-12-31" value="${esc(a[f] || "")}"${off}>`;
    const tie = (p) => ` <span class="muted data">${esc(p.type || "FS")}${p.lag ? esc(SCH.signed(p.lag)) : ""}</span>`;
    const preds = (a.predecessors || []).filter((p) => d.byId.has(p.id)).map((p) => link(d, p.id, tie(p))).join("<br>");
    const succ = d.acts.flatMap((x) => (x.predecessors || []).filter((p) => p.id === id).map((p) => link(d, x.id, tie(p)))).join("<br>");
    const phase = d.phases.find((p) => p.id === a.phase);
    return { kind: `${t(a.duration ? "activity" : "milestone")} · ${id}`, title: a.name, html: dl([
      phase && [t("phase"), esc(phase.name)],
      [t("status"), `<span class="status-line">${SCH.mark(SCH.stateOf(d, a))}${esc(t("st_" + SCH.stateOf(d, a)))}</span>${r.critical ? " " + SCH.critTag() : ""}`],
      [t("duration"), num("duration", a.duration)], [t("progress"), num("progress", a.progress || 0)],
      [t(a.progress ? "start" : "notBefore"), date("start")], [t("deadline"), date("deadline")],
      [t(a.progress ? "startIs" : "earlyStart"), fmt(r.es)], [t(a.progress === 100 ? "finishIs" : "earlyFinish"), fmt(r.ef)],
      r.ls && [t("lateStart"), fmt(r.ls)], r.lf && [t("lateFinish"), fmt(r.lf)],
      r.float !== null && [t("float"), esc(t("wd", { n: SCH.signed(r.float) }))],
      d.variance.has(id) && [t("variance"), esc(t("wd", { n: SCH.signed(d.variance.get(id)) }))],
      [t("after"), preds || esc(t("none"))], [t("before"), succ || esc(t("none"))]]) + (a.desc ? `<div class="sch-desc">${esc(a.desc)}</div>` : "") };
  }

  const info = (d) => [d.meta.project && `<p>${esc(d.meta.project)}</p>`, ...(d.meta.notes || []).map((n) => `<p>${esc(n)}</p>`),
    `<p class="muted">${esc(t("calendarNote"))}</p>`].filter(Boolean).join("");

  const fieldLabel = (f) => t(f === "finish" ? "finishIs" : f === "start" ? "start" : f);
  const valueLabel = (f, v) => (v === null ? "—" : f === "duration" || f === "progress" ? String(v) : SCH.fmt(v));

  Object.assign(SCH, { findingsPanel: findings, card, info, fieldLabel, valueLabel });
})();
