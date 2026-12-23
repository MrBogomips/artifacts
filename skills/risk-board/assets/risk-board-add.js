/* risk-board-add.js: risks added and removed on the page: the strip's buttons, a double click on an empty
   part of a matrix cell or Enter on a focused one, Delete on a focused mark or row and the card's button.
   Nothing is asked before removing: the strip says what went, with an Undo for that change, which gives the
   risk back as it was. RBA(st), st being the filters, returns line() and buttons() for the strip and
   settle(), called when the page has been drawn. It is read before the files it uses: nothing of theirs is
   taken at load. */
(function () {
  "use strict";
  const A = window.Artifact, esc = A.esc, t = (k, v) => A.t(k, v);

  window.RBA = function (st) {
    let said = "", gone = null, saved = null, live = null;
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
      A.redraw();
    }

    /* the message and its Undo. After a Save the model saved no longer holds what was removed */
    function line() {
      if (saved && saved !== A.base && gone) { gone = null; said = t("savedSaid"); }
      saved = A.base;
      if (gone && risk(gone.id)) { gone = null; said = ""; } /* undone in the list of changes */
      if (!said) return "";
      return `<span class="rk-say" id="rk-say" title="${esc(said)}">${esc(said)}</span>` +
        (gone && !A.board.locked() ? `<button type="button" class="tool" id="rk-undo">${esc(t("Undo"))}</button>` : "");
    }

    function buttons() {
      const button = (type) => `<button type="button" class="tool" data-add="${type}"${off()}>+ ${esc(t("ty_" + type))}</button>`;
      return `<span class="rk-add" role="group" aria-label="${esc(t("add"))}">${button("threat")}${button("opportunity")}</span>`;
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
      fresh = "risk:" + id;
      tell(t("addedSaid", { name: named(Object.assign({ id }, values)) }));
    }

    function remove(key, byKeys) {
      if (A.board.locked()) return;
      const r = risk(key.slice(5)), before = A.edit.current()[key] || {};
      if (!r || !A.edit.remove(key)) return tell(A.edit.refused());
      gone = { key, id: r.id, name: named(r), before };
      focus = byKeys ? "rk-undo" : null;
      tell(t("removedSaid", { name: gone.name }));
    }

    function undo() {
      const back = gone;
      if (!back || A.board.locked() || saved !== A.base || risk(back.id)) return;
      if (!A.edit.change({ [back.key]: back.before })) return tell(A.edit.refused());
      gone = null;
      tell(t("backSaid", { name: back.name }));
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
      else remove(button.getAttribute("data-rk-remove"), false);
    });
    document.addEventListener("keydown", (ev) => {
      const el = ev.target;
      if (!el.matches || ev.repeat || ev.altKey) return;
      if ((ev.ctrlKey || ev.metaKey) && !ev.shiftKey && ev.key.toLowerCase() === "z") {
        if (gone && !el.closest("input, textarea, select")) { ev.preventDefault(); undo(); }
      } else if (ev.ctrlKey || ev.metaKey) return;
      else if (ev.key === "Enter" && el.matches(".rk-cell")) { ev.preventDefault(); addOn(el.dataset.cell); }
      /* only with the focus on a mark or a row of a view: never in a field or in the lists of the panel */
      else if ((ev.key === "Delete" || ev.key === "Backspace") && el.matches('#drawing [data-pick^="risk:"]')) {
        ev.preventDefault();
        remove(el.getAttribute("data-pick"), true);
      }
    });
    /* a new statement is still the placeholder: coming to it selects it, as Tab does in a line of text */
    document.addEventListener("focusin", (ev) => {
      const el = ev.target;
      if (el.dataset && el.dataset.field === "risk" && [t("newThreat"), t("newOpportunity")].includes(el.value)) el.select();
    });

    function settle() {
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

    return { line, buttons, settle };
  };
})();
