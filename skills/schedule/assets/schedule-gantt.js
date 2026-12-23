/* schedule-gantt.js: the Gantt view. A names column that stays while the time scrolls, a time scale that
   stays while the rows scroll, and one SVG of bars, milestones, baseline and dependencies, drawn with the
   shared roles (bar, group, node, connector, mark). */
(function () {
  "use strict";
  const A = window.Artifact, SCH = window.SCH, esc = (s) => A.esc(s), t = (k, v) => A.t(k, v);
  const GEO = { rowHeight: 30, middle: 13, half: 6, tip: 7 };
  const PPD = { days: 24, weeks: 6, months: 2.4 };
  const scaleFor = (days) => (days <= 70 ? "days" : days <= 420 ? "weeks" : "months");

  /* the rows: a row per phase, in the model's order, then its activities; those of no phase last */
  function rowsOf(d, criticalOnly) {
    const acts = d.acts.filter((a) => !criticalOnly || d.rows.get(a.id).critical);
    const known = new Set(d.phases.map((p) => p.id)), out = [];
    d.phases.forEach((p, i) => {
      const mine = acts.filter((a) => a.phase === p.id);
      if (!mine.length) return;
      out.push({ phase: p, group: i + 1, acts: mine });
      mine.forEach((a) => out.push({ act: a, group: i + 1 }));
    });
    const loose = acts.filter((a) => !known.has(a.phase));
    if (loose.length && d.phases.length) out.push({ phase: { id: "", name: t("noPhase") }, group: "neutral", acts: loose });
    loose.forEach((a) => out.push({ act: a, group: d.phases.length ? "neutral" : null }));
    return out;
  }

  /* where every bar stands: dates as day numbers, x in pixels */
  function layout(d, st) {
    const dates = [];
    d.rows.forEach((r) => dates.push(r.es, r.ef));
    d.acts.forEach((a) => a.deadline && dates.push(a.deadline));
    const base = (d.baseline && d.baseline.dates) || {};
    Object.keys(base).forEach((k) => dates.push(base[k].start, base[k].finish));
    if (d.meta.statusDate) dates.push(d.meta.statusDate);
    dates.sort();
    const from = SCH.dayOf(dates[0]), to = SCH.dayOf(dates[dates.length - 1]);
    const scale = st.scale || scaleFor(to - from), ppd = PPD[scale];
    const first = from - Math.ceil(24 / ppd), last = to + Math.ceil(40 / ppd); /* room for a line beside the first and the last bar */
    const x = (n) => Math.round((n - first) * ppd * 10) / 10;
    const span = (start, finish, milestone) => {
      if (!milestone) return { x1: x(SCH.dayOf(start)), x2: x(SCH.dayOf(finish) + 1), milestone };
      const c = x(SCH.dayOf(finish) + 1);
      return { x1: c - GEO.tip, x2: c + GEO.tip, milestone };
    };
    const rows = rowsOf(d, st.critical), bars = new Map();
    rows.forEach((row, i) => {
      if (row.phase) {
        const es = row.acts.map((a) => d.rows.get(a.id).es).sort()[0], ef = row.acts.map((a) => d.rows.get(a.id).ef).sort().pop();
        row.bar = Object.assign(span(es, ef, false), { row: i });
        return;
      }
      const a = row.act, r = d.rows.get(a.id), bar = Object.assign(span(r.es, r.ef, !a.duration), { row: i });
      row.bar = bar;
      if (st.baseline && Object.prototype.hasOwnProperty.call(base, a.id)) row.base = span(base[a.id].start, base[a.id].finish, !a.duration);
      bars.set(a.id, bar);
    });
    return { first, last, scale, ppd, x, rows, bars, width: x(last), height: rows.length * GEO.rowHeight + 4 };
  }

  /* the dependencies between the rows shown: {from, to, points, mark}, the critical ones last to be drawn on top */
  function links(d, l, shown) {
    const ties = [];
    if (!shown) return [];
    d.acts.forEach((a) => (a.predecessors || []).forEach((p) => {
      const from = l.bars.get(p.id), to = l.bars.get(a.id);
      if (!from || !to) return;
      const driving = d.run.drivers.get(a.id);
      const mark = !!driving && driving.has(p.id) && d.rows.get(a.id).critical && d.rows.get(p.id).critical;
      ties.push({ fromId: p.id, toId: a.id, from, to, type: p.type || "FS", mark });
    }));
    const points = SCH.routes(ties, GEO);
    return ties.map((x, i) => ({ from: x.fromId, to: x.toId, mark: x.mark, points: points[i] })).sort((p, q) => p.mark - q.mark);
  }

  const svg = (cls, w, h, body) => `<svg class="${cls}" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`;
  const rect = (cls, x, y, w, h, extra) => `<rect class="${cls}" x="${x}" y="${y}" width="${Math.max(1, w)}" height="${h}"${extra || ""}></rect>`;
  const month = (n, parts) => new Date(n * 86400000).toLocaleDateString(A.lang, Object.assign({ timeZone: "UTC" }, parts));

  function axis(l) {
    let top = "", low = "", grid = "", prevMonth = "", labelEnd = -1;
    for (let n = l.first; n <= l.last; n++) {
      const iso = SCH.isoOf(n), x = l.x(n), monday = new Date(n * 86400000).getUTCDay() === 1;
      if (iso.slice(0, 7) !== prevMonth) {
        prevMonth = iso.slice(0, 7);
        const label = l.scale === "months" ? month(n, { month: "short" }) : month(n, { month: "short", year: "numeric" });
        const sliver = n === l.first && SCH.isoOf(n + 14).slice(0, 7) !== prevMonth; /* no room for the name of a month cut short */
        if (l.scale === "months") { low += sliver ? "" : `<text class="sch-tick" x="${x + 4}" y="31">${label}</text>`; grid += `<line class="sch-grid" x1="${x}" x2="${x}" y1="0" y2="${l.height}"></line>`; }
        if (l.scale === "months" ? iso.slice(5, 7) === "01" || n === l.first : x >= labelEnd) {
          top += `<text class="sch-tick" x="${x + 4}" y="14">${esc(l.scale === "months" ? iso.slice(0, 4) : label)}</text>`;
          labelEnd = x + 64;
        }
      }
      if (l.scale === "days" || (l.scale === "weeks" && monday)) {
        low += `<text class="sch-tick" x="${x + 4}" y="31">${Number(iso.slice(8))}</text>`;
        grid += `<line class="sch-grid" x1="${x}" x2="${x}" y1="0" y2="${l.height}"></line>`;
      }
    }
    return { labels: top + low, grid };
  }

  function daysOff(d, l) {
    if (l.scale === "months") return "";
    let out = "", from = null;
    for (let n = l.first; n <= l.last + 1; n++) {
      const off = n <= l.last && !d.run.cal.isWorking(n);
      if (off && from === null) from = n;
      if (!off && from !== null) { out += rect("sch-off", l.x(from), 0, l.x(n) - l.x(from), l.height); from = null; }
    }
    return out;
  }

  const diamond = (cls, cx, cy, h) => `<polygon class="${cls}" points="${cx},${cy - h} ${cx + h},${cy} ${cx},${cy + h} ${cx - h},${cy}"></polygon>`;

  function bar(d, l, row, top) {
    const a = row.act, r = d.rows.get(a.id), b = row.bar, cy = top + GEO.middle, crit = r.critical ? " critical" : "";
    const rx = ` rx="${Math.min(A.px("--radius"), 7)}"`; /* the schedule bar's corners */
    const hit = `<rect class="sch-hit" x="0" y="${top}" width="100%" height="${GEO.rowHeight}"></rect>`;
    let out = "";
    if (b.milestone) {
      const cx = (b.x1 + b.x2) / 2;
      if (row.base) out += diamond("sch-base", (row.base.x1 + row.base.x2) / 2, cy, GEO.tip);
      out += diamond(`node sch-mile${a.progress === 100 ? " done" : ""}`, cx, cy, GEO.tip);
      if (crit) out += diamond("sch-crit", cx, cy, GEO.tip + 2.5);
    } else {
      const w = b.x2 - b.x1;
      if (row.base) out += rect("sch-base", row.base.x1, top + 22, row.base.x2 - row.base.x1, 4);
      out += rect("bar", b.x1, cy - GEO.half, w, GEO.half * 2, rx);
      /* work done is work up to the status date: the share of the bar only where there is none */
      const upTo = a.progress < 100 && d.meta.statusDate ? Math.min(b.x2, l.x(SCH.dayOf(d.meta.statusDate) + 1)) - b.x1 : (w * a.progress) / 100;
      if (a.progress && upTo > 0) out += rect("bar-done", b.x1, cy - GEO.half, upTo, GEO.half * 2, rx);
      if (crit) out += rect("sch-crit", b.x1 - 2, cy - GEO.half - 2, w + 4, GEO.half * 2 + 4, rx);
    }
    const group = row.group ? A.groupClass(row.group) : "";
    return `<g class="sch-act ${group}" data-pick="activity:${esc(a.id)}">${hit}${out}` +
      `<title>${esc(a.name)}: ${esc(SCH.fmt(r.es))} – ${esc(SCH.fmt(r.ef))}${r.critical ? " · " + esc(t("critical")) : ""}</title></g>`;
  }

  /* dependencies first: bars, milestones and their baselines are drawn over the lines that pass their rows */
  function chart(d, l, st, gridLines) {
    let body = daysOff(d, l) + gridLines;
    const paths = links(d, l, st.deps), hops = A.hops(paths.map((p) => p.points));
    body += paths.map((p, i) => {
      const g = A.edgePath(p.points, { head: true, mark: p.mark, hops: hops[i] });
      g.setAttribute("data-from", p.from);
      g.setAttribute("data-to", p.to);
      return g.outerHTML;
    }).join("");
    l.rows.forEach((row, i) => {
      const top = i * GEO.rowHeight;
      if (row.phase) {
        body += `<g class="${A.groupClass(row.group)}">${rect("bar-done", row.bar.x1, top + 10, row.bar.x2 - row.bar.x1, 6)}</g>`;
      } else body += bar(d, l, row, top);
    });
    if (d.meta.statusDate) {
      const x = l.x(SCH.dayOf(d.meta.statusDate) + 1);
      body += `<line class="sch-today" x1="${x}" x2="${x}" y1="0" y2="${l.height}"></line>`;
    }
    return svg("sch-chart", l.width, l.height, body);
  }

  /* the state's own mark: done, late (a deadline, or due and not done), behind the baseline, in progress */
  function state(d, a) {
    const r = d.rows.get(a.id);
    if (a.progress === 100) return "done";
    if (r.missed || d.findings.some((f) => f.kind === "overdue" && f.id === a.id)) return "late";
    if (d.variance.get(a.id) > 0) return "risk";
    return a.progress ? "active" : "todo";
  }
  const mark = (s) => `<svg class="status-mark" width="11" height="11" viewBox="0 0 11 11" role="img" aria-label="${esc(t("st_" + s))}">${A.statusMark(s, 5.5, 5.5).outerHTML}<title>${esc(t("st_" + s))}</title></svg>`;
  const critTag = () => `<span class="sch-tag" title="${esc(t("critical"))}">${esc(t("critical"))}</span>`;

  function names(d, l) {
    return l.rows.map((row) => {
      if (row.phase) return `<div class="sch-name phase ${A.groupClass(row.group)}"><span>${esc(row.phase.name)}</span></div>`;
      const a = row.act, r = d.rows.get(a.id);
      return `<div class="sch-name" data-pick="activity:${esc(a.id)}" tabindex="0" title="${esc(a.name)}">${mark(state(d, a))}<span class="sch-label">${esc(a.name)}</span>` +
        `${r.critical ? critTag() : ""}<span class="sch-dur data">${a.duration ? esc(t("dShort", { n: a.duration })) : "◇"}</span></div>`;
    }).join("");
  }

  function view(d, st) {
    const l = layout(d, st), ax = axis(l);
    st.drawn = { scale: l.scale, today: d.meta.statusDate ? l.x(SCH.dayOf(d.meta.statusDate)) : 0 };
    if (!l.rows.length) return `<p class="muted">${esc(t("noCritical"))}</p>`;
    return `<div class="sch-view"><div class="sch-gantt"><div class="sch-head"><div class="sch-corner">${esc(t("activity"))}</div>${svg("sch-axis", l.width, 40, ax.labels)}</div>` +
      `<div class="sch-body"><div class="sch-names">${names(d, l)}</div>${chart(d, l, st, ax.grid)}</div></div>${SCH.legend(d, st)}</div>`;
  }

  Object.assign(SCH, { GEO, layout, links, ganttView: view, stateOf: state, mark, critTag });
})();
