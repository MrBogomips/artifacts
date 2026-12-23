/* The status report: three views (summary, detail, sources), read only. Registers the views, takes a
   finding to its element and prepares the page for print. */
(function () {
  "use strict";
  const A = window.Artifact, SR = window.SR, SRV = window.SRV, SRP = window.SRP, t = A.t;
  let pending = null;

  const view = (id, label) => ({ id, label: () => t(label), draw: (m) => SRV.draw(m, id) });

  A.views.register("status-report", {
    views: [view("summary", "Summary"), view("detail", "Detail"), view("sources", "Sources")],
    panels: [
      { id: "findings", label: (m) => { const n = SR.findings(m).length; return n ? t("To decide ({n})", { n }) : t("To decide"); }, draw: SRP.findingsTab },
      { id: "info", label: () => t("Info"), draw: SRP.infoTab }
    ],
    open: (m) => (SR.findings(m).length ? "findings" : null),
    pick: SRP.pick,
    label: SRP.label,
    hint: () => t("The report is read only. Pick any element to see its detail and, on a board, to comment on it.")
  });

  /* a finding, or a comment's Show, leads to its element: its view first, then the pick */
  function reveal() {
    if (!pending) return;
    const el = A.hl.info(pending);
    if (el && el.el) { A.reveal(el.el); pending = null; }
  }
  const pick = A.hl.pick;
  A.hl.pick = (key) => {
    const to = SRP.viewOf(key);
    pending = key;
    if (to && (location.hash.slice(1) || "summary") !== to) location.hash = to;
    pick(key);
    reveal();
  };
  /* views.js opens the card of a finding in the panel; its view has to follow */
  function follow(ev) {
    const row = ev.target.closest && ev.target.closest(".sr-findings li[data-pick]");
    if (row) A.hl.pick(row.getAttribute("data-pick"));
  }
  document.addEventListener("click", follow);
  document.addEventListener("keydown", (ev) => { if (ev.key === "Enter" || ev.key === " ") follow(ev); });
  A.on("drawn", reveal);

  /* Print is on a light ground, whatever the mode on screen or the board's neutral values: the theme's
     light values for as long as the print lasts, then what was there before. */
  let before = null;
  function toPrint() {
    if (before) return;
    const root = document.documentElement;
    before = { theme: root.getAttribute("data-theme"), style: root.getAttribute("style") };
    root.setAttribute("data-theme", "light");
    root.removeAttribute("style");
  }
  function fromPrint() {
    if (!before) return;
    const root = document.documentElement;
    const put = (name, value) => (value === null ? root.removeAttribute(name) : root.setAttribute(name, value));
    put("data-theme", before.theme);
    put("style", before.style);
    before = null;
  }
  window.addEventListener("beforeprint", toPrint);
  window.addEventListener("afterprint", fromPrint);
  const media = window.matchMedia && window.matchMedia("print");
  if (media && media.addEventListener) media.addEventListener("change", (ev) => (ev.matches ? toPrint() : fromPrint()));
})();
