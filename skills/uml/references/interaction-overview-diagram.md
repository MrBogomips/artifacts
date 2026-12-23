# UML interaction overview diagram model

The file the skill writes: `<name>.overview.uml.json`, plain JSON holding data only. The validator rejects any field not listed below, and any position, size or style.

An interaction overview diagram is an activity diagram whose steps are interactions: it shows the order in which scenarios happen, the choices between them and the ones that run together. Each scenario's own messages live in a sequence diagram; here a scenario is either referred to by name (`ref`) or drawn in place (`interaction`).

## Modelling from a source

- **A use case or user flow with several scenarios** ("the customer reviews the cart, pays, then the shop ships and confirms"). Each scenario is a node, in order; alternatives are a `decision` with a guard on each flow; scenarios that happen together sit between a `fork` and a `join`; a retry is a flow back to a `merge`.
- **A set of sequence diagrams.** Each one is a `ref` named as the sequence diagram is; only the few whose messages matter to the overview are drawn in place.
- **A scenario with only a handful of messages** (eight at most, between six participants at most) is an `interaction` with its `participants` and `messages`. A longer one goes in its own sequence diagram and is a `ref` here: the validator asks for it.
- Do not invent scenarios: ask when the order or a condition is unclear.

## Fields

```text
model         title (required), description, nodes (required, at least one), flows
node          id (required, unique), kind (required), name, participants, messages
participant   id (required, unique in its interaction), name (required)
message       from, to (required, participant ids), label (required), kind
flow          id, from, to (required, node ids), guard
```

Every field except those marked required is optional.

- `title` becomes the page title and heading; `description`, when present, appears under it.
- `id` names a node in the model and is never drawn; `name` is the text on the page.

## Nodes

| `kind` | Drawn | Needs |
|---|---|---|
| `ref` | frame tagged `ref` | a `name`: the interaction it refers to |
| `interaction` | frame tagged `sd`, with participant heads, lifelines and messages | a `name`, at least one participant and one message |
| `initial`, `final`, `flowFinal` | filled circle, circle with a core, circle with a cross | the start; the end of the whole diagram; the end of one flow only |
| `decision`, `merge` | diamond | a decision has one flow in, two or more out, each with a `guard`; a merge two or more in, one out |
| `fork`, `join` | bar | a fork one flow in, two or more out; a join two or more in, one out |

Nothing enters an `initial`; nothing leaves a `final` or a `flowFinal`; an `initial` has one flow out.

## Inline interactions

`participants` are drawn left to right in the order listed. A message goes from one participant to another, in the order listed, top to bottom, numbered; no message goes from a participant to itself. `kind` is `sync` (the default, filled arrowhead: the sender waits), `async` (open arrowhead) or `reply` (dashed, open arrowhead). The view option "Interactions collapsed" shows each interaction as a frame with its name only.

## Flows

`from` and `to` are node ids; the flow joins one interaction to the next. `guard` is written without brackets and drawn as `[guard]`. No flow joins a node to itself.

## Example

```json
{
  "title": "Online shop: checking out",
  "description": "How the checkout scenarios chain: the payment is drawn in place, the others are interactions defined elsewhere.",
  "nodes": [
    {"id": "start", "kind": "initial"},
    {"id": "cart", "kind": "ref", "name": "Review cart"},
    {"id": "pay", "kind": "interaction", "name": "Pay by card", "participants": [{"id": "shopper", "name": "Shopper"}, {"id": "shop", "name": "Shop"}, {"id": "gateway", "name": "Payment gateway"}], "messages": [{"from": "shopper", "to": "shop", "label": "pay(card)"}, {"from": "shop", "to": "gateway", "label": "authorise(amount)"}, {"from": "gateway", "to": "shop", "label": "approved", "kind": "reply"}, {"from": "shop", "to": "shopper", "label": "receipt", "kind": "async"}]},
    {"id": "ok", "kind": "decision"},
    {"id": "retry", "kind": "ref", "name": "Offer another payment method"},
    {"id": "split", "kind": "fork"},
    {"id": "ship", "kind": "ref", "name": "Ship the order"},
    {"id": "mail", "kind": "interaction", "name": "Confirm by e-mail", "participants": [{"id": "shop", "name": "Shop"}, {"id": "mailer", "name": "Mailer"}], "messages": [{"from": "shop", "to": "mailer", "label": "send(confirmation)", "kind": "async"}, {"from": "mailer", "to": "shop", "label": "queued", "kind": "reply"}]},
    {"id": "sync", "kind": "join"},
    {"id": "end", "kind": "final"},
    {"id": "abort", "kind": "flowFinal"},
    {"id": "back", "kind": "merge"}
  ],
  "flows": [
    {"from": "start", "to": "back"},
    {"from": "back", "to": "cart"},
    {"from": "cart", "to": "pay"},
    {"from": "pay", "to": "ok"},
    {"from": "ok", "to": "split", "guard": "paid"},
    {"from": "ok", "to": "abort", "guard": "abandoned"},
    {"from": "ok", "to": "retry", "guard": "declined"},
    {"from": "retry", "to": "back"},
    {"from": "split", "to": "ship"},
    {"from": "split", "to": "mail"},
    {"from": "ship", "to": "sync"},
    {"from": "mail", "to": "sync"},
    {"from": "sync", "to": "end"}
  ]
}
```
