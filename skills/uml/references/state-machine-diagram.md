# UML state machine diagram model

The file the skill writes: `<name>.state.uml.json`, plain JSON holding data only. The validator rejects any field not listed below, and any position, size or style.

## Modelling from a source

- **A description of an object's life** ("an order is placed, then paid, then shipped"). Each stage is a state named for the condition (`Placed`, `On hold`), not for the action; each event that moves the object between stages is a transition with its `trigger`. The start is an `initial` pseudostate with a transition to the first state, the end a `final`.
- **A list of statuses with allowed changes**, a status column and its workflow, or an enum with a transition table. One state per status, one transition per allowed change, the column that says what causes the change is the `trigger`. A status reached by two ways is one state with two incoming transitions.
- **Code** (a status enum with a switch, a state pattern, a workflow definition). States from the cases, transitions from the assignments, a `guard` from each condition, an `effect` from the call made on the way.
- **Behaviour that runs in parallel** ("while the goods are picked, the payment is taken") is a composite state with two regions; a stage with sub-stages is a composite state with one set of states inside it. Use a `fork` and a `join` to enter and leave the regions together, or enter the composite state and let each region start at its own `initial`.
- Name states for conditions, triggers for events, effects for actions; add activities (`entry`, `do`, `exit`), guards and pseudostates only when the source says so. Do not invent states to make the diagram look fuller: ask when a status or an event is unclear.

## Fields

```text
model        title (required), description, states (required, at least one), transitions
state        id (required, unique), name (required for a state), kind, parent, region, entry, do, exit, internal, stereotypes, submachine
transition   id, from, to (required, state ids), trigger, guard, effect
```

Every field except those marked required is optional.

- `title` becomes the page title and heading; `description`, when present, appears under it.
- `id` names a state in the model and is never drawn; `name` is the text on the page.
- `kind` is `state` (the default) or a pseudostate, listed below. A pseudostate has a `name` only for an entry point and an exit point, and no activities.
- `entry`, `do` and `exit` are the activities of a state: what it does when entered, while it lasts and when left; each is one line of text, drawn as a row `entry / text`. `internal` is a list of internal transitions, each written `trigger / effect`.
- `stereotypes` is a list of words without the guillemets: `["external"]` is drawn as a chip reading «external».
- `submachine` names the state machine a state stands for; the state is drawn with an `include / <name>` row and the submachine mark. It holds no states of its own.
- `trigger`, `guard` and `effect` of a transition are drawn as `trigger [guard] / effect`; the guard is written without brackets.

## Pseudostates

| `kind` | Drawn | Meaning |
|---|---|---|
| `initial` | filled circle | where the machine, or a region, starts; one outgoing transition, no trigger |
| `final` | circle with a filled core | the end; nothing leaves it |
| `terminate` | cross | the machine stops at once; nothing leaves it |
| `choice` | diamond | a decision taken when the transition arrives; each outgoing transition has a guard |
| `junction` | small filled circle | joins or splits transitions that share a path |
| `fork`, `join` | bar | split into parallel regions (one in, two or more out); wait for all of them (two or more in, one out) |
| `shallowHistory`, `deepHistory` | circle with `H` or `H*` | the state last active in the composite state (`H*`: down to the deepest level) |
| `entryPoint`, `exitPoint` | circle on the border; circle with a cross | a named way into or out of a composite state; they take a `parent` and a `name` |

Nothing enters an `initial`; nothing leaves a `final` or a `terminate`; no transition out of an `initial`, `choice`, `junction`, `fork` or a history carries a trigger.

## Composite states and regions

`parent` is the id of the composite state a state sits in; a state with children is a composite state, drawn as a frame with its name at the top and its activities under the name. A composite state may hold composite states, to any depth, but not a submachine state's content. `region` splits a composite state into regions that run in parallel: every state inside names its region (`Picking`, `Payment`), the regions are drawn separated by a dashed line, and each region has at most one `initial` and one history. A composite state without `region` has a single region. An entry point and an exit point belong to the composite state itself, not to a region.

## Transitions

`from` and `to` are state ids. A transition joins two states, or a state and a pseudostate; it may leave or enter a composite state as a whole, or a state inside it from outside. It does not join a composite state to a state inside it. A transition from a state to itself (a self transition) is drawn as a loop, and only a simple state may have one; to say that a composite state reacts without leaving, use an `internal` transition.

## Example

```json
{
  "title": "Online shop: the life of an order",
  "description": "An order from the cart to delivery: payment and picking run together inside Fulfilment, which can be put on hold and resumed.",
  "states": [
    {"id": "start", "kind": "initial"},
    {"id": "placed", "name": "Placed", "entry": "send confirmation", "exit": "release the cart", "internal": ["edit items / recalculate total"]},
    {"id": "split", "kind": "fork"},
    {"id": "fulfilment", "name": "Fulfilment", "entry": "open pick list", "exit": "close pick list"},
    {"id": "pick-start", "kind": "initial", "parent": "fulfilment", "region": "Picking"},
    {"id": "picking", "name": "Picking", "parent": "fulfilment", "region": "Picking", "do": "scan items"},
    {"id": "packed", "name": "Packed", "parent": "fulfilment", "region": "Picking"},
    {"id": "awaiting", "name": "Awaiting payment", "parent": "fulfilment", "region": "Payment"},
    {"id": "check", "kind": "choice", "parent": "fulfilment", "region": "Payment"},
    {"id": "paid", "name": "Paid", "parent": "fulfilment", "region": "Payment"},
    {"id": "history", "kind": "deepHistory", "parent": "fulfilment", "region": "Picking"},
    {"id": "reopen", "name": "reopen", "kind": "entryPoint", "parent": "fulfilment"},
    {"id": "declined", "name": "declined", "kind": "exitPoint", "parent": "fulfilment"},
    {"id": "merge", "kind": "join"},
    {"id": "shipped", "name": "Shipped", "submachine": "Carrier tracking", "stereotypes": ["external"]},
    {"id": "delivered", "name": "Delivered", "internal": ["rate / store rating"]},
    {"id": "hold", "name": "On hold", "do": "wait for the customer"},
    {"id": "refunded", "name": "Refunded"},
    {"id": "closed", "kind": "junction"},
    {"id": "cancelled", "name": "Cancelled"},
    {"id": "done", "kind": "final"},
    {"id": "purged", "kind": "terminate"}
  ],
  "transitions": [
    {"from": "start", "to": "placed"},
    {"from": "placed", "to": "placed", "trigger": "update address"},
    {"from": "placed", "to": "split", "trigger": "checkout"},
    {"from": "split", "to": "picking"},
    {"from": "split", "to": "awaiting"},
    {"from": "pick-start", "to": "picking"},
    {"from": "picking", "to": "packed", "trigger": "items scanned"},
    {"from": "awaiting", "to": "check", "trigger": "payment answer"},
    {"from": "check", "to": "paid", "guard": "approved"},
    {"from": "check", "to": "declined", "guard": "declined"},
    {"from": "packed", "to": "merge"},
    {"from": "paid", "to": "merge"},
    {"from": "merge", "to": "shipped"},
    {"from": "fulfilment", "to": "hold", "trigger": "customer asks to wait"},
    {"from": "hold", "to": "history", "trigger": "customer is back"},
    {"from": "declined", "to": "cancelled", "effect": "notify the customer"},
    {"from": "cancelled", "to": "reopen", "trigger": "customer retries"},
    {"from": "reopen", "to": "awaiting"},
    {"from": "shipped", "to": "delivered", "trigger": "carrier confirms"},
    {"from": "delivered", "to": "refunded", "trigger": "return accepted", "effect": "refund the payment"},
    {"from": "delivered", "to": "closed", "trigger": "after 30 days"},
    {"from": "refunded", "to": "closed"},
    {"from": "closed", "to": "done"},
    {"from": "cancelled", "to": "purged", "trigger": "after 90 days"}
  ]
}
```
