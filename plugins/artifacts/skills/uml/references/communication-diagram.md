# Communication diagram model

A model is one JSON object, `<name>.communication.uml.json`. It holds data only: no HTML, CSS, SVG, script, coordinate or message number (`x`, `y`, `position`, `style` and `number` are rejected). The page numbers the messages from their order and nesting, derives the links from who talks to whom, and lays the diagram out itself.

## Contents

- [Fields](#fields)
- [Messages and nesting](#messages-and-nesting)
- [Numbering](#numbering)
- [Links](#links)
- [Labels](#labels)
- [Modelling from a source](#modelling-from-a-source)
- [From a sequence model](#from-a-sequence-model)
- [Example](#example)

## Fields

| Field | Type | Meaning |
|---|---|---|
| `title` | text | required; the page heading |
| `description` | text | optional; under the heading |
| `boxes` | list | optional; at most 16 `{ "id", "label" }` |
| `lifelines` | list | required, at least two; each `{ "name", "kind", "type", "box", "stereotypes" }` |
| `links` | list | optional; each `{ "from", "to" }` |
| `messages` | list | required, at least one step |

A lifeline: `name` is unique and is what messages and links refer to; `kind` is `lifeline` (the default, drawn as an instance box) or `actor` (a stick figure with its name under it); `type` (optional) is the class, service or role, drawn `name : Type` (the name alone without it); `box` (optional) is the `id` of a box; `stereotypes` (optional) is a list of words, drawn as chips. A box is a labelled zone around the lifelines that name it: a module, a tier, a bounded context; the five group colors cycle from the sixth. A lifeline with no `box` in a diagram that has boxes is drawn neutral with a dashed outline; with no boxes at all every lifeline takes the accent.

## Messages and nesting

A step is one of:

| Step | Fields |
|---|---|
| message | `message` (label), `kind` (`sync` or `async`), `from`, `to`, `guard` or `iteration`, `reply`, `steps` |
| concurrent | `concurrent`: a list of 2 to 26 messages |

`from` and `to` name lifelines; a message to itself has `from` equal to `to`. `steps` holds what is sent while the receiver handles the message, in order; the sender of a nested message is not constrained, so a call chain `A -> B -> C` nests `B -> C` under `A -> B`. A `sync` message may carry `reply`: a label, or `true` for an unlabelled reply, drawn dashed from the receiver back to the sender; an `async` message has none. A message has at most one of `guard` (a condition, plain text, drawn in brackets) and `iteration` (a repetition, drawn `*` and the text in brackets; the empty string `""` draws a bare `*`).

A concurrent step runs its branches at the same time: each branch is exactly one message, which may nest its own `steps`. Sequential messages inside one branch are not modelled; nest them or split the diagram.

## Numbering

Never written in the model. Top-level messages are `1`, `2`, `3` in model order; a message nested under message `n` is `n.1`, `n.2`; the branches of the concurrent step at position `k` (counted like a message) are `ka`, `kb`, ..., and what a branch nests is `ka.1`. A reply takes the number of its call. Validation errors name a message by these numbers (`message 1.2a "charge(total)"`).

## Links

Two lifelines that exchange a message are joined by one link, drawn with all their messages beside its middle (one arrow per direction and kind, the labels stacked in number order). You declare a link only when it carries no message; a link declared for a pair that does exchange messages changes nothing. A pair is declared at most once, whichever way round; a link from a lifeline to itself is allowed.

## Labels

A message reads `<number>[ [guard]|*[iteration]]: <message>`, the number, guard and iteration in the data face; a reply reads `<number>: <reply label>`, or `<number>` alone for `true`. The page offers three detail levels (all messages, numbers only, links only) and a Replies switch; none changes the model.

## Modelling from a source

- A participant (an object, a service, a user) becomes a **lifeline**; a person or an external agent becomes an `actor`.
- A call becomes a **message** from the caller to the callee, in call order; the calls the callee makes while handling it nest under it in `steps`. A call that returns a value is `sync` with a `reply`; a fire-and-forget call, an event or a queue message is `async`.
- A condition around a call becomes a **guard** on that message; a loop around it an **iteration** with the loop's condition as its text.
- Work that runs at the same time (parallel tasks, a fork) becomes a **concurrent** step of one message per branch.
- A module, a layer or a bounded context becomes a **box**.
- Declare a link only when it carries no message ([Links](#links)); never write a number ([Numbering](#numbering)).

## From a sequence model

Run `python3 "${CLAUDE_PLUGIN_ROOT}/skills/uml/scripts/from_sequence.py" <name>.sequence.uml.json --out <model path>` (`--interaction <name>` for one other than the first) and do not rewrite the result by hand. An invalid sequence model prints its errors and writes nothing; an existing output is kept unless you add `--force`, only when the user is replacing that diagram. The script lists what it dropped: relay the list in your report. A later change edits the communication model, not the sequence one, unless the user asks to convert again.

How the script maps the sequence model, for when a converted model needs a change: participants become lifelines (a `create` message becomes `async`), boxes stay boxes, messages keep their order and nesting. A `loop` operand's guard becomes the iteration of the messages in it, an `opt`, `alt`, `break` or `critical` operand's guard their guard (the innermost fragment wins), and a `par` fragment a concurrent step with one branch per top-level message of its operands. What has no counterpart is dropped and listed with its path in the sequence model: notes, state invariants, `ref` steps, destroy steps, gates, found and lost messages (their nested messages are kept), a guard displaced by an inner one, the order inside a `par` operand and the other interactions.

## Example

```json
{
  "title": "Order lookup",
  "description": "Who talks to whom while an order is looked up and its receipt sent",
  "boxes": [ { "id": "web", "label": "Web" }, { "id": "core", "label": "Core" } ],
  "lifelines": [
    { "name": "client", "kind": "actor" },
    { "name": "ctrl", "type": "OrderController", "box": "web", "stereotypes": ["api"] },
    { "name": "orders", "type": "OrderService", "box": "core" },
    { "name": "repo", "type": "OrderRepository", "box": "core" },
    { "name": "mail", "type": "Mailer" },
    { "name": "audit", "type": "AuditLog" }
  ],
  "links": [ { "from": "orders", "to": "audit" } ],
  "messages": [
    { "message": "GET /orders/1", "kind": "sync", "from": "client", "to": "ctrl", "reply": "200 order",
      "steps": [
        { "message": "find(1)", "kind": "sync", "from": "ctrl", "to": "orders", "reply": "order",
          "steps": [
            { "message": "byId(1)", "kind": "sync", "from": "orders", "to": "repo", "reply": "row" },
            { "message": "load()", "kind": "sync", "from": "orders", "to": "orders", "guard": "cache miss" },
            { "concurrent": [
              { "message": "receipt(order)", "kind": "async", "from": "orders", "to": "mail" },
              { "message": "touch(order)", "kind": "sync", "from": "orders", "to": "repo", "iteration": "each line" }
            ] }
          ] }
      ] }
  ]
}
```
