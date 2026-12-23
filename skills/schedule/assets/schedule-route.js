/* schedule-route.js: where a dependency runs on the Gantt. One activity per row, so a row's middle is free
   outside its own bar, the line between two rows is free everywhere, and a vertical run is put where no bar
   of the rows it crosses stands. Pure: numbers in, a list of points out. */
(function () {
  "use strict";
  const SCH = (window.SCH = window.SCH || {});
  const STUB = 12, OUT = 6, ROOM = 3; /* the last run holds the arrowhead; how far a line stays from a bar */

  /* rows: per row the [x1, x2] spans taken. from, to: {row, x1, x2, milestone}. type: FS | SS | FF.
     geo: {rowHeight, middle, half (of a bar), tip (of a diamond)}. Returns [{x, y}]. */
  function route(rows, from, to, type, geo) {
    const H = geo.rowHeight, down = to.row > from.row ? 1 : -1, dir = type === "SS" ? -1 : 1, side = type === "FF" ? 1 : -1;
    const yi = from.row * H + geo.middle, yj = to.row * H + geo.middle;
    const xo = dir > 0 ? from.x2 : from.x1, xin = side < 0 ? to.x1 : to.x2, xa = xo + dir * OUT, xb = xin + side * STUB;
    const between = rows.slice(Math.min(from.row, to.row) + 1, Math.max(from.row, to.row)).flat();
    const free = (x) => between.every(([a, b]) => x <= a - ROOM || x >= b + ROOM);
    const nearest = (want, fits) => [want, xa, xb].concat(between.flatMap(([a, b]) => [a - ROOM, b + ROOM]))
      .filter((x) => fits(x) && free(x)).sort((a, b) => Math.abs(a - want) - Math.abs(b - want))[0];
    const P = (x, y) => ({ x, y });

    const xv = nearest(xb, (x) => (x - xa) * dir >= 0 && (x - xb) * side >= 0);
    if (xv !== undefined) return tidy([P(xo, yi), P(xv, yi), P(xv, yj), P(xin, yj)]);
    if (type === "FS") {
      /* the successor starts where the predecessor ends: down onto its start */
      const x = to.milestone ? (to.x1 + to.x2) / 2 : Math.min(to.x1 + 4, to.x2);
      const enter = yj - down * (to.milestone ? geo.tip : geo.half);
      if (x >= xo && free(x)) return tidy([P(xo, yi), P(x, yi), P(x, enter)]);
    }
    const y1 = (down > 0 ? from.row + 1 : from.row) * H, y2 = (down > 0 ? to.row : to.row + 1) * H;
    const points = [P(xo, yi), P(xa, yi), P(xa, y1)];
    if (y1 !== y2) {
      let x = nearest((xa + xb) / 2, () => true);
      if (x === undefined) x = Math.min(...between.map((s) => s[0])) - ROOM;
      points.push(P(x, y1), P(x, y2));
    }
    points.push(P(xb, y2), P(xb, yj), P(xin, yj));
    return tidy(points);
  }

  /* no point twice and none in the middle of a straight run */
  function tidy(points) {
    const out = [];
    points.forEach((p) => {
      const b = out[out.length - 1], a = out[out.length - 2];
      if (b && b.x === p.x && b.y === p.y) return;
      if (a && ((a.x === b.x && b.x === p.x) || (a.y === b.y && b.y === p.y))) out.pop();
      out.push(p);
    });
    return out;
  }

  SCH.route = route;
})();
