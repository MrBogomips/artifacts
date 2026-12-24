// The arithmetic of a roadmap's bars: snapping, moving, resizing, keyboard steps and stacking. Days are
// whole numbers since 1970-01-01; both ends of a bar are included. Every expected date is worked by hand.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const ctx = vm.createContext({ window: {} });
vm.runInContext(readFileSync(new URL("../../plugins/artifacts/skills/roadmap/assets/roadmap-move.js", import.meta.url), "utf8"), ctx);
const M = ctx.window.RM;
const d = (iso) => M.dayOf(iso);
const bar = (s, e) => ({ start: d(s), end: d(e) });
const is = (got, s, e) => assert.deepEqual([M.isoOf(got.start), M.isoOf(got.end)], [s, e]);

test("the nearest boundary of a week is a Monday, of a month its first day", () => {
  assert.equal(M.isoOf(M.snapTo(d("2026-12-17"), "week")), "2026-12-14");
  assert.equal(M.isoOf(M.snapTo(d("2026-12-18"), "week")), "2026-12-21");
  assert.equal(M.isoOf(M.snapTo(d("2026-12-17"), "month")), "2027-01-01");
  assert.equal(M.isoOf(M.snapTo(d("2026-12-10"), "month")), "2026-12-01");
  assert.equal(M.isoOf(M.snapTo(d("2026-12-18"), "day")), "2026-12-18");
});

test("a drag of less than half a day moves nothing", () => {
  is(M.move(bar("2026-12-02", "2026-12-09"), 0, "week"), "2026-12-02", "2026-12-09");
});

test("a bar on unit borders keeps its number of units", () => {
  is(M.move(bar("2027-01-01", "2027-03-31"), 33, "month"), "2027-02-01", "2027-04-30");
  is(M.move(bar("2027-12-01", "2028-01-31"), 60, "month"), "2028-02-01", "2028-03-31"); // a leap February
  is(M.move(bar("2026-12-07", "2026-12-20"), 8, "week"), "2026-12-14", "2026-12-27");
});

test("a bar off the grid keeps its days and its start snaps", () => {
  is(M.move(bar("2026-12-02", "2026-12-09"), 12, "week"), "2026-12-14", "2026-12-21");
  is(M.move(bar("2026-12-02", "2026-12-09"), 3, "day"), "2026-12-05", "2026-12-12");
});

test("an edge changes one end and never leaves less than one unit", () => {
  const two = bar("2026-12-07", "2026-12-20");
  is(M.resize(two, "end", 14, "week"), "2026-12-07", "2027-01-03");
  is(M.resize(two, "end", -90, "week"), "2026-12-07", "2026-12-13");
  is(M.resize(two, "start", 7, "week"), "2026-12-14", "2026-12-20");
  is(M.resize(two, "start", 90, "week"), "2026-12-14", "2026-12-20");
  is(M.resize(two, "end", -12, "day"), "2026-12-07", "2026-12-08");
  is(M.resize(two, "end", -90, "day"), "2026-12-07", "2026-12-07");
  is(M.resize(bar("2027-01-01", "2027-03-31"), "end", -100, "month"), "2027-01-01", "2027-01-31");
  is(M.resize(two, "end", 0, "month"), "2026-12-07", "2026-12-20");
});

test("an arrow moves a bar or one of its ends by one unit, from the grid or onto it", () => {
  is(M.step(bar("2027-01-01", "2027-03-31"), "move", 1, "month"), "2027-02-01", "2027-04-30");
  is(M.step(bar("2026-12-02", "2026-12-09"), "move", 1, "week"), "2026-12-07", "2026-12-14");
  is(M.step(bar("2026-12-02", "2026-12-09"), "move", -1, "week"), "2026-11-30", "2026-12-07");
  is(M.step(bar("2026-12-07", "2026-12-20"), "end", 1, "week"), "2026-12-07", "2026-12-27");
  is(M.step(bar("2026-12-07", "2026-12-20"), "start", 1, "week"), "2026-12-14", "2026-12-20");
  is(M.step(bar("2026-12-14", "2026-12-20"), "end", -1, "week"), "2026-12-14", "2026-12-20");
});

test("overlapping bars stack on as few lines as they need, the same every time", () => {
  const items = [{ id: "b", start: 10, end: 20 }, { id: "a", start: 0, end: 12 }, { id: "c", start: 13, end: 15 }, { id: "d", start: 10, end: 11 }];
  const got = M.stack(items);
  assert.deepEqual([got.lines, ...items.map((i) => got.line.get(i.id))], [3, 1, 0, 0, 2]);
  assert.equal(M.stack([]).lines, 0);
});

test("how long a bar is, in weeks", () => {
  assert.equal(M.weeks(bar("2026-12-07", "2026-12-20")), 2);
  assert.equal(M.weeks(bar("2026-12-07", "2026-12-16")), 1.4);
});

test("an end never moves against the gesture: a bar shorter than one unit is not lengthened by shortening it", () => {
  const short = bar("2027-05-05", "2027-05-07");
  for (const snap of ["week", "month"]) {
    is(M.step(short, "end", -1, snap), "2027-05-05", "2027-05-07");
    is(M.step(short, "start", 1, snap), "2027-05-05", "2027-05-07");
    is(M.resize(short, "end", -1, snap), "2027-05-05", "2027-05-07");
    is(M.resize(short, "start", 1, snap), "2027-05-05", "2027-05-07");
  }
  is(M.resize(short, "end", -1, "day"), "2027-05-05", "2027-05-06");
  is(M.resize(bar("2026-12-07", "2026-12-15"), "end", 1, "week"), "2026-12-07", "2026-12-15");
  is(M.resize(bar("2026-12-09", "2026-12-20"), "start", -1, "week"), "2026-12-07", "2026-12-20");
});

test("under half a unit of movement the dates stay, also off the unit borders", () => {
  is(M.move(bar("2026-12-02", "2026-12-09"), 3, "week"), "2026-12-02", "2026-12-09");
  is(M.move(bar("2026-12-02", "2026-12-09"), -3, "week"), "2026-12-02", "2026-12-09");
  is(M.move(bar("2026-12-02", "2026-12-09"), 4, "week"), "2026-12-07", "2026-12-14");
  is(M.move(bar("2026-12-10", "2027-01-09"), 14, "month"), "2026-12-10", "2027-01-09");
});

test("at the first and the last day the validator takes, a bar stops", () => {
  const last = bar("2199-12-20", "2199-12-29"), first = bar("1990-01-03", "1990-01-12");
  is(M.move(last, 40, "day"), "2199-12-22", "2199-12-31");
  is(M.move(first, -40, "week"), "1990-01-01", "1990-01-10");
  is(M.step(bar("2199-12-01", "2199-12-31"), "move", 1, "month"), "2199-12-01", "2199-12-31");
  is(M.resize(last, "end", 40, "month"), "2199-12-20", "2199-12-31");
  is(M.resize(first, "start", -40, "month"), "1990-01-01", "1990-01-12");
  is(M.step(bar("1990-01-01", "1990-01-12"), "move", -1, "week"), "1990-01-01", "1990-01-12");
});
