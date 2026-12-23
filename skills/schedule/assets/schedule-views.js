/* schedule-views.js: the milestones and the critical path as tables, the strip's figures and filters, and
   the Gantt's legend. */
(function () {
  "use strict";
  const A = window.Artifact, SCH = window.SCH, esc = (s) => A.esc(s), t = (k, v) => A.t(k, v);
  const fmt = (iso) => (!iso ? "—" : esc(A.date(iso).replace(/ /g, "\u00a0"))); /* a date stays on one line */
  const signed = (n) => (n === undefined || n === null ? "—" : n > 0 ? "+" + n : String(n));
  const last = (list) => list[list.length - 1];
  const baseDates = (d, id) => (d.baseline && Object.prototype.hasOwnProperty.call(d.baseline.dates, id) ? d.baseline.dates[id] : null);

  const table = (head, rows) => `<div class="sch-panel scroll"><table class="details wrap"><thead><tr>` +
    head.map(([text, num]) => `<th${num ? ' class="num"' : ""}>${esc(text)}</th>`).join("") + `</tr></thead><tbody>${rows}</tbody></table></div>`;
  const row = (id, cells) => `<tr data-pick="activity:${esc(id)}" tabindex="0">${cells.map(([html, num]) => `<td${num ? ' class="num data"' : ""}>${html}</td>`).join("")}</tr>`;
  const stateCell = (d, a) => { const s = SCH.stateOf(d, a); return `<span class="status-line">${SCH.mark(s)}${esc(t("st_" + s))}</span>`; };

  function milestonesView(d) {
    const list = d.acts.filter((a) => !a.duration);
    if (!list.length) return `<p class="muted">${esc(t("noMilestones"))}</p>`;
    const rows = list.map((a) => {
      const r = d.rows.get(a.id), b = baseDates(d, a.id);
      return row(a.id, [[esc(a.name) + (r.critical ? " " + SCH.critTag() : "")], [fmt(b && b.finish), true],
        [`${fmt(r.ef)} <span class="muted">${esc(t(a.progress === 100 ? "actual" : "forecast"))}</span>`, true],
        [fmt(a.deadline), true], [signed(d.variance.get(a.id)), true], [stateCell(d, a)]]);
    }).join("");
    return table([[t("milestone")], [t("baseline"), 1], [t("forecastOrActual"), 1], [t("deadline"), 1], [t("varianceCol"), 1], [t("status")]], rows);
  }

  function pathView(d) {
    const chains = d.run.paths.map((p, i) => `<li><b>${esc(t("chain", { n: i + 1 }))}</b> <span class="muted">${esc(t("floatDays", { n: signed(Math.min(...p.map((id) => d.rows.get(id).float))) }))}</span><ol>` +
      p.map((id) => `<li><button type="button" class="tool" data-pick="activity:${esc(id)}">${esc(d.byId.get(id).name)}</button></li>`).join("") + "</ol></li>").join("");
    const head = `<div class="sch-panel">${chains ? `<ul class="sch-chains">${chains}</ul>` : `<p>${esc(t("noCritical"))}</p>`}` +
      `${d.run.truncated ? `<p class="muted">${esc(t("truncated"))}</p>` : ""}</div>`;
    const rows = d.acts.map((a) => {
      const r = d.rows.get(a.id), near = r.float > 0 && r.float <= 5;
      return row(a.id, [[esc(a.name) + (r.critical ? " " + SCH.critTag() : near ? ` <span class="muted">${esc(t("near"))}</span>` : "")], [String(a.duration), true],
        [fmt(r.es), true], [fmt(r.ef), true], [fmt(r.ls), true], [fmt(r.lf), true], [signed(r.float), true], [signed(d.variance.get(a.id)), true], [stateCell(d, a)]]);
    }).join("");
    return head + table([[t("activity")], [t("duration"), 1], [t("earlyStart"), 1], [t("earlyFinish"), 1], [t("lateStart"), 1], [t("lateFinish"), 1],
      [t("floatCol"), 1], [t("varianceCol"), 1], [t("status")]], rows);
  }

  function figures(d) {
    const ends = d.baseline ? Object.keys(d.baseline.dates).map((k) => d.baseline.dates[k].finish).sort() : [];
    const delta = ends.length ? d.run.cal.between(last(ends), d.run.finish) : null;
    const n = d.acts.filter((a) => d.rows.get(a.id).critical).length, near = d.acts.filter((a) => d.rows.get(a.id).float > 0 && d.rows.get(a.id).float <= 5).length;
    return `<span class="sch-fig">${esc(t("end"))} <b>${fmt(d.run.finish)}</b></span>` +
      (delta === null ? "" : `<span class="sch-fig">${esc(t("vsBaseline", { n: signed(delta) }))}</span>`) +
      `<span class="sch-fig"><b>${n}</b> ${esc(t("criticalN"))}${near ? ` · ${near} ${esc(t("near"))}` : ""}</span>` +
      (d.meta.statusDate ? `<span class="muted">${esc(t("statusAt", { date: fmt(d.meta.statusDate) }))}</span>` : "");
  }

  function filters(d, st) {
    const option = (v, label, cur) => `<option value="${esc(v)}"${v === cur ? " selected" : ""}>${esc(label)}</option>`;
    const select = (id, label, options) => `<select class="field" id="${id}" aria-label="${esc(label)}">${options}</select>`;
    const toggle = (k, label) => `<button type="button" class="tool" id="sch-${k}" data-switch="${k}" aria-pressed="${!!st[k]}">${esc(label)}</button>`;
    return toggle("deps", t("dependencies")) + (d.baselines.length ? toggle("baseline", t("baseline")) : "") + toggle("critical", t("criticalOnly")) +
      select("sch-scale", t("scale"), option("", t("scaleAuto"), st.scale) + ["days", "weeks", "months"].map((s) => option(s, t(s), st.scale)).join("")) +
      (d.baselines.length > 1 ? select("sch-base-pick", t("baseline"), d.baselines.map((b) => option(b.id, b.name, d.baseline.id)).join("")) : "");
  }

  function legend(d, st) {
    const states = ["done", "active", "risk", "late", "todo"].map((s) => `<span class="status-line">${SCH.mark(s)}${esc(t("st_" + s))}</span>`);
    const key = (cls, label) => `<span class="status-line"><i class="sch-key ${cls}"></i>${esc(label)}</span>`;
    return `<div class="sch-legend">${states.join("")}${key("crit", t("criticalPath"))}${st.baseline && d.baseline ? key("base", t("baseline") + ": " + d.baseline.name) : ""}` +
      `${d.meta.statusDate ? key("today", t("statusDate")) : ""}</div>`;
  }

  Object.assign(SCH, { fmt, signed, milestonesView, pathView, figures, filters, legend });
})();
