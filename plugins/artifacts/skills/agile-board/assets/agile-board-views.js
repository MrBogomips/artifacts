/* agile-board-views.js: the sprint and roadmap views and the pieces the others share. Each view takes
   (m, ix, st) and returns HTML; st holds the filters and whether the page can be edited. Filters narrow the
   cards and rows shown; loads, capacities and release fit always count the whole plan. The roles are the
   shared ones in HTML form (views.css): a sprint is a zone, a story a plain node, a type or a release a chip,
   a state a status mark, a figure the data face. */
(function () {
  "use strict";
  const A = window.Artifact, AB = window.AB, esc = A.esc, t = A.t, num = AB.num;

  function match(it, ix, st) {
    const e = ix.epics[it.epic];
    if (st.areas && e && e.area && !st.areas.has(e.area)) return false;
    if (st.release && it.release !== st.release) return false;
    if (st.person === "_none" ? !!it.assignee : st.person && it.assignee !== st.person) return false;
    if (!st.q) return true;
    return [it.id, it.title, it.reqs, e && e.title].join(" ").toLowerCase().includes(st.q);
  }
  /* the state's own shape (the status mark of the drawings) beside its name; a blocked item is the late state */
  const MARK = { todo: "todo", active: "active", done: "done", risk: "risk", blocked: "late" };
  const status = (s) => {
    const svg = A.el("svg", { "class": "status-mark", width: 11, height: 11, viewBox: "0 0 11 11", "aria-hidden": "true" }, [A.statusMark(MARK[s || "todo"], 5.5, 5.5)]);
    return `<span class="status-line">${svg.outerHTML}${esc(t("st_" + (s || "todo")))}</span>`;
  };
  const unit = () => t("u_" + (A.model.meta.unit || "gg"));
  const meter = (load, cap) => {
    if (cap == null) return `<div class="muted data">${num(load)} ${unit()}</div>`;
    const pct = cap > 0 ? Math.min(100, (load / cap) * 100) : (load > 0 ? 100 : 0);
    return `<div class="ab-load${load > cap ? " over" : ""}"><span class="data">${num(load)} / ${num(cap)} ${unit()}</span><div class="meter${load > cap ? " over" : ""}"><i style="width:${pct}%"></i></div></div>`;
  };

  const estLabel = (it) => (it.estimate == null ? "?" : (it._est && it._est.source === "rule" ? "\u2248" : "") + num(it.estimate));

  function card(it, ix, st) {
    const p = ix.people[it.assignee], tag = (text) => `<span class="tag">${esc(text)}</span>`;
    return `<div class="ab-card v-node${it._beyond ? " ungrouped" : ""}" data-pick="item:${esc(it.id)}" style="--c:${ix.color(ix.epics[it.epic])}"${st.edit() ? ' draggable="true"' : ""} tabindex="0">` +
      `<div class="ab-card-t">${esc(it.id)} ${esc(it.title)}</div><div class="ab-card-m">` +
      `${tag(t("ty_" + (it.type || "story")))}${status(it.status)}` +
      `<span class="data">${estLabel(it)} ${unit()}</span>${p ? `<span class="ab-who">${esc(p.name)}</span>` : ""}` +
      `${it.release ? tag((ix.releases[it.release] || {}).name || it.release) : ""}` +
      `${it.pinned && A.model.meta.planning === "auto" ? tag(t("plPinned")) : ""}</div></div>`;
  }

  /* compact card for the people grid */
  function chip(it, ix, continued) {
    return `<div class="ab-mini v-node${continued ? " ungrouped" : ""}" data-pick="item:${esc(it.id)}" style="--c:${ix.color(ix.epics[it.epic])}" tabindex="0" title="${esc(it.title)}">` +
      `${continued ? "\u21aa " : ""}<b>${esc(it.id)}</b> ${esc(it.title)} <span class="muted data">${estLabel(it)}</span></div>`;
  }

  /* load against capacity per person in a sprint; onlyOver: the ones over capacity */
  function teamRows(m, s, onlyOver) {
    const L = AB.loads(m);
    return (m.people || []).map((p) => {
      const load = (L[p.id] || {})[s.id] || 0, cap = AB.capacity(m, p, s), over = cap != null && load > cap + 0.01;
      if (onlyOver && !over) return "";
      return `<div class="ab-team" data-pick="person:${esc(p.id)}" tabindex="0"><span>${esc(p.name)}</span>${meter(load, cap)}</div>`;
    }).join("");
  }

  /* a sprint is a zone: its label over the cards of its stories, grouped by epic; the column outside the
     sprints is the zone of nothing grouped: neutral, with a dashed outline */
  function column(id, head, sub, metre, items, ix, st, note) {
    const groups = AB.dict();
    items.forEach((it) => (groups[it.epic] = groups[it.epic] || []).push(it));
    const body = Object.keys(groups).map((eid) => {
      const e = ix.epics[eid];
      return `<div class="ab-grp">${esc(e ? e.title : eid)} \u00b7 ${groups[eid].length}</div>` + groups[eid].map((it) => card(it, ix, st)).join("");
    }).join("");
    return `<section class="ab-col v-zone${id ? "" : " ungrouped"}" style="--c:var(--neutral)" data-drop="${esc(id)}"><h3 class="v-zone-label"${id ? ` data-pick="sprint:${esc(id)}" tabindex="0"` : ""}>${esc(head)} \u00b7 ${items.length}</h3><div class="muted">${sub}</div>${metre}` +
      `${body || `<div class="ab-empty">${esc(note || t("emptyCol"))}</div>`}</section>`;
  }

  function sprintView(m, ix, st) {
    const totals = AB.sprintTotals(m);
    const cols = totals.map(({ sprint: s, load, cap }) => column(s.id, s.name,
      `${AB.fmtDate(s.start)} \u2013 ${AB.fmtDate(s.end)} \u00b7 ${num(AB.sprintDays(s))} ${esc(t("days"))}${s.note ? " \u00b7 " + esc(s.note) : ""}`,
      meter(load, cap) + teamRows(m, s, true), m.items.filter((it) => it.sprint === s.id && match(it, ix, st)), ix, st));
    const back = m.items.filter((it) => !it.sprint && match(it, ix, st));
    cols.push(column("", t("backlog"), esc(m.meta.planning === "auto" ? t("backlogAuto") : t("backlogSub")), "", back, ix, st, t("emptyBacklog")));
    return `<div class="ab-cols" style="--n:${cols.length}">${cols.join("")}</div>`;
  }

  function itemRows(items, ix) {
    return items.map((it) => `<tr tabindex="0" data-pick="item:${esc(it.id)}"><td class="data">${esc(it.id)}</td><td>${esc(it.title)}</td><td>${esc(t("ty_" + (it.type || "story")))}</td>` +
      `<td>${status(it.status)}</td><td class="num data">${estLabel(it)}</td>` +
      `<td>${esc((ix.sprints[it.sprint] || {}).name || (it._beyond ? t("beyond") : "\u2014"))}</td><td>${esc((ix.people[it.assignee] || {}).name || "\u2014")}</td></tr>`).join("");
  }
  const itemHead = () => `<thead><tr><th></th><th>${esc(t("title"))}</th><th>${esc(t("type"))}</th><th>${esc(t("status"))}</th><th class="num">${esc(unit())}</th><th>${esc(t("sprint"))}</th><th>${esc(t("assignee"))}</th></tr></thead>`;

  /* the roadmap: the sprints along the top, a bar per epic from its first to its last sprint, the release
     dates and today as marks */
  function roadmapView(m, ix, st) {
    const tl = AB.timeline(m);
    const pos = (a, b) => `left:${(a * 100).toFixed(2)}%;width:${Math.max(0.6, (b - a) * 100).toFixed(2)}%`;
    const head = m.sprints.map((s) => `<div class="ab-tl-sprint" style="${pos(tl.at(s.start), tl.at(s.end, true))}">${esc(s.name)}</div>`).join("");
    const marks = (m.releases || []).filter((r) => r.date).map((r) => `<div class="ab-tl-mark rel${tl.at(r.date, true) > 0.9 ? " end" : ""}" style="left:${(tl.at(r.date, true) * 100).toFixed(2)}%"><span>${esc(r.name)} \u00b7 ${AB.fmtDate(r.date)}</span></div>`).join("") +
      (m.meta.today ? `<div class="ab-tl-mark today" style="left:${(tl.at(m.meta.today) * 100).toFixed(2)}%"><span>${esc(t("today"))}</span></div>` : "");
    const rows = m.epics.filter((e) => !(st.areas && e.area && !st.areas.has(e.area))).map((e) => {
      const its = m.items.filter((it) => it.epic === e.id && match(it, ix, st));
      const planned = its.filter((it) => it.sprint).map((it) => ix.sprints[it.sprint]);
      const p = AB.progress(its);
      let bar = `<span class="muted ab-tl-none">${esc(t("notPlanned"))}</span>`;
      if (planned.length) {
        const a = tl.at(planned.reduce((x, s) => (s.start < x ? s.start : x), planned[0].start));
        const b = tl.at(planned.reduce((x, s) => (s.end > x ? s.end : x), planned[0].end), true);
        bar = `<div class="ab-tl-bar" data-pick="epic:${esc(e.id)}" tabindex="0" style="${pos(a, b)};--c:${ix.color(e)}" title="${esc(e.title)}"><i style="width:${Math.round(p.pct * 100)}%"></i><span class="data">${p.done}/${p.count}</span></div>`;
      }
      const unpl = its.length - its.filter((it) => it.sprint).length;
      return `<div class="ab-tl-label" data-pick="epic:${esc(e.id)}" tabindex="0"><span class="ab-dot" style="--c:${ix.color(e)}"></span><b>${esc(e.title)}</b>${unpl ? `<span class="muted"> \u00b7 ${unpl} ${esc(t("unplannedShort"))}</span>` : ""}</div><div class="ab-tl-track">${bar}</div>`;
    }).join("");
    return `<div class="ab-panel scroll"><div class="ab-tl"><div></div><div class="ab-tl-track ab-tl-head">${head}</div>${rows}<div class="ab-tl-marks" aria-hidden="true">${marks}</div></div></div>`;
  }

  window.ABV = { match, card, chip, estLabel, meter, status, unit, teamRows, sprintView, roadmapView, itemRows, itemHead };
})();
