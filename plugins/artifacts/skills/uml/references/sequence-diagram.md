# Sequence diagram model

A model is one JSON object, `<name>.sequence.uml.json`. It holds data only: no HTML, CSS, SVG, script, coordinate or message number (`x`, `y`, `position`, `style` and `number` are rejected). The page numbers the messages in drawing order and lays out columns and rows itself.

## Contents

- [Modelling from a source](#modelling-from-a-source)
- [Fields](#fields)
- [Steps](#steps)
- [Activations and replies](#activations-and-replies)
- [Found, lost, create, destroy](#found-lost-create-destroy)
- [Fragments](#fragments)
- [Interactions, `ref` and gates](#interactions-ref-and-gates)
- [Notes and states](#notes-and-states)
- [Boxes](#boxes)
- [Example](#example)

## Modelling from a source

- Nest what a call triggers in its `steps` and write what it returns as its `reply`; never list calls flat. The activation bars and the replies follow from the nesting.
- One participant per object, service or party taking part; a person is an `actor`. Group participants in `boxes` only for the modules, bounded contexts, tiers or organisations the source names, at most sixteen.
- A sub-flow told once and used several times is its own interaction, referenced with `ref`.
- A constraint the reader must see is a note with a stereotype; a state the source names is a state invariant.

By source:
- **Code.**
  - Name a participant by its role: `orderService : OrderService` gives `name` and `type`.
  - Each call is a `sync` message nesting the calls it makes, the return value as its `reply`.
  - Callbacks, events and queue publishes are `async`; `new` of a participant is a `create`.
  - Branches are `alt` or `opt`, loops `loop`, an early return or a thrown error that ends the flow `break`, a transaction or a lock `critical`, concurrent tasks `par`.
- **API or protocol description.** One participant per party; a request and its response are a `sync` message with a `reply`; notifications are `async`; status-code branches are an `alt`.
- **Logs or traces.**
  - Order by timestamp and nest by span or correlation id: a call made while handling another goes in that message's `steps`.
  - A call whose caller is outside the trace is `found`; a message whose receiver never answers and is out of scope is `lost`; an identical sequence repeated is a `loop`.
- **Prose.** Actors come from the people, participants from the systems and modules; numbered steps keep their order. "If", "otherwise", "when" give `alt` or `opt`; "for each", "until" give `loop`; "at the same time" gives `par`.

## Fields

| Field | Type | Meaning |
|---|---|---|
| `title` | text | required; the page heading |
| `description` | text | optional; under the heading |
| `boxes` | list | optional; at most 16 `{ "id", "label" }` |
| `participants` | list | required; each `{ "name", "kind", "type", "box", "stereotypes" }` |
| `interactions` | list | required; each `{ "name", "gates", "steps" }` |

A participant: `name` is unique and is what steps refer to; `kind` is `lifeline` or `actor`; `type` (optional) is the class, service or role shown under the name; `box` (optional) is the `id` of a box; `stereotypes` (optional) is a list of words, drawn as «word» chips. The order of `participants` is the order of the columns, left to right; a box's participants are kept together.

An interaction: `name` is unique; `steps` is the ordered list; `gates` (optional) lists the entry and exit points other interactions may use. The first interaction is the main one; the others are drawn below it, each in its own frame, and are meant to be referenced.

The columns of an interaction are the participants its steps name, in model order, so a participant used only in one interaction is not drawn in the others.

## Steps

Steps are a tree. Each step is exactly one of:

| Step | Fields |
|---|---|
| message | `message` (label), `kind`, `from`, `to`, `found`, `lost`, `fromGate`, `toGate`, `steps`, `reply` |
| fragment | `fragment` (operator), `operands` |
| ref | `ref` (interaction name), `over`, `in`, `out`, `external` |
| note | `note` (text), `leftOf`, `rightOf` or `over`, `stereotype` |
| state | `state` (text), `on` |
| destroy | `destroy` (participant), `by` |

A message `kind` is `sync` (the sender waits), `async` (it does not) or `create` (see below). `from` and `to` name participants.

## Activations and replies

A message holds in `steps` what its receiver does while it handles it. The receiver is drawn active, with an activation bar, from the message to the end of those steps; calls made by the receiver start from the bar. A `sync` message can carry `reply`: a label, or `true` for an unlabelled reply, drawn from the receiver back to the sender after the nested steps. So bars and replies are balanced by construction.

```json
{ "message": "find(id)", "kind": "sync", "from": "Service", "to": "Repository",
  "steps": [ { "message": "select", "kind": "sync", "from": "Repository", "to": "Database", "reply": "row" } ],
  "reply": "order" }
```

A reply returns to the sender, so a `sync` message that is `found` or comes from a gate (`fromGate`) has no `reply`: the validator rejects it. A message to itself has `from` equal to `to`; its `steps` nest a second bar on the same lifeline. Only `sync` carries a `reply`; `async` may carry `steps`.

## Found, lost, create, destroy

- **Found:** `"found": true`, no `from`: the sender is outside the diagram (a timer, an unknown caller). Drawn from a filled dot on the left edge of the `sd` frame, like an unnamed gate.
- **Lost:** `"lost": true`, no `to`: the receiver is outside the diagram or never answers. Drawn into a filled dot on the right edge of the `sd` frame.
- **Create:** `"kind": "create"` with `from` and `to`; no `steps`, no `reply`. The receiver is drawn from that row: a participant that is created appears in no earlier step of its interaction.
- **Destroy:** the step `{ "destroy": "Name", "by": "Other" }` ends the lifeline with a cross; with `by`, a «destroy» message goes from `by` to the cross; without it only the cross is drawn. No later step may name the participant.

## Fragments

`{ "fragment": "<operator>", "operands": [ { "guard": "...", "steps": [...] } ] }`. Operators:

| Operator | Operands | Use for |
|---|---|---|
| `alt` | one or more | if / else, one operand runs |
| `opt` | exactly one | an optional part |
| `loop` | exactly one | a repetition (guard: the condition) |
| `par` | one or more | concurrent parts |
| `break` | exactly one | an early exit that ends the enclosing flow |
| `critical` | exactly one | a part that cannot be interrupted (a transaction, a lock) |

A `guard` is plain text; the page draws it in brackets. An operand has at least one step. Fragments nest to any depth.

## Interactions, `ref` and gates

A `ref` step draws another interaction as a frame over the lifelines it covers:

```json
{ "ref": "Send receipt", "over": ["Notifier", "Mailer"],
  "in": [ { "gate": "receipt", "from": "Orders", "message": "receipt", "kind": "async" } ],
  "out": [ { "gate": "sent", "to": "Orders", "message": "receipt sent", "kind": "async" } ] }
```

`over` lists the participants the frame covers (at least one). `in` passes a message into the referenced interaction through a gate; `out` receives one from it. Each entry has `gate`, `message`, `kind` (`sync` or `async`, `async` when left out) and `from` (in `in`) or `to` (in `out`). The referenced interaction declares its gates in `gates`, and inside it a message uses `fromGate` (enters from the frame's left edge, with `to`) or `toGate` (leaves through the right edge, with `from`):

```json
{ "name": "Send receipt", "gates": ["receipt", "sent"],
  "steps": [ { "message": "receipt", "kind": "async", "fromGate": "receipt", "to": "Notifier" } ] }
```

A `ref` to an interaction the model does not hold needs `"external": true`; its gates are then not checked. An interaction cannot reference itself, directly or through others.

## Notes and states

A note is placed `leftOf` or `rightOf` one participant, or `over` a list of participants, and may carry a `stereotype` (drawn as a «word» chip). A state invariant is `{ "state": "Paid", "on": "Order" }`, a rounded box on the lifeline.

## Boxes

A box is a labelled zone around the participants that name it: a module, a bounded context, a tier, an organisation. At most 16; the five group colors cycle from the sixth. A participant with no `box` in a diagram that has boxes is drawn neutral (an external system, a client); with no boxes at all every participant takes the accent.

## Example

```json
{
  "title": "Order lookup and receipt",
  "description": "One request, from the controller down to the database, and the receipt that follows",
  "boxes": [ { "id": "web", "label": "Web" }, { "id": "core", "label": "Core" } ],
  "participants": [
    { "name": "Client", "kind": "actor" },
    { "name": "Controller", "kind": "lifeline", "type": "OrderController", "box": "web", "stereotypes": ["api"] },
    { "name": "Service", "kind": "lifeline", "type": "OrderService", "box": "core" },
    { "name": "Repository", "kind": "lifeline", "type": "OrderRepository", "box": "core" },
    { "name": "Mailer", "kind": "lifeline", "type": "Mailer" }
  ],
  "interactions": [
    {
      "name": "Get order",
      "steps": [
        { "message": "GET /orders/1", "kind": "sync", "from": "Client", "to": "Controller",
          "steps": [
            { "message": "find(1)", "kind": "sync", "from": "Controller", "to": "Service",
              "steps": [
                { "message": "byId(1)", "kind": "sync", "from": "Service", "to": "Repository", "reply": "order or null" },
                { "fragment": "alt", "operands": [
                  { "guard": "order found", "steps": [
                    { "ref": "Send receipt", "over": ["Mailer"],
                      "in": [ { "gate": "receipt", "from": "Service", "message": "mail receipt", "kind": "async" } ] } ] },
                  { "guard": "not found", "steps": [
                    { "note": "The service never returns a partial order", "over": ["Service"], "stereotype": "rule" },
                    { "message": "NotFound", "kind": "async", "from": "Service", "lost": true } ] }
                ] }
              ],
              "reply": "order" }
          ],
          "reply": "200 order" }
      ]
    },
    {
      "name": "Send receipt",
      "gates": ["receipt"],
      "steps": [
        { "message": "receipt", "kind": "async", "fromGate": "receipt", "to": "Mailer",
          "steps": [ { "message": "queue", "kind": "sync", "from": "Mailer", "to": "Mailer", "reply": true } ] }
      ]
    }
  ]
}
```
