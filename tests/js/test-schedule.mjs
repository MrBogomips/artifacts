// The schedule's pass and findings on the page's side: the shared parity cases, every date, float, chain and
// finding as written by hand (tests/py/test_schedule_cpm.py runs the same cases on the validator's side).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import vm from "node:vm";

const root = new URL("../../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
const plain = (x) => JSON.parse(JSON.stringify(x));
const ctx = vm.createContext({ window: {}, console });
for (const f of ["schedule-cpm.js", "schedule-data.js"]) vm.runInContext(read("plugins/artifacts/skills/schedule/assets/" + f), ctx, { filename: f });
const SCH = ctx.window.SCH;
const DIR = "tests/fixtures/schedule/parity/";

for (const name of readdirSync(new URL(DIR, root)).filter((n) => n.endsWith(".schedule.json"))) {
  test("parity: " + name, () => {
    const { model, expected } = JSON.parse(read(DIR + name));
    const run = SCH.schedule(model);
    const got = Object.fromEntries([...run.rows].map(([id, r]) => [id, [r.es, r.ef, r.ls, r.lf, r.float]]));
    assert.deepEqual(plain(got), expected.activities);
    assert.equal(run.finish, expected.finish);
    assert.deepEqual(plain(run.paths), expected.paths);
    assert.deepEqual(plain(SCH.findings(model, run)), expected.findings);
    if (expected.variance) assert.deepEqual(Object.fromEntries(SCH.variance(run, model.baselines.at(-1))), expected.variance);
  });
}

test("a progress without its dates takes the computed ones and does not fail", () => {
  const model = { meta: { title: "T", start: "2026-01-05" }, activities: [{ id: "A", name: "A", duration: 2, progress: 100 },
    { id: "B", name: "B", duration: 2, progress: 50, predecessors: [{ id: "A" }] }] };
  const run = SCH.schedule(model);
  assert.equal(run.rows.get("A").ef, "2026-01-06");
  assert.equal(run.rows.get("B").es, "2026-01-07");
});
