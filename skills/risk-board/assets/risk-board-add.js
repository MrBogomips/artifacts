/* risk-board-add.js: risks added and removed on the page (the strip's buttons, a double click on an empty
   part of a matrix cell or Enter on a focused one, Delete on a focused mark or row, the card's button), and
   the strip's Undo, which takes back the last change of any kind (shared/page/steps.js). Nothing is asked
   before removing. RBA(st), st being the filters, returns line() and buttons() for the strip, set() for a
   field of a card and settle(), called when the page has been drawn. It is read before the files it uses:
   nothing of theirs is taken at load. */
(function () {
  "use strict";
  const A = window.Artifact, esc = A.esc, t = (k, v) => A.t(k, v);

  window.RBA = function (st) {
    let said = "", live = null;
    let fresh = null, focus = null; /* a new risk to open on its title; a control to focus */
    const risk = (id) => A.model.risks.find((r) => r.id === id);
    const named = (r) => `${r.id} ${window.RBV.name(r)}`;
    const off = () => (A.board.locked() ? " disabled" : "");

    function tell(text) {
      if (!live) {
        live = document.createElement("div");
        live.className = "rk-live";
        live.setAttribute("role", "status");
        document.body.appendChild(live);
      }
      live.textContent = said = text;
      /* in place: the change itself draws the page, after the focus has moved when it was left by Tab */
      const line = document.getElementById("rk-say");
      if (line) line.textContent = line.title = text;
    }

    /* what happened last, or how to move a risk. After a Save the steps are of another model: they start again, and that is said */
    function line() {
      if (A.steps.rebase(A.base)) said = t("savedSaid");
      A.steps.prune(A.model);
      const how = A.view.view !== "matrix" || A.board.locked() || !A.model.risks.length ? "" : t(window.matchMedia("(pointer: coarse)").matches ? "howTouch" : "howDrag");
      const text = said || how;
      return `<span class="rk-say" id="rk-say" title="${esc(text)}">${esc(text)}</span>`;
    }

    function buttons() {
      const button = (type) => `<button type="button" class="tool" data-add="${type}"${off()}>+ ${esc(t("ty_" + type))}</button>`;
      const undoable = A.steps.count() && !A.board.locked() ? "" : " disabled";
      return `<span class="rk-add" role="group" aria-label="${esc(t("add"))}">${button("threat")}${button("opportunity")}</span>` +
        `<button type="button" class="tool" id="rk-undo" aria-label="${esc(t("Undo"))}" title="${esc(t("Undo"))}"${undoable}>` +
        `<span class="rk-wide">${esc(t("Undo"))}</span><span class="rk-narrow" aria-hidden="true">\u21b6</span></button>`;
    }

    /* the strip is drawn before a step is remembered: its button follows here */
    function sync() {
      const button = document.getElementById("rk-undo");
      if (button) button.disabled = !A.steps.count() || A.board.locked();
    }

    const changed = (said, r, fields) => t(said, { name: named(r), fields: fields.map((f) => t(f)).join(", ") });

    /* values of a risk, from its card or its place on the matrix: true when they were taken */
    function set(key, patch, arrows) {
      const was = risk(key.slice(5)), fields = Object.keys(patch).filter((f) => (was[f] ?? null) !== patch[f]);
      if (!A.steps.take(A.model, key, patch, (patches) => A.edit.change(patches), arrows)) return false;
      sync();
      tell(changed("changedSaid", risk(key.slice(5)), fields));
      return true;
    }

    /* a status filter or a search that would hide the new risk is cleared */
    function uncover(values) {
      if (st.status && st.status !== values.status) st.status = "";
      if (st.q && !window.RBV.match(A.model, Object.assign({ id: "" }, values), { category: "", owner: "", status: "", q: st.q })) st.q = "";
    }

    function add(type, at) {
      if (A.board.locked()) return;
      const name = t(type === "threat" ? "newThreat" : "newOpportunity");
      const values = Object.assign(window.RB.fresh(A.model, type, at, st), { title: name, risk: name });
      uncover(values);
      const id = A.edit.add("risk", values);
      if (!id) return tell(A.edit.refused());
      A.steps.record("risk:" + id, null, A.edit.current()["risk:" + id]);
      sync();
      fresh = "risk:" + id;
      tell(t("addedSaid", { name: named(Object.assign({ id }, values)) }));
    }

    function remove(key, byKeys) {
      if (A.board.locked()) return;
      const r = risk(key.slice(5)), before = A.edit.current()[key] || {};
      if (!r || !A.edit.remove(key)) return tell(A.edit.refused());
      A.steps.record(key, before, null);
      sync();
      focus = byKeys ? "rk-undo" : null;
      tell(t("removedSaid", { name: named(r) }));
    }

    /* the last change taken back: an addition goes, a removal comes back, a value is as it was */
    function undo() {
      if (A.board.locked()) return;
      if (A.steps.rebase(A.base)) return tell(t("savedSaid"));
      const before = A.model, key = A.steps.back(before, (patches) => A.edit.change(patches));
      sync();
      if (!key) return;
      const id = key.slice(5), was = before.risks.find((r) => r.id === id), now = risk(id);
      if (!now) tell(t("removedSaid", { name: named(was) }));
      else if (!was) tell(t("backSaid", { name: named(now) }));
      else tell(changed("undoneSaid", now, A.typeMeta.edits.risk.fields.filter((f) => was[f] !== now[f])));
    }

    /* the cell of an event that is on no mark, or null */
    function emptyCell(ev) {
      const cell = ev.target.closest && ev.target.closest(".rk-cell");
      return cell && !ev.target.closest(".rk-chip") ? cell.dataset.cell : null;
    }
    function addOn(cell) {
      const [type, p, i] = cell.split("|");
      add(type, { p: Number(p), i: Number(i) });
    }

    /* both clicks of a double click are on the same empty cell: the first one, on a mark, opens the panel
       and the matrix moves under the second */
    let first = null;
    document.addEventListener("click", (ev) => { if (ev.detail === 1) first = emptyCell(ev); }, true);
    document.addEventListener("dblclick", (ev) => {
      const cell = emptyCell(ev);
      if (cell && cell === first) addOn(cell);
    });
    document.addEventListener("click", (ev) => {
      const button = ev.target.closest && ev.target.closest("[data-add], [data-rk-remove], #rk-undo");
      if (!button || button.disabled) return;
      if (button.id === "rk-undo") undo();
      else if (button.dataset.add) add(button.dataset.add, null);
      else remove(button.getAttribute("data-rk-remove"), ev.detail === 0); /* 0: pressed by keyboard */
    });
    document.addEventListener("keydown", (ev) => {
      const el = ev.target;
      if (!el.matches || ev.repeat || ev.altKey) return;
      if ((ev.ctrlKey || ev.metaKey) && !ev.shiftKey && ev.key.toLowerCase() === "z") {
        if (A.steps.count() && !el.closest("input, textarea, select")) { ev.preventDefault(); undo(); }
      } else if (ev.ctrlKey || ev.metaKey) return;
      else if (ev.key === "Enter" && el.matches(".rk-cell")) { ev.preventDefault(); addOn(el.dataset.cell); }
      /* only with the focus on a mark or a row of a view: never in a field or in the lists of the panel */
      else if ((ev.key === "Delete" || ev.key === "Backspace") && el.matches('#drawing [data-pick^="risk:"]')) {
        ev.preventDefault();
        remove(el.getAttribute("data-pick"), true);
      }
    });
    /* before the list of changes undoes a risk (capture): its steps go with it */
    document.addEventListener("click", (ev) => {
      const button = ev.target.closest && ev.target.closest("[data-undo]");
      if (button && !button.disabled) { A.steps.forget(button.getAttribute("data-undo")); said = ""; }
    }, true);
    /* a new statement is still the placeholder: coming to it selects it, as Tab does in a line of text */
    document.addEventListener("focusin", (ev) => {
      const el = ev.target;
      if (el.dataset && el.dataset.field === "risk" && [t("newThreat"), t("newOpportunity")].includes(el.value)) el.select();
    });

    function settle() {
      sync();
      const button = focus && document.getElementById(focus);
      if (button) { button.focus(); focus = null; }
      if (!fresh) return;
      const el = document.querySelector(`#drawing [data-pick="${window.CSS.escape(fresh)}"]`);
      if (!el) return;
      A.hl.pick(fresh);
      fresh = null;
      el.scrollIntoView({ block: "nearest", inline: "nearest" });
      const title = document.getElementById("rk-f-title");
      if (title) { title.focus({ preventScroll: true }); title.select(); }
    }

    return { line, buttons, set, settle };
  };
})();
