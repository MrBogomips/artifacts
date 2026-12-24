/* status-report-html.js: the three views, as HTML, and the words and marks the panel shares. All three are drawn every time, so that print gives
   them in sequence; only the one on screen carries data-pick, so a key names a visible element. */
(function () {
  "use strict";
  const A = window.Artifact, SR = window.SR, esc = A.esc, t = A.t;
  const list = (v) => v || [];

  const HEALTH_MARK = { green: "done", amber: "risk", red: "late" };
  const HEALTH_WORD = { green: "Green", amber: "Amber", red: "Red" };
  const LEVEL_MARK = { low: "done", medium: "risk", high: "late" };
  const LEVEL_WORD = { low: "Low", medium: "Medium", high: "High" };
  const STATE = { done: ["done", "Done"], late: ["late", "Late"], behind: ["risk", "Behind plan"], onPlan: ["todo", "On plan"] };
  const TREND = { up: ["\u2191", "better"], same: ["\u2192", "unchanged"], down: ["\u2193", "worse"] };

  const locale = () => (A.lang === "it" ? "it-IT" : "en-GB");
  const num = (n) => new Intl.NumberFormat(locale()).format(n);

  /* a status mark's shape beside its word: never a color alone */
  function mark(state, word) {
    const svg = A.el("svg", { "class": "status-mark", width: 11, height: 11, viewBox: "0 0 11 11", "aria-hidden": "true" }, [A.statusMark(state, 5.5, 5.5)]);
    return `<span class="status-line">${svg.outerHTML}${esc(word)}</span>`;
  }
  const health = (h) => mark(HEALTH_MARK[h], t(HEALTH_WORD[h]));
  const trend = (x) => (TREND[x] ? `<span class="muted">${TREND[x][0]} ${esc(t(TREND[x][1]))}</span>` : "");
  const level = (x) => mark(LEVEL_MARK[x], t(LEVEL_WORD[x]));
  const state = (x, m) => { const s = STATE[SR.milestoneState(x, m.meta.period.to)]; return mark(s[0], t(s[1])); };
  const variance = (x) => { const d = SR.slip(x); return `${d > 0 ? "+" : ""}${num(d)}`; };

  const NUMERIC = "Variance (calendar days)"; /* its header sits over right-aligned numbers */
  const none = (text) => `<p class="muted">${esc(t(text || "Nothing to report."))}</p>`;
  const section = (title, body, cls) => `<section class="sr-block${cls ? " " + cls : ""}"><h2>${esc(t(title))}</h2>${body}</section>`;
  const table = (heads, rows) => `<div class="scroll"><table class="details wrap"><thead><tr>${heads.map((h) => `<th${h === NUMERIC ? ' class="num"' : ""}>${esc(t(h))}</th>`).join("")}</tr></thead><tbody>${rows}</tbody></table></div>`;

  function summaryView(m, pick) {
    const o = m.overall;
    const top = `<section class="sr-overall v-node"${pick("overall:overall")}><h2 class="v-band">${esc(t("Overall health"))}</h2>` +
      `<div class="sr-body"><div class="sr-health">${health(o.health)} ${trend(o.trend)}<span class="muted sr-period">${esc(period(m))}</span></div><p class="sr-reason">${esc(o.reason)}</p></div></section>`;
    const decisions = list(m.decisionsNeeded).map((d) => `<li class="v-node sr-item"${pick("decision:" + d.id)}><p>${esc(d.text)}</p>` +
      `<p class="muted"><b>${esc(d.owner)}</b> \u00b7 ${esc(t("by {date}", { date: A.date(d.by) }))}${d.impact ? " \u00b7 " + esc(d.impact) : ""}</p></li>`).join("");
    const lines = list(m.summary).map((line, i) => `<li${pick("summary:" + (i + 1))}>${esc(line)}</li>`).join("");
    const dims = list(m.dimensions).map((d) => `<li class="v-node sr-dim"${pick("dimension:" + d.id)}><h3 class="v-band">${esc(d.name)}</h3>` +
      `<div class="sr-body"><div class="sr-health">${health(d.health)} ${trend(d.trend)}</div><p>${esc(d.reason)}</p></div></li>`).join("");
    return top + `<div class="sr-two">${section("Decisions needed", decisions ? `<ul class="sr-list">${decisions}</ul>` : none())}` +
      `${section("Summary", lines ? `<ul class="sr-lines">${lines}</ul>` : none())}</div>` +
      section("Dimensions", dims ? `<ul class="sr-dims">${dims}</ul>` : none());
  }

  function milestones(m, pick) {
    const rows = list(m.milestones).map((x) => `<tr${pick("milestone:" + x.id)}><td class="data">${esc(x.id)}</td><td>${esc(x.name)}</td><td class="data">${A.date(x.plan)}</td>` +
      `<td class="data">${A.date(x.forecast)}</td><td class="num data">${esc(variance(x))}</td><td>${state(x, m)}</td></tr>`).join("");
    return rows ? table(["ID", "Milestone", "Plan", "Forecast", NUMERIC, "Status"], rows) : none();
  }

  function budget(m, pick) {
    const b = m.budget;
    if (!b) return none("The budget is not tracked.");
    const pct = b.total > 0 ? (b.spent / b.total) * 100 : (b.spent > 0 ? 100 : 0), over = b.forecast > b.total;
    const figure = (label, v) => `<div><dt>${esc(t(label))}</dt><dd class="data">${num(v)} ${esc(b.unit)}</dd></div>`;
    return `<div class="sr-budget v-node"${pick("budget:budget")}><dl>${figure("Total", b.total)}${figure("Planned to date", b.planned)}` +
      `${figure("Spent", b.spent)}${figure("Forecast at completion", b.forecast)}</dl>` +
      `<div class="meter${over ? " over" : ""}"><i style="width:${Math.min(100, pct).toFixed(1)}%"></i></div>` +
      `<p class="muted">${esc(t("Spent {pct}% of the total", { pct: num(Math.round(pct)) }))}${over ? ` \u00b7 ${mark("late", t("over the total"))}` : ""}</p></div>`;
  }

  function detailView(m, pick) {
    const items = (field, kind, extra) => {
      const out = list(m[field]).map((x) => `<li class="v-node sr-item"${pick(kind + ":" + x.id)}><p>${esc(x.text)}</p>${extra ? extra(x) : ""}</li>`).join("");
      return out ? `<ul class="sr-list">${out}</ul>` : none();
    };
    const risks = list(m.risks).map((r) => `<tr${pick("risk:" + r.id)}><td class="data">${esc(r.id)}</td><td>${esc(r.title)}</td><td>${level(r.level)}</td><td>${esc(r.change)}</td><td>${esc(r.response)}</td></tr>`).join("");
    const scope = list(m.scopeChanges).map((s) => `<tr${pick("scope:" + s.id)}><td>${esc(s.text)}</td><td>${esc(s.state)}</td></tr>`).join("");
    return section("Outcomes", items("outcomes", "outcome", (x) => (x.evidence ? `<p class="muted">${esc(t("Evidence"))}: ${esc(x.evidence)}</p>` : ""))) +
      section("Milestones", milestones(m, pick)) + section("Budget", budget(m, pick)) +
      section("Risks", risks ? table(["ID", "Risk", "Level", "Change", "Response"], risks) : none()) +
      section("Scope changes", scope ? table(["Scope change", "State"], scope) : none()) +
      `<div class="sr-two">${section("Decisions taken", items("decisionsTaken", "taken", (x) => (x.date ? `<p class="muted">${A.date(x.date)}</p>` : "")))}` +
      `${section("Next period", items("next", "next"))}</div>`;
  }

  /* the name cell is the element to pick, so that the link beside it stays a link */
  function sourcesView(m, pick) {
    const rows = list(m.sources).map((s, i) => `<tr><td${pick("source:" + (i + 1))}>${esc(s.name)}</td><td class="data">${A.date(s.date) || "\u2014"}</td>` +
      `<td>${s.read === false ? mark("late", t("could not be read")) : mark("done", t("read"))}</td>` +
      `<td class="sr-link">${s.link ? `<a href="${esc(s.link)}" target="_blank" rel="noopener noreferrer">${esc(s.link)}</a>` : "\u2014"}</td></tr>`).join("");
    return section("Sources", rows ? table(["Source", "Data as of", "Access", "Link"], rows) : none("No source is listed."));
  }

  const VIEWS = [["summary", summaryView], ["detail", detailView], ["sources", sourcesView]];

  function period(m) {
    const p = m.meta.period;
    return [m.meta.project, `${A.date(p.from)} \u2013 ${A.date(p.to)}`, m.meta.previous ? t("previous report {date}", { date: A.date(m.meta.previous) }) : ""]
      .filter(Boolean).join(" \u00b7 ");
  }

  function draw(m, active) {
    const head = `<header class="sr-print-head"><h1>${esc(m.meta.title)}</h1><p>${esc(period(m))}</p></header>`;
    return head + VIEWS.map(([id, view]) => {
      const on = id === active;
      const pick = (key) => (on ? ` data-pick="${esc(key)}" tabindex="0"` : "");
      return `<div class="sr-view${on ? "" : " sr-off"}" data-view="${id}">${view(m, pick)}</div>`;
    }).join("");
  }

  window.SRV = { draw, period, num, healthWord: (h) => t(HEALTH_WORD[h]), health, trend, level, state, variance };
})();
