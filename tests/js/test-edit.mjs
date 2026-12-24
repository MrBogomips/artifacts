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
    typeMeta: { edits: JSON.parse(read("plugins/artifacts/skills/agile-board/assets/agile-board.json")).edits },
    board: { locked: () => locked, register(spec) { registered.spec = spec; } }, panel: { tabs() {}, refresh() {} },
  };
  vm.runInContext(read("plugins/artifacts/shared/page/edit.js"), vm.createContext({ window: { Artifact: A }, document: { addEventListener() {} } }));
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

/* ---------- elements added and removed: the cases tests/py/test_edits.py runs on read_back.py ---------- */

const shared = JSON.parse(read("tests/fixtures/edits/cases.json"));
const copy = (x) => JSON.parse(JSON.stringify(x));

function page({ locked = false, kinds = shared.kinds, base = shared.base } = {}) {
  const A = load(locked);
  A.typeMeta = { edits: copy(kinds) };
  A.base = A.model = copy(base);
  return A;
}

for (const c of shared.cases) {
  test(`shared case: ${c.name}`, () => {
    const A = page();
    if (c.held) A.edit.adopt(copy(c.held));
    for (const step of c.steps || []) {
      if (step.undo) A.edit.undo(step.undo);
      else A.edit.change(copy(step.change));
    }
    assert.deepEqual(plain(A.edit.current()), c.edits);
    assert.deepEqual(plain(A.model), c.model);
    assert.equal(A.edit.count(), Object.keys(c.edits).length);
    /* held by the board, taken again after a reload and handed over: nothing is lost, to the letter */
    const handed = JSON.stringify(A.edit.current()), again = page();
    again.edit.adopt(JSON.parse(handed));
    assert.equal(JSON.stringify(again.edit.current()), handed);
    assert.deepEqual(plain(again.model), c.model);
    assert.equal(JSON.stringify(again.edit.clean(JSON.parse(handed))), handed);
  });
}

test("a type that declares neither adds nor removes nothing", () => {
  const A = page({ kinds: { item: { list: "items", fields: ["name"] } } });
  assert.equal(A.edit.add("item", { name: "N" }), false);
  assert.equal(A.edit.remove("item:R-01"), false);
  A.edit.change({ "item:R-01": null, "item:R-09": { "+": true, name: "N" } });
  A.edit.adopt({ "item:R-01": null, "item:R-09": { "+": true, name: "N" } });
  assert.deepEqual(plain(A.model), shared.base);
});

test("a new id goes on the model's own series and is never one given before", () => {
  const A = page();
  const values = { name: "N", lane: "x", start: "2026-01-01", end: "2026-01-02" };
  A.edit.remove("item:R-03");
  assert.equal(A.edit.add("item", values), "R-04");
  assert.equal(A.edit.remove("item:R-04"), true);
  assert.equal(A.edit.add("item", values), "R-05");
  assert.equal(A.edit.add("milestone", { name: "M", date: "2026-01-01" }), "milestone-1");
  assert.equal(A.edit.add("milestone", { name: "M", date: "2026-01-01" }), "milestone-2");
  assert.equal(A.edit.remove("item:nope"), false);
  const B = page({ base: { ...shared.base, items: [{ id: "A-009", name: "n" }] } });
  assert.equal(B.edit.add("item", values), "A-010");
});

test("a locked page and a refused model add and remove nothing", () => {
  const locked = page({ locked: true });
  assert.equal(locked.edit.add("item", { name: "N" }), false);
  assert.equal(locked.edit.remove("item:R-01"), false);
  const A = page();
  A.edit.refusal = (m) => (m.items.length === 3 ? "" : "three");
  assert.equal(A.edit.add("item", { name: "N" }), false);
  assert.equal(A.edit.remove("item:R-01"), false);
  assert.equal(A.edit.refused(), "three");
});

test("a held addition the type would not take is dropped whole", () => {
  const A = page();
  A.edit.accepts = (key, field, v, added) => !(added && field === "name" && v === null) && v !== "bad";
  const good = { "+": true, name: "N", lane: "x", start: "2026-01-01", end: "2026-01-02" };
  A.edit.adopt({ "item:R-04": { ...good, name: null }, "item:R-05": { ...good, lane: "bad" }, "item:R-06": good });
  assert.deepEqual(Object.keys(A.edit.current()), ["item:R-06"]);
});

test("the list of changes names what was added and removed, each with its Undo", () => {
  let tab = null;
  const model = copy(shared.base);
  const A = { base: model, model, t: (k) => k, esc: String, redraw() {}, on(n, f) { if (n === "init") this.init = f; }, save: null,
    h: () => ({ setAttribute() {}, firstChild: { setAttribute() {} }, lastChild: {} }), typeMeta: { edits: shared.kinds },
    board: { locked: () => false, register() {} }, panel: { tabs(list) { tab = list[0]; }, refresh() {} } };
  vm.runInContext(read("plugins/artifacts/shared/page/edit.js"), vm.createContext({ window: { Artifact: A },
    document: { addEventListener() {}, getElementById: () => null, querySelector: () => ({ insertBefore() {}, querySelector: () => null }) } }));
  A.init();
  A.edit.labels.element = (key, x) => (x ? x.name : key);
  A.edit.remove("item:R-02");
  A.edit.add("item", { name: "Fresh" });
  const html = tab.draw();
  assert.match(html, /<b>Two<\/b><div>Removed<\/div>.*data-undo="item:R-02"/);
  assert.match(html, /<b>Fresh<\/b><div>Added<\/div>.*data-undo="item:R-04"/);
});

test("an id is not given again, however its element left, nor one a comment names", () => {
  const A = page(), values = { name: "N", lane: "x", start: "2026-01-01", end: "2026-01-02" };
  A.edit.change({ "item:R-09": { "+": true, ...values } });
  A.edit.change({ "item:R-09": null });
  assert.equal(A.edit.add("item", values), "R-10");
  A.board.commented = () => ["item:R-20", "milestone:milestone-3", "item:__proto__"];
  assert.equal(A.edit.add("item", values), "R-21");
  assert.equal(A.edit.add("milestone", { name: "M", date: "2026-01-01" }), "milestone-4");
});

test("an id after a very long number is the next one, to the digit", () => {
  const A = page({ base: { ...shared.base, items: [{ id: "T20261223183749123456", name: "n" }] } });
  const values = { name: "N", lane: "x", start: "2026-01-01", end: "2026-01-02" };
  assert.equal(A.edit.add("item", values), "T20261223183749123457");
});
