/* risk-board-drag.js: a risk moved to another cell of its matrix, by hand (the gesture is
   shared/page/drag.js) or with the arrows on a focused mark. While it is dragged a copy of the mark follows
   the pointer with the assessment it would take, and the cell under it is outlined; nothing changes until
   the drop. RBD(set): set(key, {probability, impact}, arrows) changes the risk, true when it was taken. */
(function () {
  "use strict";
  const A = window.Artifact, EDGE = 28;
  const ARROWS = { ArrowUp: ["probability", 1], ArrowDown: ["probability", -1], ArrowRight: ["impact", 1], ArrowLeft: ["impact", -1] };

  window.RBD = function (set) {
    const risk = (key) => A.model.risks.find((r) => "risk:" + r.id === key);

    /* the cell of the risk's own matrix under the pointer: the mark stands for its own cell */
    function cellAt(g) {
      const el = document.elementFromPoint(g.px, g.py), cell = el && el.closest(".rk-cell");
      return cell && cell.dataset.cell.startsWith(g.risk.type + "|") ? cell : null;
    }
    const valuesOf = (cell) => { const [, p, i] = cell.dataset.cell.split("|"); return { probability: Number(p), impact: Number(i) }; };

    function lift(g) {
      const rect = g.el.getBoundingClientRect(), copy = g.el.cloneNode(true);
      Object.assign(g, { risk: risk(g.key), dx: g.x - rect.left, dy: g.y - rect.top, matrix: g.el.closest(".rk-matrix"), cell: null });
      ["data-pick", "title"].forEach((name) => copy.removeAttribute(name));
      copy.classList.remove("is-picked");
      copy.tabIndex = -1;
      g.note = document.createElement("span");
      g.note.className = "rk-note";
      g.float = document.createElement("div");
      g.float.className = "rk-float";
      g.float.setAttribute("aria-hidden", "true");
      g.float.append(copy, g.note);
      document.body.appendChild(g.float);
      g.el.classList.add("is-dragged");
      g.matrix.classList.add("is-dragging");
    }

    function follow(g) {
      const cell = cellAt(g);
      if (g.cell && g.cell !== cell) g.cell.classList.remove("is-target");
      g.cell = cell;
      g.note.hidden = !cell;
      if (cell) {
        const v = valuesOf(cell);
        cell.classList.add("is-target");
        g.note.innerHTML = `${window.RBV.levelText(A.model, g.risk, v.probability * v.impact)} <span class="muted data">${v.probability} \u00d7 ${v.impact}</span>`;
      }
      const left = g.px - g.dx;
      g.float.style.cssText = `left:${left}px;top:${g.py - g.dy}px`;
      /* the copy stays under the pointer: near the right edge the note goes to its other side */
      g.float.classList.toggle("is-left", left + g.float.offsetWidth + g.note.offsetWidth + 14 > window.innerWidth);
    }

    function restore(g) {
      g.float.remove();
      if (g.cell) g.cell.classList.remove("is-target");
      g.el.classList.remove("is-dragged");
      g.matrix.classList.remove("is-dragging");
    }

    function drop(g) {
      const cell = cellAt(g), key = g.key;
      g.end();
      if (cell && set(key, valuesOf(cell))) follows(key);
    }

    /* an open card is that of the risk just moved */
    const follows = (key) => { if (A.panel.isOpen()) A.hl.pick(key); };

    const side = (g) => g.matrix.closest(".scroll");
    function area(g) {
      const f = document.getElementById("frame").getBoundingClientRect(), s = side(g).getBoundingClientRect();
      return { left: Math.max(f.left, s.left) + EDGE, right: Math.min(f.right, s.right) - EDGE, top: f.top + EDGE, bottom: f.bottom - EDGE };
    }

    function picked() {
      const el = document.querySelector("#drawing .rk-matrix .is-picked[data-pick]");
      return el && el.getAttribute("data-pick");
    }
    A.drag({ selector: ".rk-matrix [data-pick]", picked, lift, follow, area, across: side, restore, drop });

    document.addEventListener("keydown", (ev) => {
      const el = ev.target, arrow = ARROWS[ev.key];
      if (!arrow || !el.matches || !el.matches(".rk-matrix [data-pick]")) {
        if (!["Shift", "Alt", "Control", "Meta"].includes(ev.key)) A.steps.endRun();
        return;
      }
      if (ev.ctrlKey || ev.metaKey || ev.altKey || ev.shiftKey || A.board.locked() || document.querySelector(".rk-float")) return;
      ev.preventDefault();
      const key = el.getAttribute("data-pick"), [field, by] = arrow, next = risk(key)[field] + by;
      if (next >= 1 && next <= window.RB.scale(A.model) && set(key, { [field]: next }, true)) follows(key);
    });
    document.addEventListener("pointerdown", () => A.steps.endRun(), true);
  };
})();
