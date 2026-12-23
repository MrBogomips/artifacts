/* risk-board-draw.js: the matrix, register and reviews views and the pieces the panel shares. Each view
   takes (m, st) and returns HTML; st holds the filters. The level of a threat is a status mark's shape
   with its word; an opportunity's level is the word only, since there a high score is good. */
(function () {
  "use strict";
  const A = window.Artifact, RB = window.RB, esc = A.esc, t = A.t;
  const MARK = { high: "late", medium: "risk", low: "done" };
  const name = (r) => r.title || (r.risk.length > 60 ? Array.from(r.risk).slice(0, 59).join("") + "\u2026" : r.risk);
  const category = (m, r) => (r.category ? ((m.categories || []).find((c) => c.id === r.category) || {}).name || r.category : "");

  function mark(level) {
    const svg = A.el("svg", { "class": "status-mark", width: 11, height: 11, viewBox: "0 0 11 11", "aria-hidden": "true" }, [A.statusMark(MARK[level], 5.5, 5.5)]);
    return svg.outerHTML;
  }
  /* "[shape] High 16" */
  function levelText(m, r, value) {
    const v = value === undefined ? RB.score(r) : value, level = RB.level(m, v);
    return `<span class="status-line">${r.type === "threat" ? mark(level) : ""}${esc(t("lv_" + level))} <span class="data">${v}</span></span>`;
  }

  function match(m, r, st) {
    if (st.category && "c:" + (r.category || "") !== st.category) return false;
    if (st.owner && "o:" + (r.owner || "").trim() !== st.owner) return false;
    if (st.status && r.status !== st.status) return false;
    if (!st.q) return true;
    return [r.id, r.title, r.risk, r.response, r.owner, category(m, r)].join(" ").toLowerCase().includes(st.q);
  }
  const shown = (m, st) => m.risks.filter((r) => match(m, r, st));
  const byScore = (list) => list.slice().sort((a, b) => RB.score(b) - RB.score(a));

  const chip = (r) => `<button type="button" class="rk-chip data${r.status === "occurred" ? " occurred" : ""}" data-pick="risk:${esc(r.id)}" title="${esc(name(r))}">${esc(r.id)}</button>`;

  /* the open mark of a target, in its cell; shown and joined to its risk by risk-board-targets.js */
  const targetMark = (r) => `<span class="rk-chip rk-target data" data-target="risk:${esc(r.id)}" title="${esc(`${t("target")}: ${name(r)}`)}" hidden>${esc(r.id)}</span>`;
  const aimsAt = (r, p, i) => RB.targetScore(r) !== null && (r.targetProbability ?? r.probability) === p && (r.targetImpact ?? r.impact) === i;

  function cell(m, type, p, i, risks) {
    const v = p * i, level = RB.level(m, v), threat = type === "threat";
    const key = threat ? `${mark(level)}<span class="data">${v}</span>` : `<span>${esc(t("lv_" + level))}</span> <span class="data">${v}</span>`;
    const label = `${t(threat ? "ty_threat" : "ty_opportunity")}: ${t("cellName", { p, i })}`;
    return `<div class="rk-cell${threat ? " rk-" + level : ""}" data-cell="${type}|${p}|${i}" tabindex="0" role="group" aria-label="${esc(label)}" title="${esc(`${t("lv_" + level)} ${v}`)}"><span class="rk-key">${key}</span>` +
      `<div class="rk-ids">${risks.filter((r) => r.probability === p && r.impact === i).map(chip).join("")}${risks.filter((r) => aimsAt(r, p, i)).map(targetMark).join("")}</div></div>`;
  }

  /* probability upward, impact to the right */
  function matrix(m, type, risks) {
    const n = RB.scale(m), steps = Array.from({ length: n }, (_, k) => k + 1);
    const live = risks.filter((r) => r.type === type && r.status !== "closed");
    const rows = steps.slice().reverse().map((p) => `<div class="rk-axis data">${p}</div>` + steps.map((i) => cell(m, type, p, i, live)).join("")).join("");
    return `<section class="rk-box${n > 5 ? " big" : ""}"><h2>${esc(t(type === "threat" ? "threats" : "opps"))}</h2><div class="rk-axis-name">\u2191 ${esc(t("probability"))}</div>` +
      `<div class="scroll"><div class="rk-matrix" style="--n:${n}">${rows}<div></div>${steps.map((i) => `<div class="rk-axis data">${i}</div>`).join("")}</div></div>` +
      `<div class="rk-axis-name right">${esc(t("impact"))} \u2192</div></section>`;
  }

  function legend(m) {
    const l = RB.levels(m);
    const range = { high: `\u2265 ${l.high}`, medium: `${l.medium}\u2013${l.high - 1}`, low: l.medium > 1 ? `1\u2013${l.medium - 1}` : "\u2014" };
    return `<p class="rk-legend"><span>${esc(t("levelsNote"))}:</span>` + ["high", "medium", "low"].map((k) =>
      `<span class="status-line">${mark(k)}${esc(t("lv_" + k))} <span class="data">${range[k]}</span></span>`).join("") +
      `<span>${esc(t("occurredKey"))}</span><span><span class="rk-chip rk-target data">ID</span> ${esc(t("targetKey"))}</span><span>${esc(t("closedOff"))}</span></p>`;
  }

  function topList(m, risks, wide) {
    const live = byScore(risks.filter((r) => r.status !== "closed"));
    const rows = live.map((r) => `<tr tabindex="0" data-pick="risk:${esc(r.id)}"><td class="data">${esc(r.id)}</td><td>${esc(name(r))}` +
      `<div class="muted">${r.type === "opportunity" ? esc(t("ty_opportunity")) + " \u00b7 " : ""}${esc(r.owner || t("noOwner"))}</div></td><td>${levelText(m, r)}</td></tr>`).join("");
    return `<section class="rk-box${wide ? " wide" : ""}"><h2>${esc(t("byScore"))}</h2>${rows ? `<table class="details wrap"><tbody>${rows}</tbody></table>` : `<p class="muted">${esc(nothing(m))}</p>`}</section>`;
  }

  /* why a view is empty: no risk at all, or none under these filters */
  const nothing = (m) => t(m.risks.length ? "none" : "noRisks");

  /* a board with no opportunities yet shows the threats only; one with no risks, the empty matrix of threats */
  function matrixView(m, st) {
    const risks = shown(m, st), opps = m.risks.some((r) => r.type === "opportunity"), threats = !opps || m.risks.some((r) => r.type === "threat");
    return `${m.risks.length ? "" : `<p class="rk-empty">${esc(t("noRisks"))}</p>`}${legend(m)}<div class="rk-top">${threats ? matrix(m, "threat", risks) : ""}${opps ? matrix(m, "opportunity", risks) : ""}${topList(m, risks, opps && threats)}</div>`;
  }

  function registerRow(m, r) {
    const target = RB.targetScore(r);
    return `<tr tabindex="0" data-pick="risk:${esc(r.id)}"${r.status === "closed" ? ' class="rk-closed"' : ""}><td class="data">${esc(r.id)}</td>` +
      `<td><b>${esc(name(r))}</b>${r.title ? `<div>${esc(r.risk)}</div>` : ""}<div class="muted">${esc([t("ty_" + r.type), category(m, r)].filter(Boolean).join(" \u00b7 "))}</div></td>` +
      `<td>${levelText(m, r)}<div class="muted data">${r.probability} \u00d7 ${r.impact}</div></td><td>${target === null ? "\u2014" : levelText(m, r, target)}</td>` +
      `<td>${r.strategy ? `<b>${esc(t("sg_" + r.strategy))}</b>` : "\u2014"}<div>${esc(r.response || "")}</div></td><td>${esc(r.owner || "\u2014")}</td>` +
      `<td>${esc(t("st_" + r.status))}<div class="muted data">${A.date(r.review) || "\u2014"}</div>${RB.overdue(m, r) ? `<b class="rk-late">${esc(t("lateMark"))}</b>` : ""}</td></tr>`;
  }

  function registerView(m, st) {
    const risks = shown(m, st);
    const list = byScore(risks.filter((r) => r.status !== "closed")).concat(risks.filter((r) => r.status === "closed"));
    if (!list.length) return `<p class="muted">${esc(nothing(m))}</p>`;
    const head = ["id", "risk", "assessment", "target", "response", "owner", "status"].map((k) => `<th>${esc(t(k))}</th>`).join("");
    return `<div class="rk-box scroll"><table class="details wrap rk-register"><thead><tr>${head}</tr></thead><tbody>${list.map((r) => registerRow(m, r)).join("")}</tbody></table></div>`;
  }

  /* the reviews due: what is not closed, overdue first, against the day the register describes */
  function reviewsView(m, st) {
    const risks = shown(m, st).filter((r) => r.status !== "closed").sort((a, b) => String(a.review || "9999").localeCompare(String(b.review || "9999")));
    if (!risks.length) return `<p class="muted">${esc(nothing(m))}</p>`;
    const soon = m.meta.date ? new Date(Date.parse(m.meta.date + "T00:00:00Z") + 30 * 86400000).toISOString().slice(0, 10) : "";
    const group = (r) => (!r.review ? "undated" : !m.meta.date ? "dated" : r.review < m.meta.date ? "overdue" : r.review <= soon ? "soon" : "later");
    return ["overdue", "soon", "later", "dated", "undated"].map((g) => {
      const list = risks.filter((r) => group(r) === g);
      if (!list.length) return "";
      const rows = list.map((r) => `<tr tabindex="0" data-pick="risk:${esc(r.id)}"><td class="data">${A.date(r.review) || "\u2014"}</td><td><span class="data">${esc(r.id)}</span> ${esc(name(r))}` +
        `<div class="muted">${esc(r.owner || t("noOwner"))} \u00b7 ${esc(t("st_" + r.status))}</div></td><td>${levelText(m, r)}</td></tr>`).join("");
      return `<section class="rk-box rk-group"><h2>${esc(t(g))} (${list.length})</h2><table class="details wrap"><tbody>${rows}</tbody></table></section>`;
    }).join("");
  }

  window.RBV = { name, category, levelText, match, matrixView, registerView, reviewsView };
})();
