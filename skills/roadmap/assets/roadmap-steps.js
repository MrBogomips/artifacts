/* roadmap-steps.js: the steps a drag or the keyboard took, so that the last one can be taken back. A step is
   {key, before, after} by field; a run of arrow keys on one element is one step. A step whose element no
   longer holds what it set (undone in the Changes tab, a held answer adopted) is dropped. */
(function () {
  "use strict";
  const RM = (window.RM = window.RM || {});
  const steps = [];
  let run = null; /* the key of the element the last step is a run of arrows on */

  const element = (model, key) => {
    const list = key.startsWith("item:") ? model.items : model.milestones || [];
    return list.find((x) => x.id === key.slice(key.indexOf(":") + 1));
  };
  const holds = (x, after) => !!x && Object.keys(after).every((f) => (x[f] === undefined ? null : x[f]) === after[f]);

  function prune(model) {
    const seen = new Set(), gone = new Set();
    for (let i = steps.length - 1; i >= 0; i--) {
      const s = steps[i];
      if (seen.has(s.key)) continue;
      seen.add(s.key);
      if (!holds(element(model, s.key), s.after)) gone.add(s.key);
    }
    for (let i = steps.length - 1; i >= 0; i--) if (gone.has(steps[i].key)) steps.splice(i, 1);
    if (gone.size) run = null;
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
    } else steps.push({ key, before, after });
    run = arrows ? key : null;
    return true;
  }

  function back(model, change) {
    if (!prune(model)) return null;
    const step = steps[steps.length - 1];
    if (!change({ [step.key]: step.before })) return null;
    steps.pop();
    run = null;
    return step.key;
  }

  RM.steps = { take, back, prune, count: () => steps.length, endRun: () => { run = null; } };
})();
