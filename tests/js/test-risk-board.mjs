// The risk board's figures (assets/risk-board-data.js) against the cases the validator also runs, and what
// the page accepts as an edit. Run by tests/test-risk-board.sh (`node --test`).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const root = new URL("../../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
const ctx = { window: {}, console };
vm.createContext(ctx);
vm.runInContext(read("skills/risk-board/assets/risk-board-data.js"), ctx);
const RB = ctx.window.RB;
const plain = (v) => JSON.parse(JSON.stringify(v));

for (const c of JSON.parse(read("tests/fixtures/risk-board/parity/findings.json")).cases) {
  test("parity: " + c.name, () => {
    assert.deepEqual(plain(RB.levels(c.model)), c.levels);
    for (const r of c.model.risks) assert.deepEqual([RB.score(r), RB.level(c.model, RB.score(r))], c.scores[r.id]);
    assert.deepEqual(plain(RB.findings(c.model)).map((f) => [f.kind, f.id]), c.findings);
  });
}

test("the page accepts only what the validator would", () => {
  const m = { meta: { title: "T", scale: 4 }, risks: [] };
  const threat = { type: "threat" }, chance = { type: "opportunity" };
  const yes = (r, f, v) => assert.equal(RB.accepts(m, r, f, v), true, `${f} ${v}`);
  const no = (r, f, v) => assert.equal(RB.accepts(m, r, f, v), false, `${f} ${v}`);
  yes(threat, "probability", 4); no(threat, "probability", 5); no(threat, "impact", null); no(threat, "impact", "3"); no(threat, "impact", 1.5);
  yes(threat, "targetImpact", null); no(threat, "targetImpact", 0);
  yes(threat, "strategy", "mitigate"); no(threat, "strategy", "exploit"); yes(chance, "strategy", "exploit"); no(chance, "strategy", "avoid");
  yes(threat, "status", "occurred"); no(threat, "status", null); no(threat, "status", "done");
  yes(threat, "review", "2027-02-28"); no(threat, "review", "2027-02-30"); no(threat, "review", "0000-01-01");
  yes(threat, "response", "Promise<Receipt> is fine"); no(threat, "response", "<b>x</b>"); no(threat, "owner", "x".repeat(2001));
  no(threat, "owner", "a\ud800"); no(threat, "title", "x"); yes(threat, "owner", null);
});
