/* schedule-route.js: where the dependencies run on the Gantt, the usual Gantt way: along the predecessor's
   row, a vertical beside the successor, into it; lines pass behind the bars of the rows in between. Lines
   keep a gap: they share a stretch only as they leave one activity (the first) or enter one (the last).
   Pure: numbers in, lists of points out. */
(function () {
  "use strict";
  const SCH = (window.SCH = window.SCH || {});
  const GAP = 4, PORT = 3;
  const BESIDE = [12, 16, 20, 24, 28, 32, 9]; /* from a bar's end to a vertical; the last run holds the arrowhead */
  const OUT = [8, 4, 12, 16, 20, 24, 28, 32]; /* the stub out of a predecessor */
  const BETWEEN = [0, 4, -4, 8, -8]; /* runs in the gap between two rows */

  const segments = (points, from, to) => points.slice(1).map((q, i) => {
    const p = points[i], v = p.x === q.x;
    return { v, c: v ? p.x : p.y, a: Math.min(v ? p.y : p.x, v ? q.y : q.x), b: Math.max(v ? p.y : p.x, v ? q.y : q.x),
      from, to, first: i === 0, last: i === points.length - 2 };
  });
  const joins = (p, q) => (p.first && q.first && p.from === q.from) || (p.last && q.last && p.to === q.to);

  /* the lines already placed, kept by direction and by the lane they are on: a run is compared with its
     neighbours only, so that hundreds of dependencies stay quick */
  function lanes() {
    const at = [new Map(), new Map()];
    const add = (list) => list.forEach((s) => {
      const map = at[s.v ? 1 : 0], k = Math.floor(s.c / GAP);
      if (!map.has(k)) map.set(k, []);
      map.get(k).push(s);
    });
    /* how long `mine` runs side by side with lines it does not join */
    const shared = (mine) => {
      let sum = 0;
      for (const s of mine) {
        const map = at[s.v ? 1 : 0], k = Math.floor(s.c / GAP);
        for (let i = k - 1; i <= k + 1; i++) {
          for (const q of map.get(i) || []) {
            const length = Math.min(s.b, q.b) - Math.max(s.a, q.a);
            if (length > 0.5 && Math.abs(s.c - q.c) < GAP && !joins(s, q)) sum += length;
          }
        }
      }
      return sum;
    };
    return { add, shared };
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

  /* the two ends of a line, apart where one side of a bar is both left and entered */
  function ends(t, busy, geo) {
    const dir = t.type === "SS" ? -1 : 1, side = t.type === "FF" ? 1 : -1;
    const at = (bar, s, by) => {
      const lift = busy.out.has(`${bar.row} ${s}`) && busy.in.has(`${bar.row} ${s}`) ? by : 0;
      return { x: (s > 0 ? bar.x2 : bar.x1) - (bar.milestone ? s * Math.abs(lift) : 0), y: bar.row * geo.rowHeight + geo.middle + lift };
    };
    return { port: at(t.from, dir, -PORT), head: at(t.to, side, PORT) };
  }

  /* the routes a tie may take, the plainest first */
  function* candidates(t, port, head, geo) {
    const P = (x, y) => ({ x, y });
    const around = (xs) => [port, P(xs, port.y), P(xs, head.y), head];
    if (t.type === "SS") { for (const d of BESIDE) yield around(Math.min(port.x, head.x) - d); return; }
    if (t.type === "FF") { for (const d of BESIDE) yield around(Math.max(port.x, head.x) + d); return; }
    for (const d of BESIDE) if (head.x - d >= port.x) yield around(head.x - d);
    /* the successor starts too early for that: out, down to the gap beside its row, back to its start; where
       those lanes are taken, the gap beside the predecessor's row and the long vertical at the successor */
    const down = t.to.row > t.from.row ? 1 : 0;
    for (const row of [t.to.row + 1 - down, t.from.row + down]) {
      for (const o of OUT) for (const d of BESIDE) for (const g of BETWEEN) {
        const y = row * geo.rowHeight + g;
        yield [port, P(port.x + o, port.y), P(port.x + o, y), P(head.x - d, y), P(head.x - d, head.y), head];
      }
    }
  }

  /* one pass in the order given: each tie takes the first candidate free of the lines already placed, else
     the one that shares the least. `stuck` collects the ties that could not be free. */
  function place(ties, order, busy, geo) {
    const placed = lanes(), out = [], stuck = [];
    order.forEach((i) => {
      const t = ties[i], { port, head } = ends(t, busy, geo);
      let best = null, least = Infinity;
      for (const points of candidates(t, port, head, geo)) {
        const shared = placed.shared(segments(tidy(points), t.fromId, t.toId));
        if (shared < least) { least = shared; best = tidy(points); }
        if (!shared) break;
      }
      placed.add(segments(best, t.fromId, t.toId));
      out[i] = best;
      if (least) stuck.push(i);
    });
    return { out, stuck };
  }

  /* ties: {fromId, toId, from, to: {row, x1, x2, milestone}, type: FS | SS | FF, mark}. geo: {rowHeight,
     middle}. Returns the points of each tie, in the order given. The critical and the short ones choose first;
     a tie left without a free route chooses before the others at the next pass. */
  function routes(ties, geo) {
    const busy = { out: new Set(), in: new Set() };
    ties.forEach((t) => {
      busy.out.add(`${t.from.row} ${t.type === "SS" ? -1 : 1}`);
      busy.in.add(`${t.to.row} ${t.type === "FF" ? 1 : -1}`);
    });
    const span = (t) => Math.abs(t.to.row - t.from.row);
    let order = ties.map((_, i) => i).sort((a, b) => (ties[b].mark ? 1 : 0) - (ties[a].mark ? 1 : 0) || span(ties[a]) - span(ties[b]));
    let best = place(ties, order, busy, geo);
    for (let pass = 0, last = best; pass < 6 && last.stuck.length; pass++) {
      const first = new Set(last.stuck);
      order = [...last.stuck, ...order.filter((i) => !first.has(i))];
      last = place(ties, order, busy, geo);
      if (last.stuck.length < best.stuck.length) best = last;
    }
    return best.out;
  }

  SCH.routes = routes;
})();
