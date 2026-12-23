/* schedule-cpm.js: the critical path method over working days, the same as scripts/schedule_cpm.py (the shared
   parity cases tie them). Pure functions of a model, no page needed. A day is a whole number of days since
   1970-01-01; a time is a point on the working-day axis: duration d from point s works the days s .. s+d-1,
   a milestone is one point, reached at the end of the working day before it. A model adopted from an answer
   may be half valid (a progress without its dates): the passes take the computed dates then. */
(function () {
  "use strict";
  const MAX_PATHS = 20, DAY = 86400000;
  const dayOf = (iso) => Math.round(Date.parse(iso + "T00:00:00Z") / DAY);
  const isoOf = (n) => new Date(n * DAY).toISOString().slice(0, 10);
  const weekday = (n) => (((n + 3) % 7) + 7) % 7 + 1; /* 1 Monday .. 7 Sunday */
  const ORIGIN = dayOf("1990-01-01"), LIMIT = dayOf("2200-01-01") + 36500;

  function calendar(c) {
    const workdays = new Set((c && c.workdays) || [1, 2, 3, 4, 5]), off = new Set();
    ((c && c.daysOff) || []).forEach((e) => {
      const first = dayOf(typeof e === "string" ? e : e.from), last = dayOf(typeof e === "string" ? e : e.to);
      for (let n = first; n <= last; n++) off.add(n);
    });
    const days = [];
    let next = ORIGIN;
    const isWorking = (n) => workdays.has(weekday(n)) && !off.has(n);
    const extend = (until) => { for (const stop = Math.min(until, LIMIT); next <= stop; next++) if (isWorking(next)) days.push(next); };
    /* how many working days are before n (or up to n with `through`) */
    const count = (n, through) => {
      let lo = 0, hi = days.length;
      while (lo < hi) { const mid = (lo + hi) >> 1; if (days[mid] < n || (through && days[mid] === n)) lo = mid + 1; else hi = mid; }
      return lo;
    };
    const after = (n) => { extend(n + 4000); return count(n, false); };
    const before = (n) => { extend(n); return count(n, true) - 1; };
    const day = (i) => {
      while (i >= days.length && next < LIMIT) extend(next + 366);
      return days[Math.min(Math.max(i, 0), days.length - 1)];
    };
    const between = (a, b) => before(dayOf(b)) - before(dayOf(a));
    return { isWorking, after, before, day, between };
  }

  const linksOf = (a, byId) => (a.predecessors || []).filter((l) => byId.has(l.id) && l.id !== a.id)
    .map((l) => ({ pred: l.id, kind: l.type || "FS", lag: l.lag || 0 }));

  /* activities in dependency order, model order among equals; one in a cycle is left out */
  function topological(acts, byId) {
    const succ = new Map(acts.map((a) => [a.id, []])), waiting = new Map();
    acts.forEach((a) => {
      const preds = new Set(linksOf(a, byId).map((l) => l.pred));
      waiting.set(a.id, preds.size);
      preds.forEach((p) => succ.get(p).push(a.id));
    });
    const ready = acts.filter((a) => !waiting.get(a.id)).map((a) => a.id);
    for (let i = 0; i < ready.length; i++) {
      succ.get(ready[i]).forEach((s) => { waiting.set(s, waiting.get(s) - 1); if (!waiting.get(s)) ready.push(s); });
    }
    return ready.map((id) => byId.get(id));
  }

  function projectStart(m) {
    const meta = m.meta || {};
    if (meta.start) return dayOf(meta.start);
    const starts = (m.activities || []).filter((a) => a.start).map((a) => dayOf(a.start));
    if (starts.length) return Math.min(...starts);
    return meta.statusDate ? dayOf(meta.statusDate) + 1 : ORIGIN;
  }

  function network(m) {
    const cal = calendar(m.calendar), acts = m.activities, byId = new Map(acts.map((a) => [a.id, a]));
    const status = (m.meta || {}).statusDate;
    const net = { cal, acts, byId, order: topological(acts, byId), p: cal.after(projectStart(m)),
      s: status ? cal.before(dayOf(status)) + 1 : null, es: new Map(), ef: new Map(), lf: new Map(), drivers: new Map() };
    /* a milestone tied to the start of an activity is reached on that day, not the day before */
    net.off = (kind, pred, succ) => (kind === "SS" && !succ.duration && byId.get(pred).duration ? 1 : 0);
    return net;
  }

  function bounds(net, a) {
    return linksOf(a, net.byId).map(({ pred, kind, lag }) => [pred,
      kind === "SS" ? net.es.get(pred) + lag + net.off(kind, pred, a)
        : net.ef.get(pred) + lag - (kind === "FF" ? a.duration : 0)]);
  }
  const planned = (net, a) => Math.max(net.p, ...bounds(net, a).map((b) => b[1]));
  const finishPoint = (net, iso) => net.cal.before(dayOf(iso)) + 1;

  function done(net, a) {
    const d = a.duration;
    if (!d) {
      const date = a.finish || a.start, point = date ? finishPoint(net, date) : planned(net, a);
      return [point, point];
    }
    let es = a.start ? net.cal.after(dayOf(a.start)) : null;
    const ef = a.finish ? finishPoint(net, a.finish) : null;
    if (es === null) es = ef !== null ? ef - d : planned(net, a);
    return [es, ef !== null ? ef : es + d];
  }

  /* the start of an activity in progress is a fact: an SS tie from it neither limits it nor drives from it */
  const running = (a) => a.progress > 0 && a.progress < 100;
  const fixed = (net, l) => l.kind === "SS" && running(net.byId.get(l.pred));

  function started(net, a) {
    const d = a.duration, es = a.start ? net.cal.after(dayOf(a.start)) : planned(net, a);
    const remaining = Math.ceil((d * (100 - a.progress)) / 100);
    const ties = linksOf(a, net.byId).filter((l) => l.kind === "FF").map((l) => [l.pred, net.ef.get(l.pred) + l.lag]);
    const ef = Math.max(net.s === null ? es + d : Math.max(es, net.s) + remaining, ...ties.map((t) => t[1]));
    net.drivers.set(a.id, new Set(ties.filter((t) => t[1] === ef).map((t) => t[0])));
    return [es, ef];
  }

  function waiting(net, a) {
    const milestone = a.duration ? 0 : 1;
    let es = planned(net, a);
    if (a.start) es = Math.max(es, net.cal.after(dayOf(a.start)) + milestone);
    if (net.s !== null) es = Math.max(es, net.s + milestone);
    net.drivers.set(a.id, new Set(bounds(net, a).filter((b, i) => b[1] === es && !fixed(net, linksOf(a, net.byId)[i])).map((b) => b[0])));
    return [es, es + a.duration];
  }

  function forward(net) {
    net.order.forEach((a) => {
      const p = a.progress || 0, [es, ef] = (p === 100 ? done : p ? started : waiting)(net, a);
      net.es.set(a.id, es);
      net.ef.set(a.id, ef);
    });
  }

  /* a milestone on the first day of the plan is dated on its own point, not the day before it */
  const onFirstDay = (net, a) => !a.duration && net.ef.get(a.id) <= net.p;
  const deadline = (net, a) => (a.deadline && a.progress !== 100 ? finishPoint(net, a.deadline) - (onFirstDay(net, a) ? 1 : 0) : null);

  function backward(net) {
    const end = Math.max(...net.ef.values()), succ = new Map(net.acts.map((a) => [a.id, []]));
    net.acts.forEach((b) => linksOf(b, net.byId).forEach((l) => succ.get(l.pred).push([b, l])));
    for (let i = net.order.length - 1; i >= 0; i--) {
      const a = net.order[i], id = a.id;
      if (a.progress === 100) { net.lf.set(id, net.ef.get(id)); continue; }
      const span = net.ef.get(id) - net.es.get(id), found = [end];
      succ.get(id).forEach(([b, l]) => {
        const p = b.progress || 0;
        if (p === 100 || (p && l.kind !== "FF") || (l.kind === "SS" && running(a))) return;
        const lf = net.lf.get(b.id), ls = lf - (net.ef.get(b.id) - net.es.get(b.id));
        if (l.kind === "SS") found.push(ls - net.off(l.kind, id, b) - l.lag + span);
        else found.push((l.kind === "FF" ? lf : ls) - l.lag);
      });
      const limit = deadline(net, a);
      if (limit !== null) found.push(limit);
      net.lf.set(id, Math.min(...found));
    }
  }

  function row(net, a) {
    const id = a.id, p = a.progress || 0, es = net.es.get(id), ef = net.ef.get(id), lf = net.lf.get(id), ls = lf - (ef - es);
    const at = (i) => isoOf(net.cal.day(i)), point = (t) => at(onFirstDay(net, a) && t <= net.p ? t : t - 1);
    let start = a.duration ? at(es) : point(es), finish = a.duration ? at(ef - 1) : start;
    if (p) start = a.start || start;
    if (p === 100) { finish = a.finish || finish; if (!a.duration) start = finish; }
    const float = p === 100 ? null : lf - ef, limit = deadline(net, a);
    return { es: start, ef: finish, ls: p ? null : a.duration ? at(ls) : point(lf),
      lf: p === 100 ? null : a.duration ? at(lf - 1) : point(lf), float,
      critical: float !== null && float <= 0, missed: limit === null ? 0 : Math.max(0, ef - limit) };
  }

  /* chains of critical activities through the dependencies that drive their dates */
  function paths(net, rows) {
    const critical = net.acts.filter((a) => rows.get(a.id).critical).map((a) => a.id);
    const nexts = new Map(critical.map((id) => [id, []])), targets = new Set();
    critical.forEach((id) => (net.drivers.get(id) || []).forEach((pred) => {
      if (nexts.has(pred)) { nexts.get(pred).push(id); targets.add(id); }
    }));
    const out = [], stack = critical.filter((id) => !targets.has(id)).reverse().map((id) => [id]);
    while (stack.length && out.length <= MAX_PATHS) {
      const path = stack.pop(), next = nexts.get(path[path.length - 1]);
      if (!next.length) out.push(path);
      for (let i = next.length - 1; i >= 0; i--) stack.push(path.concat(next[i]));
    }
    return { paths: out.slice(0, MAX_PATHS), truncated: out.length > MAX_PATHS };
  }

  /* {rows: Map id -> {es, ef, ls, lf, float, critical, missed}, drivers, finish, paths, truncated, cal} */
  function schedule(m) {
    const net = network(m);
    forward(net);
    backward(net);
    const rows = new Map(net.acts.filter((a) => net.es.has(a.id)).map((a) => [a.id, row(net, a)]));
    const finish = [...rows.values()].reduce((x, r) => (r.ef > x ? r.ef : x), "");
    return Object.assign({ rows, finish, cal: net.cal, drivers: net.drivers }, paths(net, rows));
  }

  /* Map id -> finish variance in working days against the baseline, positive when later */
  function variance(run, baseline) {
    const dates = (baseline && baseline.dates) || {}, out = new Map();
    run.rows.forEach((r, id) => {
      if (Object.prototype.hasOwnProperty.call(dates, id)) out.set(id, run.cal.between(dates[id].finish, r.ef));
    });
    return out;
  }

  window.SCH = Object.assign(window.SCH || {}, { schedule, variance, calendar, dayOf, isoOf });
})();
