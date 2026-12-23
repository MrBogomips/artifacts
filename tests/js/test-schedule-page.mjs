// The page's own rules of a schedule: the routes of the dependencies cross no bar and end in a run that
// holds the arrowhead; a change of one field carries the fields that keep the model valid.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const root = new URL("../../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
const plain = (x) => JSON.parse(JSON.stringify(x));
const ctx = vm.createContext({ window: { Artifact: { t: (k) => k, esc: String, lang: "en", el() {}, statusMark() {} } }, console });
for (const f of ["schedule-cpm.js", "schedule-data.js", "schedule-route.js", "schedule-gantt.js"]) {
  vm.runInContext(read("skills/schedule/assets/" + f), ctx, { filename: f });
}
const SCH = ctx.window.SCH;
const sample = () => JSON.parse(read("evals/schedule/sample/online-shop.schedule.json"));

/* a plan of n activities with every kind of tie, leads and lags, the same at every run */
function many(n) {
  let seed = 7;
  const rand = (k) => { seed = (seed * 48271) % 2147483647; return seed % k; };
  const activities = [];
  for (let i = 0; i < n; i++) {
    const preds = new Map();
    for (let j = rand(3); j > 0 && i; j--) preds.set("a" + Math.max(0, i - 1 - rand(8)), { type: ["FS", "FS", "SS", "FF"][rand(4)], lag: rand(9) - 3 });
    activities.push({ id: "a" + i, name: "Activity " + i, duration: rand(6) === 0 ? 0 : 1 + rand(12),
      predecessors: [...preds].map(([id, p]) => ({ id, ...p })) });
  }
  return { meta: { title: "T", start: "2026-01-05" }, activities };
}

function checkRoutes(model, scale) {
  const d = SCH.derive(model), l = SCH.layout(d, { scale, baseline: true }), links = SCH.links(d, l, true);
  const { rowHeight: H, middle, half } = SCH.GEO, e = 0.01;
  assert.equal(links.length, model.activities.reduce((s, a) => s + (a.predecessors || []).length, 0));
  for (const link of links) {
    const p = link.points, name = `${link.from} -> ${link.to} (${scale})`;
    for (let i = 1; i < p.length; i++) {
      const a = p[i - 1], b = p[i];
      assert.ok(a.x === b.x || a.y === b.y, name + ": not orthogonal");
      for (const bar of l.bars.values()) {
        const top = bar.row * H + middle - half, bottom = top + 2 * half;
        const crosses = a.x === b.x
          ? a.x > bar.x1 + e && a.x < bar.x2 - e && Math.min(a.y, b.y) < bottom - e && Math.max(a.y, b.y) > top + e
          : a.y > top + e && a.y < bottom - e && Math.min(a.x, b.x) < bar.x2 - e && Math.max(a.x, b.x) > bar.x1 + e;
        /* the point of a diamond is narrower than its box: the drop onto a milestone ends on it */
        assert.ok(!crosses, `${name}: segment ${i} runs through the bar of row ${bar.row}`);
      }
    }
    const [a, b] = p.slice(-2);
    assert.ok(Math.abs(a.x - b.x) + Math.abs(a.y - b.y) >= 9, name + ": the last run is shorter than the arrowhead");
  }
}

test("no dependency runs through a bar, and every arrowhead has its run", () => {
  for (const scale of ["days", "weeks", "months"]) {
    checkRoutes(sample(), scale);
    checkRoutes(many(60), scale);
  }
});

test("60 activities are computed, laid out and routed in under a second", () => {
  const from = Date.now();
  const d = SCH.derive(many(60)), l = SCH.layout(d, { scale: "weeks", baseline: true });
  SCH.links(d, l, true);
  assert.ok(Date.now() - from < 1000);
});

const patch = (model, id, field, value) => plain(SCH.patch(SCH.derive(model), model, id, field, value));

test("a progress takes the computed dates that are missing, and gives them back", () => {
  const base = sample();
  assert.deepEqual(patch(base, "A10", "progress", 50), { progress: 50, start: "2026-12-21", finish: null });
  assert.deepEqual(patch(base, "A10", "progress", 100), { progress: 100, start: "2026-12-21", finish: "2027-01-12" });
  assert.deepEqual(patch(base, "M3", "progress", 100), { progress: 100, start: "2027-01-22", finish: "2027-01-22" });
  const started = { ...base, activities: base.activities.map((a) => (a.id === "A10" ? { ...a, progress: 50, start: "2026-12-21" } : a)) };
  assert.deepEqual(plain(SCH.patch(SCH.derive(started), base, "A10", "progress", 0)), { progress: null, start: null, finish: null });
});

test("a change that makes no sense changes nothing", () => {
  const base = sample();
  for (const [id, field, value] of [["A09", "duration", 0], ["A09", "start", null], ["A01", "start", "2026-10-01"],
    ["M3", "progress", 50], ["A10", "duration", 1.5], ["A10", "progress", 101], ["nope", "duration", 1]]) {
    assert.equal(SCH.patch(SCH.derive(base), base, id, field, value), null, `${id} ${field} ${value}`);
  }
  const only = { meta: { title: "T" }, activities: [{ id: "A", name: "A", duration: 2, start: "2026-01-08" }] };
  assert.equal(SCH.patch(SCH.derive(only), only, "A", "start", null), null);
});

test("five days more on a critical activity move the end and its float", () => {
  const m = sample();
  m.activities.find((a) => a.id === "A11").duration += 5;
  const d = SCH.derive(m);
  assert.equal(d.run.finish, "2027-02-26");
  assert.equal(d.rows.get("A11").float, -7);
});
