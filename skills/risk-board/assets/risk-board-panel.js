/* risk-board-panel.js: what the side panel shows: the findings to decide on, the notes of the register and
   the card of the picked risk with its editable fields. */
(function () {
  "use strict";
  const A = window.Artifact, RB = window.RB, V = window.RBV, esc = A.esc, t = A.t;
  const locked = () => (A.board.locked() ? " disabled" : "");
  const byId = (m, id) => m.risks.find((r) => r.id === id);

  function findings(m) {
    const found = RB.findings(m);
    return RB.KINDS.map((k) => [k, found.filter((f) => f.kind === k)]).filter(([, list]) => list.length).map(([k, list]) =>
      `<h3>${esc(t("f_" + k))} (${list.length})</h3><ul class="link-list">` + list.map((f) =>
        `<li data-pick="risk:${esc(f.id)}" tabindex="0"><span class="data">${esc(f.id)}</span> ${esc(V.name(byId(m, f.id)))}</li>`).join("") + "</ul>").join("") ||
      `<p>${esc(t("nothing"))}</p>`;
  }

  function info(m) {
    return [m.meta.project && `<p>${esc(m.meta.project)}</p>`, ...(m.meta.notes || []).map((n) => `<p>${esc(n)}</p>`)].filter(Boolean).join("") ||
      `<p class="muted">\u2014</p>`;
  }

  /* the words of a field's value, for the card and the list of changes */
  function valueLabel(f, v) {
    if (v === null || v === undefined || v === "") return "\u2014";
    if (f === "status") return t("st_" + v);
    if (f === "strategy") return t("sg_" + v);
    if (f === "review") return A.date(v);
    return String(v);
  }

  const attrs = (r, f) => ` class="field" id="rk-f-${f}" data-risk="${esc(r.id)}" data-field="${f}" aria-label="${esc(t(f))}"`;
  function select(r, f, values) {
    const cur = r[f] ?? "";
    return `<select${attrs(r, f)}${locked()}>${values.map((v) => `<option value="${esc(v ?? "")}"${String(cur) === String(v ?? "") ? " selected" : ""}>${esc(valueLabel(f, v))}</option>`).join("")}</select>`;
  }
  const area = (r, f, rows) => `<textarea${attrs(r, f)} rows="${rows}" maxlength="${RB.MAX_TEXT}"${locked()}>${esc(r[f] || "")}</textarea>`;

  function card(key, m) {
    const r = key.startsWith("risk:") ? byId(m, key.slice(5)) : null;
    if (!r) return null;
    const steps = Array.from({ length: RB.scale(m) }, (_, k) => k + 1), target = RB.targetScore(r);
    const rows = [
      [t("level"), V.levelText(m, r) + ` <span class="muted data">${r.probability} \u00d7 ${r.impact}</span>`],
      [t("probability"), select(r, "probability", steps)], [t("impact"), select(r, "impact", steps)],
      [t("targetProbability"), select(r, "targetProbability", [null].concat(steps))], [t("targetImpact"), select(r, "targetImpact", [null].concat(steps))],
      target !== null && [t("target"), V.levelText(m, r, target)],
      [t("strategy"), select(r, "strategy", [null].concat(RB.STRATEGIES[r.type]))],
      [t("response"), area(r, "response", 4)], [t("owner"), area(r, "owner", 1)],
      [t("status"), select(r, "status", RB.STATUSES)],
      [t("review"), `<input type="date"${attrs(r, "review")} value="${esc(r.review || "")}"${locked()}>` + (RB.overdue(m, r) ? ` <b class="rk-late">${esc(t("lateMark"))}</b>` : "")],
      V.category(m, r) && [t("category"), esc(V.category(m, r))], r.raised && [t("raised"), A.date(r.raised)],
    ].filter(Boolean);
    return { kind: `${t("ty_" + r.type)} \u00b7 ${r.id}`, title: V.name(r),
      html: (r.title ? `<p>${esc(r.risk)}</p>` : "") + `<dl class="rk-card">${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${v}</dd>`).join("")}</dl>` +
        `<p class="rk-error" id="rk-error" role="alert"></p>` };
  }

  window.RBP = { findings, info, card, valueLabel };
})();
