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
vm.runInContext(read("plugins/artifacts/skills/risk-board/assets/risk-board-data.js"), ctx);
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
  no(threat, "owner", "a\ud800"); yes(threat, "owner", null);
  yes(threat, "title", "x"); yes(threat, "title", null); yes(threat, "risk", "x"); no(threat, "risk", null); no(threat, "risk", " \n ");
  yes(threat, "category", "anything"); no(threat, "type", "opportunity"); no(threat, "raised", "2027-01-01"); no(threat, "id", "x");
  const named = { ...m, categories: [{ id: "a", name: "A" }] };
  assert.equal(RB.accepts(named, threat, "category", "a"), true);
  assert.equal(RB.accepts(named, threat, "category", "b"), false);
  assert.equal(RB.accepts(named, threat, "category", null), true);
});

test("a field of a risk being added, which the model does not hold yet", () => {
  const m = { meta: { title: "T" }, risks: [] };
  const yes = (f, v) => assert.equal(RB.accepts(m, undefined, f, v, true), true, `${f} ${v}`);
  const no = (f, v) => assert.equal(RB.accepts(m, undefined, f, v, true), false, `${f} ${v}`);
  yes("type", "threat"); no("type", null); no("type", "x"); yes("raised", null); yes("raised", "2027-01-01"); no("raised", "soon");
  yes("strategy", null); yes("strategy", "exploit"); yes("strategy", "avoid"); no("strategy", "x");
  no("risk", null); no("probability", null); yes("targetImpact", null);
});

test("a strategy of the other type cannot stand", () => {
  const risks = [{ id: "a", type: "threat", strategy: "avoid" }, { id: "b", type: "opportunity", strategy: "mitigate" }];
  assert.equal(RB.misfit({ risks }), "b");
  assert.equal(RB.misfit({ risks: risks.slice(0, 1) }), "");
});

test("a new risk: the cell it was asked on or the middle, the day, what the filters are set to", () => {
  const none = { category: "", owner: "" };
  assert.deepEqual(plain(RB.fresh({ meta: {}, risks: [] }, "threat", null, none)),
    { type: "threat", probability: 3, impact: 3, status: "open", raised: null, category: null, owner: null });
  assert.deepEqual(plain(RB.fresh({ meta: { scale: 4, date: "2027-01-01" }, risks: [] }, "opportunity", { p: 1, i: 4 }, { category: "c:tec", owner: "o:Bo" })),
    { type: "opportunity", probability: 1, impact: 4, status: "open", raised: "2027-01-01", category: "tec", owner: "Bo" });
  assert.equal(RB.fresh({ meta: { scale: 4 } }, "threat", null, none).impact, 3);
});
