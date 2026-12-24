// Tests of the status report's page computations (assets/status-report-data.js), on the same parity cases
// as the validator. Run by tests/test-status-report.sh. The script runs in a vm context with a bare window.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import vm from "node:vm";

const root = new URL("../../", import.meta.url);
const file = "plugins/artifacts/skills/status-report/assets/status-report-data.js";
const ctx = { window: {} };
vm.createContext(ctx);
vm.runInContext(readFileSync(new URL(file, root), "utf8"), ctx, { filename: file });
const SR = ctx.window.SR;
const dir = new URL("tests/fixtures/status-report/parity/", root);

for (const name of readdirSync(dir)) {
  test("findings: " + name, () => {
    const c = JSON.parse(readFileSync(new URL(name, dir), "utf8"));
    assert.deepEqual(JSON.parse(JSON.stringify(SR.findings(c.model).map((f) => [f.code, f.key]))), c.findings);
  });
}

test("milestone state and slip", () => {
  const end = "2026-12-18", m = { plan: "2027-01-01", forecast: "2027-01-08" };
  assert.equal(SR.slip(m), 7);
  assert.equal(SR.milestoneState(m, end), "behind");
  assert.equal(SR.milestoneState({ ...m, deadline: "2027-01-07" }, end), "late");
  assert.equal(SR.milestoneState({ ...m, deadline: "2027-01-08" }, end), "behind");
  assert.equal(SR.milestoneState({ ...m, plan: "2026-12-17" }, end), "late");
  assert.equal(SR.milestoneState({ ...m, plan: end, forecast: end }, end), "onPlan");
  assert.equal(SR.milestoneState({ ...m, plan: "2026-12-01", done: true }, end), "done");
  assert.equal(SR.milestoneState({ ...m, forecast: m.plan }, end), "onPlan");
});

test("index: every element has a key, ids such as constructor included", () => {
  const index = SR.index({ overall: {}, summary: ["a"], next: [{ id: "constructor" }], budget: {}, sources: [{ name: "S" }] });
  assert.deepEqual([...index.keys()], ["overall:overall", "summary:1", "next:constructor", "budget:budget", "source:1"]);
  assert.equal(index.get("next:__proto__"), undefined);
});
