/* roadmap-chart.js: the roadmap view. Lanes as rows with their names in a column that stays, a time axis
   that stays, and the bars and milestones placed on it. HTML, so that a bar can be taken by hand
   (roadmap-drag.js). The bar is the shared schedule bar, the diamond the milestone, the dashed line today. */
(function () {
  "use strict";
  const A = window.Artifact, RM = (window.RM = window.RM || {}), esc = (s) => A.esc(s), t = (k, v) => A.t(k, v);
  const LINE = 30, PAD = 6, CHAR = 6.4, MARGIN = 12, WIDE = 40; /* a bar this wide shows its handles at rest */ /* a line of bars; a character of a bar's name; the gap to a name beside */
  const SPAN = { year: 366, quarter: 92, month: 31 };
  /* by touch a handle is wider: a name beside its bar, and the next bar, keep clear of it */
  const coarse = () => window.matchMedia("(pointer: coarse)").matches;
  const READABLE = 1.1; /* pixels a day, below which a whole period in the width cannot be read */

  function scaleOf(days, width, zoom) {
    if (SPAN[zoom]) return Math.max(READABLE, width / SPAN[zoom]);
    return Math.max(READABLE, width / days); /* too narrow for the whole period: the view scrolls, and opens on today */
  }
  const nameWidth = (name) => name.length * CHAR + 30;

  /* the lines of one lane: its milestones on the first, then its bars, none over another or its name */
  function laneRow(d, lane, x, ppd, chart) {
    const marks = d.milestones.filter((m) => (m.lane || null) === (lane && lane.id));
    const spot = (m) => x(RM.dayOf(m.date)) + ppd / 2;
    const top = RM.stack(marks.map((m) => ({ id: m.id, start: spot(m) - 8, end: spot(m) + nameWidth(m.name) })));
    const bars = (lane ? d.items.filter((i) => i.lane === lane.id) : []).map((i) => {
      const left = x(RM.dayOf(i.start)), width = x(RM.dayOf(i.end) + 1) - left, inside = width >= nameWidth(i.name);
      const out = inside ? 0 : (coarse() ? 30 : 14) + nameWidth(i.name), gap = coarse() ? 22 : PAD;
      const before = !inside && left + width + out > chart && left >= out; /* no room after it: the name goes before */
      return { item: i, left, width, inside, before, start: left - gap - (before ? out : 0), end: left + width + gap + (before ? 0 : out) };
    });
    const under = RM.stack(bars.map((b) => ({ id: b.item.id, start: b.start, end: b.end })));
    bars.forEach((b) => { b.line = top.lines + under.line.get(b.item.id); });
    return { lane, bars, marks: marks.map((m) => ({ milestone: m, left: spot(m), line: top.line.get(m.id) })),
      height: Math.max(1, top.lines + under.lines) * LINE + PAD };
  }

  /* `width` is the room for the time, in pixels */
  function layout(d, st, width) {
    const { first, last } = d.period, days = last - first + 1, ppd = scaleOf(days, width - 2 * MARGIN, st.zoom);
    const x = (day) => MARGIN + Math.round((day - first) * ppd * 10) / 10; /* room for a handle at either end */
    const named = d.milestones.map((m) => x(RM.dayOf(m.date)) + ppd / 2 + nameWidth(m.name)); /* room for a milestone's name at the end */
    const rows = [], total = Math.max(width, x(last + 1) + MARGIN, ...named);
    if (d.milestones.some((m) => !m.lane)) rows.push(laneRow(d, null, x, ppd, total));
    d.lanes.forEach((l) => rows.push(laneRow(d, d.lane.get(l.id), x, ppd, total)));
    let top = 0;
    rows.forEach((r) => { r.top = top; top += r.height; });
    return { first, last, ppd, x, rows, width: total, height: top };
  }

  const month = (day, options) => new Date(day * 86400000).toLocaleDateString(A.lang === "en" ? "en-GB" : "it-IT", Object.assign({ timeZone: "UTC" }, options));

  /* quarters over months; months over weeks when a week is wide enough to carry its number */
  function axis(l) {
    const weeks = l.ppd >= 4;
    let labels = "", grid = "";
    const tick = (day, row, text) => `<span class="rm-tick r${row}" style="left:${l.x(day)}px">${esc(text)}</span>`;
    const rule = (day, cls) => `<i class="rm-rule${cls}" style="left:${l.x(day)}px"></i>`;
    for (let day = RM.floor(l.first, "month"); day <= l.last; day = RM.addUnits(day, 1, "month")) {
      const m = new Date(day * 86400000).getUTCMonth(), from = Math.max(day, l.first);
      if (day < l.first && !weeks) continue;
      if (day >= l.first) grid += rule(day, m % 3 ? "" : " strong");
      /* the name stays at the left edge of the view while its month is in it */
      if (weeks) labels += `<span class="rm-month" style="left:${l.x(from)}px;width:${l.x(RM.addUnits(day, 1, "month")) - l.x(from)}px">` +
        `<span class="rm-tick r1">${esc(month(day, { month: "short", year: "numeric" }))}</span></span>`;
      else {
        if (m % 3 === 0 || day === l.first) labels += tick(day, 1, `${t("q")}${Math.floor(m / 3) + 1} ${new Date(day * 86400000).getUTCFullYear()}`);
        if (l.ppd * 30 >= 28) labels += tick(day, 2, month(day, { month: "short" }));
      }
    }
    for (let day = RM.floor(l.first + 6, "week"); weeks && day <= l.last; day += 7) {
      labels += tick(day, 2, String(new Date(day * 86400000).getUTCDate()));
      grid += rule(day, " week");
    }
    return { labels, grid };
  }

  const STATE = { planned: "todo", active: "active", done: "done", risk: "risk", late: "late" };
  const mark = (status) => {
    const s = STATE[status] || "todo", word = t("st_" + (status || "planned"));
    return `<svg class="status-mark" width="11" height="11" viewBox="0 0 11 11" role="img" aria-label="${esc(word)}">${A.statusMark(s, 5.5, 5.5).outerHTML}</svg>`;
  };
  const range = (start, end) => `${A.date(start)} – ${A.date(end)}`;
  const about = (i) => `${i.name}, ${range(i.start, i.end)}, ${t("st_" + (i.status || "planned"))}`;

  /* a locked page has no handles */
  const grip = (end) => (A.board.locked() ? "" : `<span class="rm-grip ${end}" data-grip="${end}"></span>`);

  function bar(row, b) {
    const i = b.item, top = row.top + PAD / 2 + b.line * LINE;
    return `<div class="rm-item${b.width >= WIDE ? " wide" : ""} g-${row.lane.group}" data-pick="item:${esc(i.id)}" tabindex="0" role="button" aria-label="${esc(about(i))}" title="${esc(about(i))}"` +
      ` style="left:${b.left}px;top:${top}px;width:${b.width}px">${grip("start")}` +
      (b.inside ? `<span class="rm-label">${mark(i.status)}<span>${esc(i.name)}</span></span>`
        : `<span class="rm-label beside${b.before ? " before" : ""}">${mark(i.status)}<span>${esc(i.name)}</span></span>`) +
      `${grip("end")}</div>`;
  }

  function milestone(row, m) {
    const x = m.milestone, top = row.top + PAD / 2 + m.line * LINE, group = row.lane ? row.lane.group : "neutral";
    return `<div class="rm-mile g-${group}" data-pick="milestone:${esc(x.id)}" tabindex="0" role="button" aria-label="${esc(x.name + ", " + A.date(x.date))}"` +
      ` title="${esc(x.name + " · " + A.date(x.date))}" style="left:${m.left}px;top:${top}px"><i class="rm-diamond"></i><span>${esc(x.name)}</span></div>`;
  }

  function legend(d) {
    const key = (sign, label) => `<span class="status-line">${sign}${esc(label)}</span>`;
    return `<div class="rm-legend">${RM.STATUSES.map((s) => key(mark(s), t("st_" + s))).join("")}${key('<i class="rm-diamond g-neutral"></i>', t("milestone"))}` +
      `${d.meta.today ? key('<i class="rm-key-today"></i>', t("today")) : ""}</div>`;
  }

  function view(d, st, width) {
    const l = layout(d, st, width), ax = axis(l);
    st.layout = l;
    const names = l.rows.map((r) => `<div class="rm-name g-${r.lane ? r.lane.group : "neutral"}" style="height:${r.height}px"><span>${esc(r.lane ? r.lane.name : t("milestones"))}</span></div>`).join("");
    const lanes = l.rows.map((r) => `<div class="rm-lane" data-lane="${r.lane ? esc(r.lane.id) : ""}" style="top:${r.top}px;height:${r.height}px"></div>`).join("");
    const things = l.rows.map((r) => r.bars.map((b) => bar(r, b)).join("") + r.marks.map((m) => milestone(r, m)).join("")).join("");
    const today = d.meta.today ? `<i class="rm-today" style="left:${l.x(RM.dayOf(d.meta.today) + 1)}px" title="${esc(t("today") + " " + A.date(d.meta.today))}"></i>` : "";
    return `<div class="rm-view"><div class="rm${A.board.locked() ? " locked" : ""}"><div class="rm-head"><div class="rm-corner">${esc(t("lane"))}</div><div class="rm-axis" style="width:${l.width}px">${ax.labels}</div></div>` +
      `<div class="rm-body"><div class="rm-names">${names}</div><div class="rm-chart" style="width:${l.width}px;height:${l.height}px">${lanes}${ax.grid}${today}${things}</div></div></div>${d.items.length ? "" : `<p class="rm-empty">${esc(t("empty"))}</p>`}${legend(d)}</div>`;
  }

  Object.assign(RM, { LINE, PAD, MARGIN, layout, chartView: view, mark, range });
})();
