/* agile-board-views2.js: the Progress and Allocation views (loaded after agile-board-views.js). */
(function () {
  "use strict";
  const A = window.Artifact, AB = window.AB, V = window.ABV, esc = A.esc, t = A.t, num = AB.num;

  /* Burn-up: cumulative capacity, planned and completed work at each sprint end, against the scope. */
  function burnup(m) {
    const totals = AB.sprintTotals(m);
    const today = m.meta.today;
    let cap = 0, plan = 0, done = 0, capKnown = true;
    const pts = [{ cap: 0, plan: 0, done: 0, label: "" }];
    totals.forEach(({ sprint: s, load, cap: c }) => {
      if (c == null) capKnown = false; else cap += c;
      plan += load;
      done += m.items.filter((it) => it.sprint === s.id && it.status === "done").reduce((a, it) => a + AB.est(it), 0);
      pts.push({ cap, plan, done: !today || s.start <= today ? done : null, label: s.name });
    });
    const scope = m.items.reduce((a, it) => a + AB.est(it), 0);
    const W = 760, H = 280, L = 44, R = 48, T = 14, B = 34;
    const max = Math.max(scope, capKnown ? cap : 0, plan, 1) * 1.08;
    const x = (i) => L + (i * (W - L - R)) / (pts.length - 1);
    const y = (v) => T + (H - T - B) * (1 - v / max);
    const line = (key, cls) => {
      const p = pts.map((d, i) => (d[key] == null ? null : `${x(i).toFixed(1)},${y(d[key]).toFixed(1)}`)).filter(Boolean);
      return p.length > 1 ? `<polyline class="${cls}" points="${p.join(" ")}"/>` : "";
    };
    const raw = max / 4, mag = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / mag;
    const step = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * mag;
    let grid = "";
    for (let v = 0; v <= max; v += step) grid += `<line class="g" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text class="ax" x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${num(v)}</text>`;
    const labels = pts.map((d, i) => (i ? `<text class="ax" x="${x(i)}" y="${H - 12}" text-anchor="middle">${esc(d.label)}</text>` : "")).join("");
    const last = pts.filter((d) => d.done != null).length - 1;
    const endDot = last > 0 ? `<circle class="dot" cx="${x(last)}" cy="${y(pts[last].done)}" r="4"/>` : "";
    return `<svg class="ab-burn" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(t("burnup"))}">${grid}` +
      `<line class="scope" x1="${L}" x2="${W - R}" y1="${y(scope)}" y2="${y(scope)}"/>` +
      `${capKnown ? line("cap", "cap") : ""}${line("plan", "plan")}${line("done", "done")}${endDot}${labels}</svg>` +
      `<div class="ab-legend"><span><i class="scope"></i>${esc(t("scope"))} (${num(scope)})</span>` +
      `${capKnown ? `<span><i class="cap"></i>${esc(t("capCum"))}</span>` : ""}<span><i class="plan"></i>${esc(t("planCum"))}</span>` +
      `<span><i class="done"></i>${esc(t("doneCum"))}</span></div>`;
  }

  function releaseCard(m, f, inCard) {
    const verdict = f.fits ? `<b>\u2713 ${esc(t("fits"))}</b>` : `<b>\u2717 ${esc(t("notFits"))}</b>`;
    const why = [];
    if (f.cap != null && f.p.est > f.cap) why.push(t("whyCap", { est: num(f.p.est), cap: num(f.cap), u: V.unit() }));
    const beyond = f.late.filter((it) => it._beyond).length;
    if (f.late.length - beyond) why.push(t("whyLate", { n: f.late.length - beyond }));
    if (beyond) why.push(t("whyBeyond", { n: beyond }));
    if (f.unplanned.length) why.push(t("whyUnplanned", { n: f.unplanned.length }));
    if (f.p.missing) why.push(t("whyMissing", { n: f.p.missing }));
    return `<div class="ab-rel v-node" style="--c:var(--${f.fits ? "status-done" : "status-late"})"${inCard ? "" : ` data-pick="release:${esc(f.rel.id)}" tabindex="0"`}><div class="v-band">${esc(f.rel.name)}${f.rel.date ? ` \u00b7 ${AB.fmtDate(f.rel.date)}` : ""}</div><div class="ab-rel-body">` +
      `<div class="muted">${esc(f.rel.desc || "")}</div><p>${verdict}</p><ul>${why.map((w) => `<li>${esc(w)}</li>`).join("")}</ul>` +
      `<div class="muted data">${f.p.done}/${f.p.count} ${esc(t("itemsDone"))} \u00b7 ${num(f.p.estDone)}/${num(f.p.est)} ${V.unit()}</div>` +
      `<div class="meter"><i style="width:${Math.round(f.p.pct * 100)}%"></i></div></div></div>`;
  }

  function progressView(m) {
    const rels = (m.releases || []).map((r) => releaseCard(m, AB.releaseFit(m, r))).join("");
    return `${rels ? `<div class="ab-rels">${rels}</div>` : ""}<div class="ab-panel"><h2>${esc(t("burnup"))}</h2><div class="scroll">${burnup(m)}</div></div>`;
  }

  /* persons x sprints: load against capacity and the items themselves, plus what is outside sprints */
  function peopleView(m, ix, st) {
    const L = AB.loads(m);
    const cols = m.sprints.concat([{ id: "", name: t("backlog") }]);
    const head = `<thead><tr><th>${esc(t("person"))}</th>${cols.map((s) => `<th>${esc(s.name)}${s.id ? `<div class="muted data">${AB.fmtDate(s.start)} \u00b7 ${num(AB.sprintDays(s))} ${esc(t("days"))}</div>` : ""}</th>`).join("")}</tr></thead>`;
    const cell = (pid, s, cap) => {
      const inCell = (it) => (s.id && it._spans && it._spans.length ? it._spans.includes(s.id) : (it.sprint || "") === s.id);
      const its = m.items.filter((it) => inCell(it) && (it.assignee || "") === pid && V.match(it, ix, st));
      const load = s.id ? (L[pid] || {})[s.id] || 0 : its.reduce((a, it) => a + AB.est(it), 0);
      return `<td class="ab-cell">${s.id ? V.meter(load, cap) : (its.length ? `<div class="muted data">${num(load)} ${V.unit()}</div>` : "")}` +
        `${its.map((it) => V.chip(it, ix, s.id && it.sprint !== s.id)).join("")}</td>`;
    };
    const people = (m.people || []).filter((p) => !st.person || st.person === p.id);
    const rows = people.map((p) => `<tr><th class="ab-person" data-pick="person:${esc(p.id)}" tabindex="0">${esc(p.name)}<div class="muted">${esc(p.role || "")}${p.availability != null && p.availability !== 1 ? ` \u00b7 ${Math.round(p.availability * 100)}%` : ""}</div></th>` +
      cols.map((s) => cell(p.id, s, s.id ? AB.capacity(m, p, s) : null)).join("") + "</tr>").join("");
    const none = (!st.person || st.person === "_none") ? `<tr><th class="ab-person">${esc(t("unassigned"))}</th>${cols.map((s) => cell("", s, null)).join("")}</tr>` : "";
    return `<div class="ab-panel scroll"><table class="details wrap ab-alloc">${head}<tbody>${rows}${none}</tbody></table></div>` +
      `<p class="muted">${esc(t("allocNote", { n: m.items.filter((it) => !it.sprint).length }))}</p>`;
  }

  window.ABV = Object.assign(window.ABV, { progressView, peopleView, releaseCard });
})();
