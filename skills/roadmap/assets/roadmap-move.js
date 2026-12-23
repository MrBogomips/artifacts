/* roadmap-move.js: the arithmetic of the bars, without a page. A day is a whole number of days since
   1970-01-01; a bar {start, end} includes both. `snap` is day, week (Monday to Sunday) or month. */
(function () {
  "use strict";
  const RM = (window.RM = window.RM || {});
  const DAY = 86400000;
  const dayOf = (iso) => Math.round(Date.parse(iso + "T00:00:00Z") / DAY);
  const isoOf = (n) => new Date(n * DAY).toISOString().slice(0, 10);

  function addUnits(day, n, snap) {
    if (snap !== "month") return day + n * (snap === "week" ? 7 : 1);
    const d = new Date(day * DAY), y = d.getUTCFullYear(), m = d.getUTCMonth() + n;
    const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    return Date.UTC(y, m, Math.min(d.getUTCDate(), last)) / DAY;
  }
  /* the first day of the unit that holds `day` */
  function floor(day, snap) {
    if (snap === "week") return day - ((day + 3) % 7 + 7) % 7;
    if (snap !== "month") return day;
    return day - new Date(day * DAY).getUTCDate() + 1;
  }
  function snapTo(day, snap) {
    const low = floor(day, snap), high = addUnits(low, 1, snap);
    return day - low <= high - day ? low : high;
  }
  /* the next boundary after `day` (dir 1) or before it (dir -1) */
  function next(day, dir, snap) {
    const low = floor(day, snap);
    if (dir > 0) return addUnits(low, 1, snap);
    return low < day ? low : addUnits(low, -1, snap);
  }
  /* how many whole units a bar on unit borders holds; 0 for any other bar */
  function units(bar, snap) {
    if (snap === "day" || floor(bar.start, snap) !== bar.start || floor(bar.end + 1, snap) !== bar.end + 1) return 0;
    let n = 0;
    for (let at = bar.start; at <= bar.end; at = addUnits(at, 1, snap)) n++;
    return n;
  }
  /* the bar with its start on `start`: the same number of units, else the same number of days */
  function placed(bar, start, snap) {
    const n = units(bar, snap);
    return { start, end: n ? addUnits(start, n, snap) - 1 : start + bar.end - bar.start };
  }

  function move(bar, delta, snap) {
    return delta ? placed(bar, snapTo(bar.start + delta, snap), snap) : { start: bar.start, end: bar.end };
  }
  /* one end by `delta` days; the other stays, and one unit is the shortest length */
  function resize(bar, edge, delta, snap) {
    if (!delta) return { start: bar.start, end: bar.end };
    if (edge === "start") return { start: Math.min(snapTo(bar.start + delta, snap), addUnits(bar.end + 1, -1, snap)), end: bar.end };
    return { start: bar.start, end: Math.max(snapTo(bar.end + 1 + delta, snap), addUnits(bar.start, 1, snap)) - 1 };
  }
  /* one press of an arrow: the bar, or one of its ends, onto the next boundary */
  function step(bar, what, dir, snap) {
    if (what === "move") return placed(bar, next(bar.start, dir, snap), snap);
    const from = what === "start" ? bar.start : bar.end + 1;
    return resize(bar, what, next(from, dir, snap) - from, snap);
  }

  /* [{id, start, end}] on lines: by start, equals in their order, each on the first line free before it.
     Returns {line: Map id -> n, lines} */
  function stack(items) {
    const ends = [], line = new Map();
    items.map((item, i) => [item, i]).sort((a, b) => a[0].start - b[0].start || a[1] - b[1]).forEach(([item]) => {
      let n = ends.findIndex((end) => end < item.start);
      if (n < 0) n = ends.length;
      ends[n] = item.end;
      line.set(item.id, n);
    });
    return { line, lines: ends.length };
  }

  const weeks = (bar) => Math.round(((bar.end - bar.start + 1) / 7) * 10) / 10;

  Object.assign(RM, { dayOf, isoOf, addUnits, floor, snapTo, move, resize, step, stack, weeks });
})();
