# UML activity diagram model

The file the skill writes: `<name>.activity.uml.json`, plain JSON holding data only. The validator rejects any field not listed below, and any position, size or style.

## Modelling from a source

- **A process description or procedure** ("the customer places an order, the shop validates it, the warehouse packs it"). Each step is an action named with a verb phrase; each actor or department that performs steps is a partition (a swimlane), and every node names the partition that performs it. Steps in order are flows; "if ... otherwise" is a `decision` with a guard on each outgoing flow; "at the same time" is a `fork` closed by a `join`.
- **User stories or a use case's scenario.** The main scenario is the straight path from `initial` to `final`; each alternative or exception is a branch from a `decision`, ending in its own `final` or `flowFinal`. Roles become partitions only when the source says who does what.
- **Code** (a function, a workflow definition, a job pipeline). Calls become actions (`call` for one that is itself an activity), conditions become decisions with the condition as guard, parallel branches become forks, a loop becomes a flow back to a `merge`.
- **Data passed between steps** (a document, an order, a parcel) is an `object` node; a value handed to a step by name is a pin (`outputs` of one action, `inputs` of the next). The flows that carry either are `object` flows.
- Do not invent steps to make the diagram look fuller: ask when a step, a condition or an actor is unclear.

## Fields

```text
model       title (required), description, partitions (at most sixteen), nodes (required, at least one), flows, regions
partition   id (required, unique), name (required)
node        id (required, unique), kind (default action), name, partition, stereotypes, inputs, outputs, state
flow        id, from, to (required, node ids), kind, guard, weight, interrupting, fromPin, toPin
region      id (required, unique), name, nodes (required, node ids)
```

Every field except those marked required is optional.

- `title` becomes the page title and heading; `description`, when present, appears under it.
- `id` names an element in the model and is never drawn; `name` is the text on the page. A model with partitions: every node names its partition, one column per partition in the order listed, each in a group color.
- `stereotypes` is a list of words without the guillemets, drawn as a chip.

## Nodes

| `kind` | Drawn | Needs |
|---|---|---|
| `action` | rounded box | a `name`; may have pins |
| `call` | rounded box with a rake | a `name`: an action that is itself an activity; may have pins |
| `send`, `accept` | pentagon pointing out / notched pentagon | a `name`: the signal sent, the event waited for |
| `time` | hourglass | a `name`: the time event (`after 7 days`) |
| `object` | rectangle | a `name`; `state` is drawn in brackets under it |
| `initial`, `final`, `flowFinal` | filled circle, circle with a core, circle with a cross | the start; the end of the whole activity; the end of one flow only |
| `decision`, `merge` | diamond | a decision has one flow in, two or more out, each with a `guard`; a merge two or more in, one out |
| `fork`, `join` | bar | a fork one flow in, two or more out; a join two or more in, one out |

`inputs` and `outputs` are lists of pin names, only on an action, a call or a send; a pin is a small square on the top (input) or bottom (output) border. Nothing enters an `initial`; nothing leaves a `final` or a `flowFinal`; an `initial` has one flow out.

## Flows

`kind` is `control` (the default, an arrowed line) or `object` (the same line, carrying data: it starts or ends at an object node or a pin). `guard` is written without brackets and drawn as `[guard]`. `weight` is a whole number, drawn as `{weight = n}`. `fromPin` and `toPin` name a pin of the node at that end, so the flow starts at, or ends on, the pin. `interrupting: true` marks a flow that leaves an interruptible region: it is drawn with a lightning bolt. No flow joins a node to itself.

## Interruptible regions

A region lists the nodes that an event can interrupt, drawn as a dashed box around them with its `name`; the flow that leaves it for the event handler is the interrupting flow. Regions do not overlap and lie within one partition.

## Example

```json
{
  "title": "Online shop: fulfilling an order",
  "description": "From the customer's order to the closing of it: the shop validates and charges, the warehouse picks and ships, and a cancellation stops the packing.",
  "partitions": [
    {"id": "customer", "name": "Customer"},
    {"id": "shop", "name": "Shop"},
    {"id": "warehouse", "name": "Warehouse"}
  ],
  "nodes": [
    {"id": "start", "kind": "initial", "partition": "customer"},
    {"id": "place", "name": "Place order", "partition": "customer", "outputs": ["order"]},
    {"id": "validate", "name": "Validate order", "partition": "shop", "inputs": ["order"]},
    {"id": "valid", "kind": "decision", "partition": "shop"},
    {"id": "refuse", "kind": "send", "name": "Send refusal", "partition": "shop"},
    {"id": "stop", "kind": "flowFinal", "partition": "shop"},
    {"id": "split", "kind": "fork", "partition": "shop"},
    {"id": "charge", "kind": "call", "name": "Charge card", "partition": "shop"},
    {"id": "reserve", "name": "Reserve stock", "partition": "warehouse"},
    {"id": "pick", "name": "Pick items", "partition": "warehouse"},
    {"id": "pack", "name": "Pack parcel", "partition": "warehouse", "outputs": ["parcel"]},
    {"id": "cancelled", "kind": "accept", "name": "Order cancelled", "partition": "warehouse"},
    {"id": "restock", "name": "Return items to shelf", "partition": "warehouse"},
    {"id": "stop2", "kind": "flowFinal", "partition": "warehouse"},
    {"id": "parcel", "kind": "object", "name": "Parcel", "state": "packed", "partition": "warehouse"},
    {"id": "sync", "kind": "join", "partition": "shop"},
    {"id": "ship", "name": "Ship parcel", "partition": "warehouse", "stereotypes": ["external"]},
    {"id": "delivered", "kind": "accept", "name": "Parcel delivered", "partition": "customer"},
    {"id": "wait", "kind": "time", "name": "after 7 days", "partition": "customer"},
    {"id": "rate", "name": "Rate the shop", "partition": "customer"},
    {"id": "done", "kind": "final", "partition": "customer"}
  ],
  "flows": [
    {"from": "start", "to": "place"},
    {"from": "place", "to": "validate", "kind": "object", "fromPin": "order", "toPin": "order"},
    {"from": "validate", "to": "valid"},
    {"from": "valid", "to": "refuse", "guard": "invalid"},
    {"from": "refuse", "to": "stop"},
    {"from": "valid", "to": "split", "guard": "valid"},
    {"from": "split", "to": "charge"},
    {"from": "split", "to": "reserve"},
    {"from": "reserve", "to": "pick", "weight": 2},
    {"from": "pick", "to": "pack"},
    {"from": "pack", "to": "parcel", "kind": "object", "fromPin": "parcel"},
    {"from": "charge", "to": "sync"},
    {"from": "parcel", "to": "sync", "kind": "object"},
    {"from": "sync", "to": "ship"},
    {"from": "ship", "to": "delivered"},
    {"from": "delivered", "to": "wait"},
    {"from": "wait", "to": "rate"},
    {"from": "rate", "to": "done"},
    {"from": "cancelled", "to": "restock", "interrupting": true},
    {"from": "restock", "to": "stop2"}
  ],
  "regions": [
    {"id": "packing", "name": "Packing", "nodes": ["pick", "pack", "cancelled"]}
  ]
}
```
