/* schedule-data.js: the model with what is computed from it, and the findings to decide on (the same as
   scripts/schedule_model.py, in the same order). Pure functions, no page needed. */
(function () {
  "use strict";
  const SCH = (window.SCH = window.SCH || {});
  const own = (o, k) => o != null && Object.prototype.hasOwnProperty.call(o, k);

  /* {kind, id, days?}; `run` is SCH.schedule(m). The baseline is the last one, whichever is shown. */
  function findings(m, run) {
    const acts = m.activities, rows = run.rows, status = (m.meta || {}).statusDate;
    const baseline = (m.baselines || [])[(m.baselines || []).length - 1];
    const planned = (baseline && baseline.dates) || {}, late = SCH.variance(run, baseline);
    const followed = new Set(acts.flatMap((a) => (a.predecessors || []).map((l) => l.id)));
    const root = acts.find((a) => !(a.predecessors || []).length);
    let last = null; /* the latest milestone nothing follows: the end of the plan */
    acts.forEach((a) => { if (!a.duration && !followed.has(a.id) && (!last || rows.get(a.id).ef >= rows.get(last).ef)) last = a.id; });
    const open = acts.filter((a) => a.progress !== 100), out = [];
    const add = (list, kind, days) => list.forEach((a) => out.push(days ? { kind, id: a.id, days: days(a) } : { kind, id: a.id }));
    const r = (a) => rows.get(a.id);
    add(open.filter((a) => r(a).missed), "deadline", (a) => r(a).missed);
    add(open.filter((a) => r(a).float < 0 && !r(a).missed), "float", (a) => -r(a).float);
    add(open.filter((a) => !a.duration && late.get(a.id) > 0), "baseline", (a) => late.get(a.id));
    add(open.filter((a) => !(a.predecessors || []).length && !a.start && a !== root), "open-start");
    add(open.filter((a) => !followed.has(a.id) && a.id !== last), "open-end");
    if (status) add(open.filter((a) => own(planned, a.id) && planned[a.id].finish <= status), "overdue");
    return out;
  }

  /* what the views draw: the model, its schedule and findings, computed once */
  function derive(m, shown) {
    const run = SCH.schedule(m), list = m.baselines || [];
    const baseline = list.find((b) => b.id === shown) || list[list.length - 1] || null;
    return { model: m, meta: m.meta, acts: m.activities, phases: m.phases || [], baselines: list, baseline,
      byId: new Map(m.activities.map((a) => [a.id, a])), run, rows: run.rows,
      variance: SCH.variance(run, baseline), findings: findings(m, run) };
  }

  /* The patch that one field of the card sets: with it go the fields that keep the model valid (a progress
     takes the computed dates as the actual ones when they are missing). null: the change makes no sense and
     nothing changes. `d` is derive() of the model now, `base` the model the page was opened with. */
  function patch(d, base, id, field, value) {
    const a = d.byId.get(id), was = base.activities.find((x) => x.id === id), r = d.rows.get(id);
    if (!a || !was) return null;
    const progress = a.progress || 0, or = (v) => (v === undefined ? null : v);
    if (field === "duration") {
      if (!Number.isInteger(value) || value < 0 || value > 10000) return null;
      if (!value && ((progress > 0 && progress < 100) || (progress === 100 && a.start !== a.finish))) return null;
      return { duration: value };
    }
    if (field === "start") {
      if (!progress) return { start: value };
      if (value === null || (progress === 100 && !a.duration)) return value === null ? null : { start: value, finish: value };
      return progress === 100 && value > a.finish ? null : { start: value };
    }
    if (field === "deadline") return { deadline: value };
    if (field !== "progress") return null;
    const p = value === null ? 0 : value;
    if (!Number.isInteger(p) || p < 0 || p > 100 || (!a.duration && p !== 0 && p !== 100)) return null;
    const finish = was.progress === 100 ? null : or(was.finish);
    if (!p) return { progress: was.progress === undefined ? null : 0, start: was.progress ? or(a.start) : or(was.start), finish };
    const start = (progress > 0 && a.start) || (p === 100 && !a.duration ? r.ef : r.es);
    if (p < 100) return { progress: p, start, finish };
    const end = progress === 100 && a.finish ? a.finish : r.ef > start ? r.ef : start;
    return { progress: p, start: a.duration ? start : end, finish: end };
  }

  /* the label of why a changed model is not taken, or "": without a first day there is nothing to date */
  const refusal = (m) => (m.meta.start || m.meta.statusDate || m.activities.some((a) => a.start) ? "" : "needsStart");

  Object.assign(SCH, { findings, derive, patch, refusal });
})();
