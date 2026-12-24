/* status-report-panel.js: the findings and info tabs of the side panel, the card of a picked element and
   the sentences of the findings. Loaded after
   status-report-html.js (helper files load in name order), whose marks and dates it uses. */
(function () {
  "use strict";
  const A = window.Artifact, SR = window.SR, SRV = window.SRV, esc = A.esc, t = A.t;

  const KINDS = { overall: "Overall health", summary: "Summary line", decision: "Decision needed", dimension: "Dimension", outcome: "Outcome",
    milestone: "Milestone", risk: "Risk", scope: "Scope change", taken: "Decision taken", next: "Next step", budget: "Budget", source: "Source" };
  /* the view that shows each kind */
  const VIEW = { overall: "summary", summary: "summary", decision: "summary", dimension: "summary", outcome: "detail", milestone: "detail",
    risk: "detail", scope: "detail", taken: "detail", next: "detail", budget: "detail", source: "sources" };

  function sentence(f) {
    const p = f.params;
    if (f.code === "red-no-decision") return p.name === null ? t("The overall health is red and no decision is asked for") : t("{name} is red and no decision is asked for", { name: p.name });
    if (f.code === "overall-better") return t("The overall health is better than {name} ({health})", { name: p.name, health: SRV.healthWord(p.health) });
    if (f.code === "late-milestone") return t("Milestone {name} is forecast on {forecast}, later than its plan {plan}, and the schedule is green",
      { name: p.name, forecast: A.date(p.forecast), plan: A.date(p.plan) });
    return t("The budget forecast is over the total and the budget is green");
  }

  function label(key, m) {
    const e = SR.index(m).get(key);
    if (!e) return null;
    const x = e.item;
    if (e.kind === "overall" || e.kind === "budget") return t(KINDS[e.kind]);
    return String(x.name || x.title || x.text);
  }

  /* [word of the field, HTML of its value] of an element, the fields it has */
  function fields(kind, x, m) {
    const text = (label, v) => (v ? [label, esc(v)] : null);
    const day = (label, v) => (v ? [label, `<span class="data">${esc(A.date(v))}</span>`] : null);
    const by = {
      overall: () => [["Health", SRV.health(x.health)], x.trend ? ["Trend", SRV.trend(x.trend)] : null, text("Reason", x.reason)],
      dimension: () => by.overall(),
      summary: () => [text("Text", x.text)],
      decision: () => [text("Owner", x.owner), day("By", x.by), text("Impact", x.impact)],
      outcome: () => [text("Evidence", x.evidence)],
      milestone: () => [day("Plan", x.plan), day("Forecast", x.forecast), day("Deadline", x.deadline), ["Variance (calendar days)", esc(SRV.variance(x))], ["Status", SRV.state(x, m)]],
      risk: () => [["Level", SRV.level(x.level)], text("Change", x.change), text("Response", x.response)],
      scope: () => [text("State", x.state)],
      taken: () => [day("Date", x.date)],
      next: () => [],
      budget: () => [["Total", `${SRV.num(x.total)} ${esc(x.unit)}`], ["Spent", `${SRV.num(x.spent)} ${esc(x.unit)}`], ["Forecast at completion", `${SRV.num(x.forecast)} ${esc(x.unit)}`]],
      source: () => [day("Data as of", x.date), ["Access", esc(t(x.read === false ? "could not be read" : "read"))], text("Link", x.link)]
    };
    return by[kind]().filter(Boolean);
  }

  const dl = (rows) => (rows.length ? `<dl>${rows.map(([k, v]) => `<dt>${esc(t(k))}</dt><dd>${v}</dd>`).join("")}</dl>` : "");

  function pick(key, m) {
    const e = SR.index(m).get(key);
    if (!e) return null;
    return { kind: t(KINDS[e.kind]), title: label(key, m), html: dl(fields(e.kind, e.item, m)) };
  }

  /* a heading per kind of finding with its count, as the other pages list theirs */
  const HEADINGS = { "red-no-decision": "Red with no decision", "overall-better": "Overall better than a dimension",
    "late-milestone": "Late milestone, schedule green", "over-budget": "Budget over the total, budget green" };

  function findingsTab(m) {
    const found = SR.findings(m);
    if (!found.length) return `<p class="muted">${esc(t("No finding: nothing to decide beyond the decisions listed."))}</p>`;
    return Object.keys(HEADINGS).map((code) => [code, found.filter((f) => f.code === code)]).filter(([, list]) => list.length)
      .map(([code, list]) => `<h3>${esc(t(HEADINGS[code]))} (${list.length})</h3><ul class="link-list sr-findings">` +
        `${list.map((f) => `<li data-pick="${esc(f.key)}" tabindex="0">${esc(sentence(f))}</li>`).join("")}</ul>`).join("");
  }

  function infoTab(m) {
    const meta = m.meta, notes = (meta.notes || []).map((n) => `<li>${esc(n)}</li>`).join("");
    const rows = [meta.project ? ["Project", esc(meta.project)] : null,
      ["Period", esc(`${A.date(meta.period.from)} \u2013 ${A.date(meta.period.to)}`)],
      meta.previous ? ["Previous report", esc(A.date(meta.previous))] : null].filter(Boolean);
    return dl(rows) + (notes ? `<h3>${esc(t("Notes"))}</h3><ul class="link-list">${notes}</ul>` : "");
  }

  window.SRP = { sentence, label, pick, findingsTab, infoTab, viewOf: (key) => VIEW[key.split(":")[0]] };
})();
