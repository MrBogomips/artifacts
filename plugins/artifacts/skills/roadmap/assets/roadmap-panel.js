/* roadmap-panel.js: the card of the picked initiative or milestone, with the fields that set what a drag
   sets, and the words of the list of changes. */
(function () {
  "use strict";
  const A = window.Artifact, RM = (window.RM = window.RM || {}), esc = (s) => A.esc(s), t = (k, v) => A.t(k, v);

  const dl = (rows) => `<dl>${rows.filter(Boolean).map(([k, v]) => `<dt>${esc(k)}</dt><dd>${v}</dd>`).join("")}</dl>`;
  const off = () => (A.board.locked() ? " disabled" : "");
  const input = (type, field, v) => `<input class="field" type="${type}" id="rm-f-${field}" data-edit="${field}" aria-label="${esc(t(field))}" value="${esc(v)}"` +
    `${type === "date" ? ' min="1990-01-01" max="2199-12-31"' : ' maxlength="200"'}${off()}>`;
  const select = (field, options, cur) => `<select class="field" id="rm-f-${field}" data-edit="${field}" aria-label="${esc(t(field))}"${off()}>` +
    options.map(([v, text]) => `<option value="${esc(v)}"${v === cur ? " selected" : ""}>${esc(text)}</option>`).join("") + "</select>";
  const lanes = (d) => d.lanes.map((l) => [l.id, l.name]);

  const removal = (key) => `<p><button type="button" class="tool" id="rm-remove" data-rm-remove="${esc(key)}"${off()}>${esc(t("remove"))}</button></p>`;

  function card(key, d) {
    const id = key.slice(key.indexOf(":") + 1);
    if (key.startsWith("item:")) {
      const i = d.item.get(id);
      if (!i) return null;
      const status = i.status || "planned";
      return { kind: `${t("initiative")} · ${id}`, title: i.name, html: dl([
        [t("name"), input("text", "name", i.name)], [t("lane"), select("lane", lanes(d), i.lane)],
        [t("start"), input("date", "start", i.start)], [t("end"), input("date", "end", i.end)],
        [t("length"), esc(t("wk", { n: RM.weeks({ start: RM.dayOf(i.start), end: RM.dayOf(i.end) }) }))],
        [t("status"), `<span class="status-line">${RM.mark(status)}</span> ` + select("status", RM.STATUSES.map((s) => [s, t("st_" + s)]), status)],
        i.owner && [t("owner"), esc(i.owner)]]) + (i.desc ? `<div class="rm-desc">${esc(i.desc)}</div>` : "") + removal(key) };
    }
    const m = d.milestone.get(id);
    if (!m) return null;
    return { kind: `${t("milestone")} · ${id}`, title: m.name, html: dl([
      [t("name"), input("text", "name", m.name)], [t("lane"), select("lane", [["", t("wholePlan")]].concat(lanes(d)), m.lane || "")],
      [t("date"), input("date", "date", m.date)]]) + removal(key) };
  }

  function labels(now) {
    const named = (key) => {
      const d = now(), id = key.slice(key.indexOf(":") + 1);
      return (d && (key.startsWith("item:") ? d.item : d.milestone).get(id)) || null;
    };
    return { named,
      element: (key, x) => (x || named(key) || {}).name || key,
      field: (f) => t(f),
      value: (f, v) => {
        if (f === "lane") return v === null ? t("wholePlan") : (now().lane.get(v) || { name: v }).name;
        if (f === "status") return t("st_" + (v || "planned"));
        if (v === null) return "—";
        return f === "name" ? String(v) : A.date(v);
      } };
  }

  Object.assign(RM, { card, labels });
})();
