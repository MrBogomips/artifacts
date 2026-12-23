/* The steps the viewer took, so that the last one can be taken back, for a type that lists this file in the
   "shared" list of its metadata after shared/page/edit.js. A step is {key, before, after} by field; a run of
   arrow keys on one element is one step. A step whose element no longer holds what it set (undone in the
   Changes tab, a held answer adopted) is dropped. Elements are found through the type's "edits" lists. */
(function () {
  "use strict";
  const A = window.Artifact;
  const steps = [];
  let run = null; /* the key of the element the last step is a run of arrows on */

  const element = (model, key) => {
    const kind = key.slice(0, key.indexOf(":")), edits = A.typeMeta.edits || {};
    const path = Object.prototype.hasOwnProperty.call(edits, kind) ? edits[kind].list.split(".") : [];
    const list = path.length ? path.reduce((o, k) => (o || {})[k], model) || [] : [];
    return list.find((x) => x.id === key.slice(kind.length + 1));
  };
  /* `after` null is an element removed; the "+" of one added is not a field */
  const holds = (x, after) => (after === null ? !x
    : !!x && Object.keys(after).every((f) => f === "+" || (x[f] === undefined ? null : x[f]) === after[f]));

  /* forget every step of an element: its change was undone in the list of changes */
  function forget(key) {
    for (let i = steps.length - 1; i >= 0; i--) if (steps[i].key === key) steps.splice(i, 1);
    if (run === key) run = null;
  }

  /* drop the elements that no longer hold what the steps together set (a held answer adopted, a change
     undone elsewhere) */
  function prune(model) {
    const latest = new Map();
    steps.forEach((s) => latest.set(s.key, s.after && Object.assign({}, latest.get(s.key), s.after)));
    latest.forEach((after, key) => { if (!holds(element(model, key), after)) forget(key); });
    return steps.length;
  }

  /* set `patch` on the element through `change`; remember how to take it back when it was taken */
  function take(model, key, patch, change, arrows) {
    const x = element(model, key);
    if (!x) return false;
    const before = {}, after = {};
    Object.keys(patch).forEach((f) => {
      const was = x[f] === undefined ? null : x[f];
      if (was !== patch[f]) { before[f] = was; after[f] = patch[f]; }
    });
    if (!Object.keys(after).length) return false;
    prune(model);
    if (!change({ [key]: after })) return false;
    const last = steps[steps.length - 1];
    if (arrows && run === key && last) {
      Object.keys(before).forEach((f) => { if (!(f in last.before)) last.before[f] = before[f]; });
      Object.assign(last.after, after);
      /* back where the run began: nothing to take back */
      if (Object.keys(last.before).every((f) => last.before[f] === last.after[f])) {
        steps.pop();
        run = null;
        return true;
      }
    } else steps.push({ key, before, after });
    run = arrows ? key : null;
    return true;
  }

  /* an element added (`before` null) or removed (`after` null); `before` is what change() takes to undo it */
  function record(key, before, after) {
    steps.push({ key, before, after });
    run = null;
  }

  /* the model the page was saved as: after a Save the steps are of another one, and taking one back could
     not give back what the saved model no longer holds. True when steps were dropped for it */
  let saved = null;
  function rebase(base) {
    const dropped = saved !== null && saved !== base && steps.length > 0;
    if (saved !== null && saved !== base) { steps.length = 0; run = null; }
    saved = base;
    return dropped;
  }

  function back(model, change) {
    if (!prune(model)) return null;
    const step = steps[steps.length - 1];
    if (!change({ [step.key]: step.before })) return null;
    steps.pop();
    run = null;
    return step.key;
  }

  A.steps = { take, record, rebase, back, prune, forget, count: () => steps.length, endRun: () => { run = null; } };
})();
