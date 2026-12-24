/* An element of the drawing taken by hand, for a type that lists this file in the "shared" list of its
   metadata: mouse, pen and touch alike. Here is what does not depend on the type: when a drag begins and
   ends, the view that scrolls near its edges, the click that ends a drag. The type shows what would happen;
   nothing changes until the drop.
   A.drag(spec):
     selector        what can be taken
     picked()        the key of the picked element: by touch only that one is dragged, so that a swipe scrolls
     lift(g, ev)     the drag begins
     follow(g)       the pointer moved, or the view under it did
     restore(g)      put back everything the drag touched: nothing is left to a redraw
     drop(g)         the drag ended here: read what it means, call g.end(), then change the model
     area(g)         {left, right, top, bottom}: past them the view scrolls
     across(g)       optional: the element that scrolls sideways, instead of the frame
   g holds el, key, target (what was pressed), x and y (where), px and py (where it is now), alt. */
(function () {
  "use strict";
  const A = window.Artifact;
  const START = 4, SPEED = 12, INTENT = 8; /* a drag begins; near an edge the view scrolls */

  A.drag = function (spec) {
    let g = null, swallow = false;
    const frame = () => document.getElementById("frame");

    function begin(ev) {
      if (ev.button !== 0 || !ev.isPrimary || A.board.locked()) return;
      if (g && g.on && ev.pointerId !== g.id) return; /* one drag at a time */
      down();
      const el = ev.target.closest && ev.target.closest(spec.selector);
      if (!el) return;
      const key = el.getAttribute("data-pick");
      if (ev.pointerType === "touch" && spec.picked() !== key) return;
      ev.stopPropagation(); /* the frame pans on a drag of its empty part: an element taken is not that */
      g = { el, key, target: ev.target, id: ev.pointerId, x: ev.clientX, y: ev.clientY, on: false, end: down };
    }

    function lift() {
      g.on = true;
      /* a finger does not leave the field in use, as a mouse does: its value is taken and the panel can follow */
      const field = document.activeElement;
      if (field && field.matches("input, textarea, select")) field.blur();
      spec.lift(g);
      try { g.el.setPointerCapture(g.id); } catch (e) { /* a pointer already gone */ }
      g.timer = setInterval(scrollNear, 30);
    }

    function scrollNear() {
      const a = spec.area(g), f = frame(), side = (spec.across && spec.across(g)) || f;
      /* only towards where the pointer is going: an element taken near an edge does not send the view off */
      const dx = g.px > a.right && g.px > g.x + INTENT ? SPEED : g.px < a.left && g.px < g.x - INTENT ? -SPEED : 0;
      const dy = g.py > a.bottom && g.py > g.y + INTENT * 3 ? SPEED : g.py < a.top && g.py < g.y - INTENT * 3 ? -SPEED : 0;
      if (dx) side.scrollLeft += dx;
      if (dy) f.scrollTop += dy;
      if (dx || dy) spec.follow(g); /* at once: the scroll event comes a frame later */
    }

    function move(ev) {
      if (!g || ev.pointerId !== g.id) return;
      if (!ev.buttons) { down(); return; } /* the release was never seen: the drag ends, nothing is set */
      g.px = ev.clientX;
      g.py = ev.clientY;
      g.alt = ev.altKey;
      if (!g.on && Math.hypot(g.px - g.x, g.py - g.y) < START) return;
      if (!g.on) lift();
      ev.preventDefault();
      spec.follow(g);
    }

    function down() {
      if (!g) return;
      const was = g;
      g = null;
      if (!was.on) return;
      clearInterval(was.timer);
      spec.restore(was);
    }

    function drop(ev) {
      if (!g || ev.pointerId !== g.id) return;
      if (!g.on) { g = null; return; } /* a click: views.js picks */
      g.px = ev.clientX;
      g.py = ev.clientY;
      swallow = true; /* the click that ends a drag is not a pick of whatever is under it now */
      setTimeout(() => { swallow = false; }, 0);
      spec.drop(g);
      down();
    }

    document.getElementById("drawing").addEventListener("pointerdown", begin); /* under #frame, so before its pan */
    document.addEventListener("pointermove", move);
    document.addEventListener("pointerup", drop);
    document.addEventListener("pointercancel", (ev) => { if (g && ev.pointerId === g.id) down(); });
    document.addEventListener("lostpointercapture", (ev) => { if (g && g.on && ev.pointerId === g.id && ev.target === g.el) down(); });
    document.addEventListener("click", (ev) => { if (swallow) { ev.stopPropagation(); ev.preventDefault(); swallow = false; } }, true);
    document.addEventListener("keydown", (ev) => {
      if (!g || !g.on) return;
      if (ev.key === "Escape") { ev.preventDefault(); ev.stopImmediatePropagation(); down(); swallow = true; document.addEventListener("pointerup", () => setTimeout(() => { swallow = false; }, 0), { once: true }); }
      else if (ev.key === "Alt") { g.alt = true; spec.follow(g); }
    }, true);
    document.addEventListener("keyup", (ev) => { if (g && g.on && ev.key === "Alt") { g.alt = false; spec.follow(g); } });
    document.addEventListener("scroll", () => { if (g && g.on) spec.follow(g); }, true);
    document.addEventListener("dragstart", (ev) => { if (ev.target.closest && ev.target.closest(spec.selector)) ev.preventDefault(); });
    /* a drawing in the middle of a drag (the board's state, a new size) ends it: what was taken is gone.
       Before the drag has begun it goes on with the same element, if that is still under the press */
    A.on("drawn", () => {
      if (!g || document.contains(g.el)) return;
      const at = !g.on && document.elementFromPoint(g.x, g.y), el = at && at.closest(spec.selector);
      if (el && el.getAttribute("data-pick") === g.key) Object.assign(g, { el, target: at });
      else down();
    });
  };
})();
