/* What the status report computes from its model: no DOM here, so that the tests run it outside a browser.
   findings() mirrors scripts/status_report_model.py: a change to one is a change to both. */
(function () {
  "use strict";
  const RANK = { green: 0, amber: 1, red: 2 }; /* the health values of the model, best first */
  const list = (v) => v || [];

  /* [{code, key, params}] of a valid model, in the order of the validator's */
  function findings(m) {
    const out = [], dims = list(m.dimensions), worstOf = (a, d) => (!a || RANK[d.health] > RANK[a.health] ? d : a);
    const add = (code, key, params) => out.push({ code, key, params: params || {} });
    if (!list(m.decisionsNeeded).length) {
      if (RANK[m.overall.health] === RANK.red) add("red-no-decision", "overall:overall", { name: null });
      dims.filter((d) => RANK[d.health] === RANK.red).forEach((d) => add("red-no-decision", "dimension:" + d.id, { name: d.name }));
    }
    const worst = dims.reduce(worstOf, null);
    if (worst && RANK[m.overall.health] < RANK[worst.health]) add("overall-better", "overall:overall", { name: worst.name, health: worst.health });
    const green = new Set(dims.filter((d) => RANK[d.health] === RANK.green).map((d) => d.id));
    if (green.has("schedule")) {
      list(m.milestones).filter((x) => !x.done && x.forecast > x.plan)
        .forEach((x) => add("late-milestone", "milestone:" + x.id, { name: x.name, forecast: x.forecast, plan: x.plan }));
    }
    if (m.budget && green.has("budget") && m.budget.forecast > m.budget.total) add("over-budget", "budget:budget");
    return out;
  }

  /* calendar days from the plan to the forecast; positive is late */
  const slip = (x) => Math.round((Date.parse(x.forecast) - Date.parse(x.plan)) / 864e5);
  /* done; late (the forecast is after the deadline, or the plan date has passed by the end of the period);
     behind (the forecast is after the plan); else on plan */
  function milestoneState(x, end) {
    if (x.done) return "done";
    if ((x.deadline && x.forecast > x.deadline) || x.plan < end) return "late";
    return x.forecast > x.plan ? "behind" : "onPlan";
  }

  /* every element a person can pick or comment on: key -> {kind, item}. Elements without an id of their
     own have a fixed key: overall:overall, budget:budget, summary:<line number>, source:<position>; a name may be longer than a board keeps of a key */
  function index(m) {
    const out = new Map();
    const put = (kind, ref, item) => out.set(kind + ":" + ref, { kind, item });
    put("overall", "overall", m.overall);
    list(m.summary).forEach((text, i) => put("summary", i + 1, { text }));
    [["dimension", "dimensions"], ["decision", "decisionsNeeded"], ["outcome", "outcomes"], ["milestone", "milestones"],
      ["risk", "risks"], ["scope", "scopeChanges"], ["taken", "decisionsTaken"], ["next", "next"]]
      .forEach(([kind, field]) => list(m[field]).forEach((x) => put(kind, x.id, x)));
    if (m.budget) put("budget", "budget", m.budget);
    list(m.sources).forEach((x, i) => put("source", i + 1, x));
    return out;
  }

  window.SR = { RANK, findings, slip, milestoneState, index };
})();
