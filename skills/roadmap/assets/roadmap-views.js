/* roadmap-views.js: the list of the initiatives, the strip's figures and controls, the findings and notes. */
(function () {
  "use strict";
  const A = window.Artifact, RM = (window.RM = window.RM || {}), esc = (s) => A.esc(s), t = (k, v) => A.t(k, v);
  const bar = (i) => ({ start: RM.dayOf(i.start), end: RM.dayOf(i.end) });

  function listView(d) {
    const head = [[t("initiative")], [t("start")], [t("end")], [t("weeks"), 1], [t("status")], [t("owner")]]
      .map(([text, num]) => `<th${num ? ' class="num"' : ""}>${esc(text)}</th>`).join("");
    const row = (i) => `<tr data-pick="item:${esc(i.id)}" tabindex="0"><td>${esc(i.name)}</td><td class="data rm-date">${esc(A.date(i.start))}</td>` +
      `<td class="data rm-date">${esc(A.date(i.end))}</td><td class="num data">${esc(RM.weeks(bar(i)))}</td>` +
      `<td><span class="status-line">${RM.mark(i.status)}${esc(t("st_" + (i.status || "planned")))}</span></td><td>${esc(i.owner || "—")}</td></tr>`;
    const lanes = d.lanes.map((l) => {
      const items = d.items.filter((i) => i.lane === l.id).sort((a, b) => a.start.localeCompare(b.start));
      return `<tbody><tr><th class="rm-group g-${d.lane.get(l.id).group}" colspan="6">${esc(l.name)}</th></tr>${items.map(row).join("")}</tbody>`;
    }).join("");
    const marks = d.milestones.map((m) => `<tr data-pick="milestone:${esc(m.id)}" tabindex="0"><td>◇ ${esc(m.name)}</td><td class="data rm-date" colspan="5">${esc(A.date(m.date))}</td></tr>`).join("");
    return `<div class="rm-table scroll"><table class="details wrap"><thead><tr>${head}</tr></thead>${lanes}` +
      (marks ? `<tbody><tr><th class="rm-group g-neutral" colspan="6">${esc(t("milestones"))}</th></tr>${marks}</tbody>` : "") + `</table></div>`;
  }

  function figures(d, line) {
    return `<span class="rm-fig"><b>${d.items.length}</b> ${esc(t("initiativesN"))}</span><span class="rm-fig"><b>${d.milestones.length}</b> ${esc(t("milestonesN"))}</span>` +
      (d.meta.today ? `<span class="muted">${esc(t("today"))} ${esc(A.date(d.meta.today))}</span>` : "") +
      (line ? `<span class="rm-say" id="rm-say" title="${esc(line)}">${esc(line)}</span>` : "");
  }

  function adds() {
    const button = (kind, label) => `<button type="button" class="tool" data-add="${kind}"${A.board.locked() ? " disabled" : ""}>+ ${esc(label)}</button>`;
    return `<span class="rm-add" role="group" aria-label="${esc(t("add"))}">${button("item", t("initiative"))}${button("milestone", t("milestone"))}</span>`;
  }

  function filters(d, st, steps) {
    const select = (id, label, values, cur) => `<select class="field" id="${id}" aria-label="${esc(label)}" title="${esc(label)}">` +
      values.map(([v, text]) => `<option value="${v}"${v === cur ? " selected" : ""}>${esc(text)}</option>`).join("") + "</select>";
    const narrow = window.innerWidth <= 620; /* two rows at most: short words */
    return adds() + select("rm-zoom", t("zoom"), [["", t(narrow ? "zoomAllShort" : "zoomAll")], ["year", t("year")], ["quarter", t("quarter")], ["month", t("month")]], st.zoom) +
      select("rm-snap", t("snap"), ["day", "week", "month"].map((s) => [s, t((narrow ? "short_" : "snap_") + s)]), st.snap) +
      `<button type="button" class="tool" id="rm-undo" aria-label="${esc(t("Undo"))}" title="${esc(t("Undo"))}"${steps && !A.board.locked() ? "" : " disabled"}>` +
      `<span class="rm-wide">${esc(t("Undo"))}</span><span class="rm-narrow" aria-hidden="true">↶</span></button>`;
  }

  function findingsPanel(d) {
    if (!d.findings.length) return `<p class="muted">${esc(t("nothing"))}</p>`;
    return ["ended", "unstarted"].map((kind) => {
      const list = d.findings.filter((f) => f.kind === kind);
      if (!list.length) return "";
      return `<h3>${esc(t("k_" + kind))} (${list.length})</h3><ul class="link-list">` +
        list.map((f) => `<li data-pick="item:${esc(f.id)}" tabindex="0">${esc(t("f_" + kind, { name: d.item.get(f.id).name }))}</li>`).join("") + "</ul>";
    }).join("");
  }

  const info = (d) => [d.meta.project && `<p>${esc(d.meta.project)}</p>`, ...(d.meta.notes || []).map((n) => `<p>${esc(n)}</p>`),
    `<p class="muted">${esc(t("how"))}</p>`].filter(Boolean).join("");

  Object.assign(RM, { listView, figures, filters, findingsPanel, info });
})();
