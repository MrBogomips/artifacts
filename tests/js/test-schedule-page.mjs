// The page's own rules of a schedule: the routes of the dependencies stay beside their activities, share no
// stretch and end in a run that holds the arrowhead; a change of one field carries the fields that keep the model valid.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const root = new URL("../../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
const plain = (x) => JSON.parse(JSON.stringify(x));
const ctx = vm.createContext({ window: { Artifact: { t: (k) => k, esc: String, lang: "en", el() {}, statusMark() {} } }, console });
for (const f of ["schedule-cpm.js", "schedule-data.js", "schedule-route.js", "schedule-gantt.js"]) {
  vm.runInContext(read("plugins/artifacts/skills/schedule/assets/" + f), ctx, { filename: f });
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

/* a route stays beside its two activities: never far right of where the predecessor ends and the successor
   starts (ends, for FF), never far left of the earlier start */
function checkRoutes(model, scale) {
  const d = SCH.derive(model), l = SCH.layout(d, { scale, baseline: true }), links = SCH.links(d, l, true), stub = 32.01;
  const ties = new Map(model.activities.flatMap((a) => (a.predecessors || []).map((p) => [`${p.id} ${a.id}`, p.type || "FS"])));
  assert.equal(links.length, ties.size);
  for (const link of links) {
    const p = link.points, name = `${link.from} -> ${link.to} (${scale})`;
    const from = l.bars.get(link.from), to = l.bars.get(link.to), ff = ties.get(`${link.from} ${link.to}`) === "FF";
    const right = Math.max(from.x2, ff ? to.x2 : to.x1) + stub, left = Math.min(from.x1, to.x1) - stub;
    p.forEach((q, i) => {
      assert.ok(q.x <= right && q.x >= left, `${name}: goes to ${q.x}, outside ${left}..${right}`);
      if (i) assert.ok(q.x === p[i - 1].x || q.y === p[i - 1].y, name + ": not orthogonal");
    });
    const [a, b] = p.slice(-2);
    assert.ok(Math.abs(a.x - b.x) + Math.abs(a.y - b.y) >= 9, name + ": the last run is shorter than the arrowhead");
  }
}

test("every dependency stays beside its two activities, and its arrowhead has its run", () => {
  for (const scale of ["days", "weeks", "months"]) {
    checkRoutes(sample(), scale);
    checkRoutes(many(60), scale);
  }
});

/* two lines side by side closer than a connector's gap, other than as they leave one activity or enter one */
function shared(links) {
  const runs = links.flatMap((l) => l.points.slice(1).map((b, i) => {
    const a = l.points[i], v = a.x === b.x;
    return { l, v, c: v ? a.x : a.y, from: Math.min(v ? a.y : a.x, v ? b.y : b.x), to: Math.max(v ? a.y : a.x, v ? b.y : b.x),
      first: i === 0, last: i === l.points.length - 2 };
  }));
  const out = [];
  runs.forEach((p, i) => runs.slice(i + 1).forEach((q) => {
    if (p.l === q.l || p.v !== q.v || Math.abs(p.c - q.c) >= 4 || Math.min(p.to, q.to) - Math.max(p.from, q.from) <= 0.5) return;
    if ((p.first && q.first && p.l.from === q.l.from) || (p.last && q.last && p.l.to === q.l.to)) return;
    out.push(`${p.l.from}>${p.l.to} and ${q.l.from}>${q.l.to}: ${p.v ? "x" : "y"} ${p.c}/${q.c}`);
  }));
  return out;
}

test("unrelated dependencies never share a stretch of line", () => {
  for (const [name, model] of [["sample", sample()], ["60", many(60)]]) {
    for (const scale of ["days", "weeks", "months"]) {
      const d = SCH.derive(model), l = SCH.layout(d, { scale, baseline: true });
      assert.deepEqual(shared(SCH.links(d, l, true)), [], `${name} ${scale}`);
    }
  }
});

test("200 activities are computed, laid out and routed fast enough for an edit", () => {
  const model = many(200), from = Date.now();
  const d = SCH.derive(model), l = SCH.layout(d, { scale: "weeks", baseline: true });
  SCH.links(d, l, true);
  assert.ok(Date.now() - from < 400, `${Date.now() - from} ms`);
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
  assert.equal(SCH.refusal(only), "");
  assert.equal(SCH.refusal({ ...only, activities: [{ id: "A", name: "A", duration: 2 }] }), "needsStart");
});

test("five days more on a critical activity move the end and its float", () => {
  const m = sample();
  m.activities.find((a) => a.id === "A11").duration += 5;
  const d = SCH.derive(m);
  assert.equal(d.run.finish, "2027-02-26");
  assert.equal(d.rows.get("A11").float, -7);
});
