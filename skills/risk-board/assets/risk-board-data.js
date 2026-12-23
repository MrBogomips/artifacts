/* risk-board-data.js: figures derived from the model. Pure functions, the same rules as
   scripts/risk_board_model.py (scale, levels, score, findings), so the page and the validator agree. */
(function () {
  "use strict";
  const STRATEGIES = { threat: ["avoid", "mitigate", "transfer", "accept", "escalate"],
    opportunity: ["exploit", "enhance", "share", "accept", "escalate"] };
  const STATUSES = ["open", "occurred", "closed"];
  const TYPES = ["threat", "opportunity"];
  const KINDS = ["noresponse", "noowner", "overdue", "nostrategy", "target", "accept", "occurred"];
  /* what a text changed on the page may hold: edit.js drops a longer one from a held answer */
  const MAX_TEXT = 2000;
  /* model_checks.MARKUP: a text the validator would refuse is refused by the page too */
  const MARKUP = /<\/|<[!?]|<\s*(script|style|iframe|object|embed|link|meta|svg|img|form|input|div|span|table|html|body|head|base|template|button|textarea|br|hr)(?=[\s/>])|<\s*[a-z]\s+[a-z-]+\s*=/i;

  const scale = (m) => m.meta.scale ?? 5;
  function levels(m) {
    const top = scale(m) ** 2, given = m.meta.levels || {};
    return { medium: given.medium ?? Math.floor((3 * top + 9) / 10), high: given.high ?? Math.floor((6 * top + 9) / 10) };
  }
  const score = (r) => r.probability * r.impact;
  const targetScore = (r) => (r.targetProbability == null && r.targetImpact == null ? null :
    (r.targetProbability ?? r.probability) * (r.targetImpact ?? r.impact));
  function level(m, value) {
    const l = levels(m);
    return value >= l.high ? "high" : value >= l.medium ? "medium" : "low";
  }
  const blank = (v) => !String(v ?? "").trim();
  const overdue = (m, r) => r.status !== "closed" && !!m.meta.date && !!r.review && r.review < m.meta.date;

  function kindsOf(m, r) {
    const threat = r.type === "threat", high = threat && level(m, score(r)) === "high";
    const live = r.status !== "closed", target = targetScore(r);
    const hit = {
      noresponse: r.status === "open" && high && blank(r.response),
      noowner: r.status === "open" && high && blank(r.owner),
      overdue: overdue(m, r),
      nostrategy: r.status === "open" && !r.strategy,
      target: live && target !== null && (threat ? target >= score(r) : target <= score(r)),
      accept: live && high && r.strategy === "accept",
      occurred: r.status === "occurred" && blank(r.response),
    };
    return KINDS.filter((k) => hit[k]);
  }

  /* [{kind, id}], by kind, then in the model's order */
  function findings(m) {
    const all = m.risks.flatMap((r) => kindsOf(m, r).map((kind) => ({ kind, id: r.id })));
    return all.sort((a, b) => KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind));
  }

  function realDate(v) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || v.startsWith("0000")) return false;
    const d = new Date(v + "T00:00:00Z");
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
  }
  const goodText = (v) => v === null || (typeof v === "string" && v.length <= MAX_TEXT && !MARKUP.test(v) && !/\p{Surrogate}/u.test(v));
  const dayOrNone = (v) => v === null || (typeof v === "string" && realDate(v));

  /* may the page set `field` of the risk `r` to `v`? No looser than the validator. `added`: the risk is one
     being added, which the model does not hold yet, so there is no `r`: its type and day are given then and
     only then, and whether its strategy fits the type is asked of the whole model (misfit). */
  function accepts(m, r, field, v, added) {
    const whole = Number.isInteger(v) && v >= 1 && v <= scale(m);
    switch (field) {
      case "type": return !!added && TYPES.includes(v);
      case "raised": return !!added && dayOrNone(v);
      case "title": return goodText(v);
      case "risk": return v !== null && goodText(v) && !blank(v);
      case "category": return v !== null && m.categories ? m.categories.some((c) => c.id === v) : goodText(v);
      case "probability": case "impact": return whole;
      case "targetProbability": case "targetImpact": return v === null || whole;
      case "strategy": return v === null || (r ? [r.type] : TYPES).some((type) => STRATEGIES[type].includes(v));
      case "status": return STATUSES.includes(v);
      case "review": return dayOrNone(v);
      case "response": case "owner": return goodText(v);
      default: return false;
    }
  }

  /* the id of a risk whose strategy is of the other type, or "" */
  const misfit = (m) => (m.risks.find((r) => r.strategy && !STRATEGIES[r.type].includes(r.strategy)) || { id: "" }).id;

  /* the values of a new risk: `at` {p, i} is the cell it was asked on, without it the middle of the scale
     (rounded up); the category and the owner are those the filters are set to ("c:<id>", "o:<owner>") */
  function fresh(m, type, at, filters) {
    const middle = Math.ceil((scale(m) + 1) / 2);
    return { type, probability: at ? at.p : middle, impact: at ? at.i : middle, status: "open", raised: m.meta.date || null,
      category: filters.category.slice(2) || null, owner: filters.owner.slice(2) || null };
  }

  window.RB = { STRATEGIES, STATUSES, KINDS, MAX_TEXT, scale, levels, score, targetScore, level, blank, overdue, findings, accepts, misfit, fresh };
})();
