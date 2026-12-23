// Tests of the differences a page hands over (shared/page/edit.js), run by tests/test-agile-board.sh in a
// vm with stubs: a change is a difference by key, going back removes it, a held answer is adopted over the
// base model, and a locked page changes nothing.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const root = new URL("../../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
const sample = () => JSON.parse(read("evals/agile-board/sample/booking.board.json"));
const plain = (x) => JSON.parse(JSON.stringify(x));

function load(locked = false) {
  const model = sample(), registered = {};
  const A = {
    base: model, model, t: (k) => k, esc: String, redraw() {}, on() {}, h() {}, save: null,
    typeMeta: { edits: JSON.parse(read("skills/agile-board/assets/agile-board.json")).edits },
    board: { locked: () => locked, register(spec) { registered.spec = spec; } }, panel: { tabs() {}, refresh() {} },
  };
  vm.runInContext(read("shared/page/edit.js"), vm.createContext({ window: { Artifact: A }, document: { addEventListener() {} } }));
  return A;
}

test("a change is a difference by key, and going back removes it", () => {
  const A = load();
  A.edit.change({ "item:2.3": { assignee: "pc" }, "rule:story": { value: 0.6 } });
  assert.deepEqual(plain(A.edit.current()), { "item:2.3": { assignee: "pc" }, "rule:story": { value: 0.6 } });
  A.edit.undo("rule:story");
  A.edit.change({ "item:2.3": { assignee: "gr" } });
  assert.equal(A.edit.count(), 0);
  assert.deepEqual(plain(A.model), sample());
});

test("null clears a field; missing and null are the same", () => {
  const A = load();
  A.edit.change({ "item:2.3": { release: null, estimate: null } });
  assert.deepEqual(plain(A.edit.current()), { "item:2.3": { release: null } });
});

test("fields the type does not declare are not carried", () => {
  const A = load();
  A.edit.change({ "item:2.3": { title: "other" } });
  assert.equal(A.edit.count(), 0);
});

test("a held answer is adopted over the base model, and dropped with it", () => {
  const A = load();
  A.edit.adopt({ "item:2.3": { sprint: "S4", pinned: true }, "item:gone": { sprint: "S1" } });
  assert.deepEqual(plain(A.edit.current()), { "item:2.3": { sprint: "S4", pinned: true } });
  A.edit.adopt({});
  assert.equal(A.edit.count(), 0);
});

test("a locked page changes nothing", () => {
  const A = load(true);
  A.edit.change({ "item:2.3": { assignee: "pc" } });
  assert.equal(A.edit.count(), 0);
});

test("what a held answer carries is checked: only objects, declared fields, plain values", () => {
  const A = load();
  A.edit.adopt({
    "item:2.3": "abc", "item:1.1": [1], "item:1.2": { assignee: { x: 1 }, nope: 1, status: ["a"] },
    "constructor:x": { sprint: "S1" }, "__proto__": { sprint: "S1" }, "item:2.1": { release: null, estimate: 3 },
    "item:2.2": { assignee: "<img src=x onerror=alert(1)>" }, "item:3.1": { size: NaN }, "item:3.2": { size: Infinity } });
  // the plain values stay (the page's type decides whether a value is a good one), the rest is dropped
  assert.deepEqual(plain(A.edit.current()), { "item:2.1": { release: null, estimate: 3 }, "item:2.2": { assignee: "<img src=x onerror=alert(1)>" } });
  A.edit.adopt("not an object");
  assert.equal(A.edit.count(), 0);
  A.edit.adopt(null);
  assert.equal(A.edit.count(), 0);
});

test("a type can refuse values it does not know (A.edit.accepts)", () => {
  const A = load();
  A.edit.accepts = (key, field, value) => field !== "estimate" || (typeof value === "number" && value >= 0);
  A.edit.adopt({ "item:2.3": { estimate: "x", assignee: "pc" }, "item:2.1": { estimate: 4 } });
  assert.deepEqual(plain(A.edit.current()), { "item:2.3": { assignee: "pc" }, "item:2.1": { estimate: 4 } });
});

test("ids that are names of Object.prototype are ordinary ids in a difference", () => {
  const A = load();
  const base = { items: [{ id: "toString", status: "todo" }, { id: "constructor" }], estimation: { rules: [] } };
  A.base = base;
  A.model = { items: [{ id: "constructor", status: "done" }], estimation: { rules: [] } };   // toString left the model
  assert.deepEqual(plain(A.edit.current()), { "item:constructor": { status: "done" } });
});

test("a type can refuse a whole model (A.edit.refusal): a change, an undo and a held answer leave the last good one", () => {
  const A = load();
  A.edit.refusal = (m) => (m.items.some((x) => x.assignee === "pc") ? "" : "someone must be pc");
  A.edit.change(Object.fromEntries(A.model.items.filter((x) => x.assignee === "pc").map((x) => ["item:" + x.id, { assignee: "gr" }])));
  assert.equal(A.edit.count(), 0);
  assert.equal(A.edit.refused(), "someone must be pc");
  assert.notEqual(A.edit.change({ "item:2.3": { assignee: "pc" } }), false);
  assert.equal(A.edit.refused(), "");
  const others = Object.fromEntries(A.model.items.filter((x) => x.assignee === "pc" && x.id !== "2.3").map((x) => ["item:" + x.id, { assignee: "gr" }]));
  A.edit.change(others);
  A.edit.undo("item:2.3");
  assert.deepEqual(plain(A.edit.current())["item:2.3"], { assignee: "pc" });
  assert.equal(A.edit.refused(), "someone must be pc");
  A.edit.adopt(others);
  assert.equal(A.edit.count(), 0);
});
