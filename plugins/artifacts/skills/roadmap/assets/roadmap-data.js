/* roadmap-data.js: the model with what is computed from it: the findings (the same as
   scripts/roadmap_model.py), the period shown, and what a change of the page may hold. */
(function () {
  "use strict";
  const RM = (window.RM = window.RM || {});
  const STATUSES = ["planned", "active", "done", "risk", "late"];

  function findings(m) {
    const today = m.meta.today, ended = [], unstarted = [];
    if (!today) return [];
    m.items.forEach((i) => {
      const status = i.status || "planned";
      if (status !== "done" && i.end < today) ended.push({ kind: "ended", id: i.id });
      else if (status === "planned" && i.start < today) unstarted.push({ kind: "unstarted", id: i.id });
    });
    return ended.concat(unstarted);
  }

  /* the days shown: what the model asks for, else whole quarters; never less than what it holds */
  function period(m) {
    const days = [];
    m.items.forEach((i) => days.push(RM.dayOf(i.start), RM.dayOf(i.end)));
    (m.milestones || []).forEach((x) => days.push(RM.dayOf(x.date)));
    if (m.meta.today) days.push(RM.dayOf(m.meta.today));
    if (!days.length) days.push(RM.dayOf(m.meta.start || new Date().toISOString().slice(0, 10)));
    const low = Math.min(...days), high = Math.max(...days);
    const quarter = (day) => { const d = new Date(day * 86400000); return Date.UTC(d.getUTCFullYear(), Math.floor(d.getUTCMonth() / 3) * 3, 1) / 86400000; };
    const first = m.meta.start ? Math.min(RM.dayOf(m.meta.start), low) : quarter(low);
    const last = m.meta.end ? Math.max(RM.dayOf(m.meta.end), high) : RM.addUnits(quarter(high), 3, "month") - 1;
    return { first, last };
  }

  const derive = (m) => ({ model: m, meta: m.meta, lanes: m.lanes, items: m.items, milestones: m.milestones || [],
    item: new Map(m.items.map((i) => [i.id, i])), milestone: new Map((m.milestones || []).map((x) => [x.id, x])),
    lane: new Map(m.lanes.map((l, i) => [l.id, Object.assign({ group: (i % 5) + 1 }, l)])), findings: findings(m), period: period(m) });

  /* what the validator takes: text without markup, a real date from 1990 to 2199, a lane of the model */
  const MARKUP = /<\/|<[!?]|<\s*(script|style|iframe|object|embed|link|meta|svg|img|form|input|div|span|table|html|body|head|base|template|button|textarea|br|hr)(?=[\s/>])|<\s*[a-z]\s+[a-z-]+\s*=/i;
  const isName = (v) => typeof v === "string" && v.trim() !== "" && v.length <= 200 && !MARKUP.test(v) && !/[\ud800-\udfff]/.test(v.replace(/[\ud800-\udbff][\udc00-\udfff]/g, ""));
  const isDate = (v) => typeof v === "string" && /^(19[9]\d|2[01]\d\d)-\d\d-\d\d$/.test(v) && !Number.isNaN(Date.parse(v + "T00:00:00Z")) && RM.isoOf(RM.dayOf(v)) === v;

  function accepts(m, key, field, v, added) {
    const [kind, id] = [key.slice(0, key.indexOf(":")), key.slice(key.indexOf(":") + 1)];
    const list = kind === "item" ? m.items : kind === "milestone" ? m.milestones || [] : [];
    if ((kind !== "item" && kind !== "milestone") || (!added && !list.some((x) => x.id === id))) return false;
    const lane = m.lanes.some((l) => l.id === v);
    if (field === "name") return isName(v);
    if (field === "lane") return lane || (kind === "milestone" && v === null);
    if (kind === "milestone") return field === "date" && isDate(v);
    if (field === "start" || field === "end") return isDate(v);
    return field === "status" && (v === null || STATUSES.includes(v));
  }

  /* the label of why a changed model is not taken, or "" */
  const refusal = (m) => (m.items.some((i) => i.end < i.start) ? "endBeforeStart" : "");

  Object.assign(RM, { STATUSES, findings, period, derive, accepts, refusal });
})();
