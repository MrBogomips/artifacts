/* roadmap-add.js: initiatives and milestones added and removed on the page: the strip's buttons, a double
   click on an empty place of a lane, Delete on a focused bar and the card's button. Nothing is asked before
   removing: Undo brings it back. RM.adding(host): host.now() the derived model, host.snap(), host.layout(),
   host.room() the width in sight, host.tell(text), host.shown() after a step. Returns settle(), called when
   the page has been drawn. */
(function () {
  "use strict";
  const A = window.Artifact, RM = (window.RM = window.RM || {}), t = (k, v) => A.t(k, v);

  RM.adding = function (host) {
    let fresh = null, focus = null; /* a new element to open on its name; a control to focus */

    /* today when it is in sight, else the day in the middle of what is */
    function dayInSight() {
      const l = host.layout(), frame = document.getElementById("frame"), today = host.now().meta.today;
      const x = today ? l.x(RM.dayOf(today)) - frame.scrollLeft : -1;
      if (x >= 0 && x <= host.room()) return RM.dayOf(today);
      return l.first + Math.floor((frame.scrollLeft + host.room() / 2 - RM.MARGIN) / l.ppd);
    }
    function laneOfPick() {
      const d = host.now(), pinned = A.hl.pinnedInfo();
      const picked = pinned && (pinned.kind === "item" ? d.item : d.milestone).get(pinned.ref);
      return (picked && picked.lane) || d.lanes[0].id;
    }

    /* `ahead`: from a button, so that the new one is not already late; a double click keeps its place */
    function add(kind, lane, day, ahead) {
      if (A.board.locked()) return;
      const item = kind === "item", bar = RM.fresh(day, host.snap(), ahead);
      const values = item ? { name: t("newItem"), lane, start: RM.isoOf(bar.start), end: RM.isoOf(bar.end) }
        : { name: t("newMilestone"), lane, date: RM.isoOf(ahead ? bar.start : day) };
      const id = A.edit.add(kind, values);
      if (!id) return host.tell(A.edit.refused());
      const key = kind + ":" + id;
      RM.steps.record(key, null, A.edit.current()[key]);
      fresh = key;
      host.tell(t("addedSaid", { name: values.name }));
      host.shown();
    }

    function remove(key, byKeys) {
      if (A.board.locked()) return;
      const kind = key.slice(0, key.indexOf(":")), id = key.slice(kind.length + 1);
      const x = (kind === "item" ? A.model.items : A.model.milestones || []).find((e) => e.id === id);
      const before = A.edit.current()[key] || {};
      if (!x || !A.edit.remove(key)) return host.tell(A.edit.refused());
      RM.steps.record(key, before, null);
      focus = byKeys ? "rm-undo" : null;
      host.tell(t("removedSaid", { name: x.name }));
      host.shown();
    }

    document.addEventListener("click", (ev) => {
      const button = ev.target.closest && ev.target.closest("[data-add], [data-rm-remove]");
      if (!button || button.disabled) return;
      if (button.dataset.add) add(button.dataset.add, laneOfPick(), dayInSight(), true);
      else remove(button.getAttribute("data-rm-remove"), false);
    });
    document.addEventListener("dblclick", (ev) => {
      const lane = ev.target.closest && ev.target.closest(".rm-lane");
      if (!lane || !lane.getAttribute("data-lane")) return;
      const l = host.layout(), x = ev.clientX - lane.parentElement.getBoundingClientRect().left;
      add("item", lane.getAttribute("data-lane"), l.first + Math.floor((x - RM.MARGIN) / l.ppd));
    });
    document.addEventListener("keydown", (ev) => {
      if ((ev.key !== "Delete" && ev.key !== "Backspace") || ev.repeat || ev.ctrlKey || ev.metaKey || ev.altKey) return;
      /* only with the focus on a bar or a diamond itself: never in a field */
      if (!ev.target.matches || !ev.target.matches(".rm-item, .rm-mile") || document.querySelector(".rm-chart.is-dragging")) return;
      ev.preventDefault();
      remove(ev.target.getAttribute("data-pick"), true);
    });

    return function settle() {
      if (focus) {
        const el = document.getElementById(focus);
        if (el && !el.disabled) { el.focus(); focus = null; }
      }
      if (!fresh) return;
      const el = document.querySelector(`#drawing [data-pick="${window.CSS.escape(fresh)}"]`);
      if (!el) return;
      A.hl.pick(fresh);
      fresh = null;
      el.scrollIntoView({ block: "nearest", inline: "nearest" });
      const name = document.getElementById("rm-f-name");
      if (name) { name.focus({ preventScroll: true }); name.select(); }
    };
  };
})();
