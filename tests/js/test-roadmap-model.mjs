// The page's side of the roadmap: the findings agree with the validator on the parity cases, a change is
// accepted or refused as the validator would, the period holds everything and the steps can be taken back.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import vm from "node:vm";

const root = new URL("../../", import.meta.url);
const { edits } = JSON.parse(readFileSync(new URL("plugins/artifacts/skills/roadmap/assets/roadmap.json", root), "utf8"));
const ctx = vm.createContext({ window: { Artifact: { typeMeta: { edits } } } });
for (const path of ["plugins/artifacts/skills/roadmap/assets/roadmap-move.js", "plugins/artifacts/skills/roadmap/assets/roadmap-data.js", "plugins/artifacts/shared/page/steps.js"])
  vm.runInContext(readFileSync(new URL(path, root), "utf8"), ctx);
const RM = ctx.window.RM;
RM.steps = ctx.window.Artifact.steps;
const plain = (v) => JSON.parse(JSON.stringify(v));
const dir = new URL("tests/fixtures/roadmap/parity/", root);
const model = () => ({ meta: { title: "P", today: "2026-12-18" }, lanes: [{ id: "a", name: "A" }, { id: "__proto__", name: "B" }],
  items: [{ id: "constructor", name: "X", lane: "a", start: "2027-01-04", end: "2027-01-17" }],
  milestones: [{ id: "M", name: "M", date: "2027-02-01" }] });

test("the findings are the validator's", () => {
  for (const file of readdirSync(dir)) {
    const c = JSON.parse(readFileSync(new URL(file, dir), "utf8"));
    assert.deepEqual(plain(RM.findings(c.model)), c.expected.findings, file);
  }
});

test("a change is taken only when the validator would take it", () => {
  const ok = (key, field, v) => RM.accepts(model(), key, field, v);
  assert.ok(ok("item:constructor", "lane", "__proto__"));
  assert.ok(ok("item:constructor", "start", "2027-03-01"));
  assert.ok(ok("milestone:M", "lane", null));
  for (const [key, field, v] of [["item:constructor", "lane", null], ["item:constructor", "lane", "z"], ["item:constructor", "start", "2027-02-30"],
    ["item:constructor", "end", "1980-01-01"], ["item:constructor", "name", " "], ["item:constructor", "name", "<img src=x>"],
    ["item:constructor", "status", "blocked"], ["item:constructor", "date", "2027-01-01"], ["item:toString", "name", "Y"], ["lane:a", "name", "Y"]])
    assert.ok(!ok(key, field, v), `${key} ${field} ${v}`);
  const bad = model();
  bad.items[0].end = "2027-01-01";
  assert.equal(RM.refusal(bad), "endBeforeStart");
  assert.equal(RM.refusal(model()), "");
});

test("the period is the quarters that hold everything, and grows past what the model asks", () => {
  const span = (m) => { const p = RM.period(m); return [RM.isoOf(p.first), RM.isoOf(p.last)]; };
  assert.deepEqual(span(model()), ["2026-10-01", "2027-03-31"]);
  assert.deepEqual(span({ ...model(), meta: { title: "P", start: "2027-01-10", end: "2027-01-12" } }), ["2027-01-04", "2027-02-01"]);
});

test("steps are taken back in turn, a run of arrows at once, and dropped when undone elsewhere", () => {
  const m = model(), x = m.items[0];
  const change = (p) => { for (const k in p) Object.assign(k.startsWith("item:") ? x : m.milestones[0], p[k]); return true; };
  const key = "item:constructor";
  RM.steps.take(m, key, { start: "2027-01-11" }, change);
  RM.steps.take(m, key, { end: "2027-01-24" }, change, true);
  RM.steps.take(m, key, { end: "2027-01-31" }, change, true);
  assert.equal(RM.steps.count(), 2);
  assert.equal(RM.steps.take(m, key, { end: "2027-01-31" }, change), false);
  assert.equal(RM.steps.take(m, key, { lane: "a", end: "2027-02-07" }, () => false), false);
  assert.equal(RM.steps.back(m, change), key);
  assert.equal(x.end, "2027-01-17");
  x.start = "2027-01-04"; /* undone in the list of changes */
  assert.equal(RM.steps.prune(m), 0);
  RM.steps.take(m, "milestone:M", { lane: "a" }, change);
  RM.steps.back(m, change);
  assert.equal(m.milestones[0].lane, null);
});

const fresh = () => {
  RM.steps.forget("item:constructor");
  const m = model(), x = m.items[0];
  return { m, x, key: "item:constructor", change: (p) => { Object.assign(x, p["item:constructor"]); return true; } };
};

test("undone in the list of changes, an element keeps no step, also when its last one still holds", () => {
  const { m, x, key, change } = fresh();
  RM.steps.take(m, key, { end: "2027-01-31" }, change);
  RM.steps.take(m, key, { start: "2027-01-11" }, change);
  RM.steps.take(m, key, { start: "2027-01-04" }, change);
  x.end = "2027-01-17"; /* what the Changes tab does: back to the model */
  assert.equal(RM.steps.prune(m), 0);
  RM.steps.take(m, key, { end: "2027-01-31" }, change);
  RM.steps.forget(key);
  assert.equal(RM.steps.count(), 0);
});

test("a run of arrows that returns to where it began leaves no step", () => {
  const { m, key, change } = fresh();
  RM.steps.take(m, key, { end: "2027-01-24" }, change);
  RM.steps.endRun();
  RM.steps.take(m, key, { start: "2027-01-11", end: "2027-01-31" }, change, true);
  RM.steps.take(m, key, { start: "2027-01-04", end: "2027-01-24" }, change, true);
  assert.equal(RM.steps.count(), 1);
  RM.steps.take(m, key, { end: "2027-01-31" }, change, true);
  assert.equal(RM.steps.count(), 2);
});

test("an element being added is checked field by field without being in the model", () => {
  const ok = (key, field, v) => RM.accepts(model(), key, field, v, true);
  assert.ok(ok("item:R-9", "name", "N") && ok("item:R-9", "lane", "a") && ok("item:R-9", "status", null) && ok("milestone:M9", "lane", null));
  for (const [key, field, v] of [["item:R-9", "name", null], ["item:R-9", "lane", null], ["item:R-9", "start", null], ["milestone:M9", "date", null], ["lane:z", "name", "Z"]])
    assert.ok(!ok(key, field, v), `${key} ${field}`);
});

test("a plan with nothing on it still has a period", () => {
  const p = RM.period({ meta: { title: "P", today: "2026-12-18" }, lanes: [], items: [] });
  assert.deepEqual([RM.isoOf(p.first), RM.isoOf(p.last)], ["2026-10-01", "2026-12-31"]);
  assert.ok(Number.isFinite(RM.period({ meta: { title: "P" }, lanes: [], items: [] }).first));
});

test("a new bar starts on the unit of its day: four weeks, or two months", () => {
  const span = (day, snap) => { const b = RM.fresh(RM.dayOf(day), snap); return [RM.isoOf(b.start), RM.isoOf(b.end)]; };
  assert.deepEqual(span("2026-12-18", "week"), ["2026-12-14", "2027-01-10"]);
  assert.deepEqual(span("2026-12-18", "day"), ["2026-12-18", "2027-01-14"]);
  assert.deepEqual(span("2026-12-18", "month"), ["2026-12-01", "2027-01-31"]);
});

test("a Save clears the steps: what was saved is no longer taken back", () => {
  const { m, key, change } = fresh();
  const base = {};
  RM.steps.rebase(base);
  RM.steps.take(m, key, { end: "2027-01-31" }, change);
  assert.equal(RM.steps.rebase(base), false);
  assert.equal(RM.steps.count(), 1);
  assert.equal(RM.steps.rebase({}), true);
  assert.equal(RM.steps.count(), 0);
  assert.equal(RM.steps.rebase({}), false); /* nothing left to say anything about */
});

test("adding and removing are steps: taken back, and dropped when undone elsewhere", () => {
  const m = model(), calls = [];
  const change = (p) => { calls.push(plain(p)); const [key] = Object.keys(p); m.items = m.items.filter((x) => "item:" + x.id !== key);
    if (p[key]) m.items = m.items.concat({ id: key.slice(5), name: "X", lane: "a", start: "2027-01-04", end: "2027-01-17" }); return true; };
  RM.steps.prune({ items: [], milestones: [] });
  const key = "item:constructor";
  change({ [key]: null });
  RM.steps.record(key, {}, null);
  assert.equal(RM.steps.prune(m), 1);
  assert.equal(RM.steps.back(m, change), key);
  assert.deepEqual(calls.at(-1), { [key]: {} });
  RM.steps.record(key, null, { "+": true, name: "X" });
  assert.equal(RM.steps.prune(m), 1);
  RM.steps.back(m, change);
  assert.deepEqual(calls.at(-1), { [key]: null });
  RM.steps.record(key, {}, null); /* removed, then put back from the list of changes */
  m.items = model().items;
  assert.equal(RM.steps.prune(m), 0);
});

test("from the button a new bar starts on the first unit that begins that day or later", () => {
  const span = (day, snap) => { const b = RM.fresh(RM.dayOf(day), snap, true); return [RM.isoOf(b.start), RM.isoOf(b.end)]; };
  assert.deepEqual(span("2026-12-18", "week"), ["2026-12-21", "2027-01-17"]);
  assert.deepEqual(span("2026-12-21", "week"), ["2026-12-21", "2027-01-17"]);
  assert.deepEqual(span("2026-12-18", "month"), ["2027-01-01", "2027-02-28"]);
  assert.deepEqual(span("2026-12-01", "month"), ["2026-12-01", "2027-01-31"]);
  assert.deepEqual(span("2026-12-18", "day"), ["2026-12-18", "2027-01-14"]);
});
