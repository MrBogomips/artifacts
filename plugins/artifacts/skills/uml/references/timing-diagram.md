# Timing diagram model

A model is one JSON object, `<name>.timing.uml.json`. It holds data only: no HTML, CSS, SVG, script or coordinate (`x`, `y`, `position` and `style` are rejected). The page draws one lane per lifeline over a shared time axis, picks the axis ticks and the width itself, and numbers the messages in time order.

## Contents

- [Modelling from a source](#modelling-from-a-source)
- [Fields](#fields)
- [Time](#time)
- [Lifelines](#lifelines)
- [Messages](#messages)
- [Constraints](#constraints)
- [Groups](#groups)
- [Example](#example)

## Modelling from a source

- One lifeline per object, signal or component whose condition over time matters. A condition with a few named modes is a `state` lifeline; a quantity or a text that changes (a counter, a mode word, a revision) is a `value` lifeline.
- Write every change as `{ "at": time, "state": name }` or `{ "at": time, "value": text }`; a lifeline holds its state or value until its next entry. Put the first entry at the time the lifeline starts to exist.
- A signal or a call that makes another lifeline change is a message, sent at the time the sender changes and arriving when the receiver does.
- A deadline, a period, a response-time budget is a constraint with its text as the label; a requirement the source reports as broken is `"violated": true`.

By source:
- **Protocol or signal specification.** One lifeline per signal or party; states from the state table or the timing chart, in the order of its rows. Times from the chart's axis, with its unit in `unit`. Setup, hold and propagation limits are duration constraints; edges that cause other edges are messages.
- **Logs with timestamps.** One lifeline per component or per logged field; each log line that changes something is an entry at its timestamp, relative to the first line if the clock is absolute. List the states the log names, in the order of first appearance. A request and its handling are a `sync` message and its `reply`; an event published to another component is `async`. Many changes in a short burst stay as they are: the page keeps the axis readable.
- **A real-time requirement in prose.** If the text gives no numbers, name the instants it mentions in `instants` (for example "button pressed", "motor on", "timeout") and use them as the times. Each "within", "no later than", "at least" becomes a constraint; a measured value that breaks it is `violated`.

## Fields

| Field | Type | Meaning |
|---|---|---|
| `title` | text | required; the page heading |
| `description` | text | optional; under the heading |
| `unit` | text | optional, to scale only; the unit of the times, written once on the axis |
| `start`, `end` | number | optional, to scale only; the ends of the axis. Default: the earliest time used, and the latest plus a tenth of the span. A given `start` is not after the earliest time used, a given `end` is after the latest |
| `instants` | list | by order only; at least two distinct names, in time order |
| `groups` | list | optional; at most 16 `{ "id", "label" }` |
| `lifelines` | list | required; each `{ "name", "kind", "type", "group", "stereotypes", "states", "timeline" }`; `name`, `kind` and `timeline` required, `states` too for kind `state` |
| `messages` | list | optional; each `{ "message", "kind", "from", "to", "at", "toAt" }`; all required but `toAt` |
| `constraints` | list | optional; each `{ "kind", "lifeline", "label", "from", "to", "at", "violated" }`; `kind`, `lifeline` and `label` required, with `from` and `to` or `at` by kind |

## Time

Time is either to scale or by order, never both.

- **To scale:** every time (`at`, `toAt`, `from`, `to`, `start`, `end`) is a number. The page draws x linear in time, with ticks on round values (1, 2 or 5 times a power of ten) spaced so that their labels never touch. A time may be negative or fractional.
- **By order:** the model lists `instants`, and every time is one of those names. The instants are equally spaced, each one a tick. The last instant is where the diagram ends, so no timeline changes there. No `unit`, `start` or `end`.

The changes of a timeline run forward: each `at` is after the one before.

## Lifelines

`name` is unique and is what messages and constraints refer to; `kind` is `state` or `value`; `type` (optional) is the class or role shown under the name; `group` (optional) is the `id` of a group; `stereotypes` (optional) is a list of words, drawn as chips. The order of `lifelines` is the order of the lanes, top to bottom; a group's lifelines are kept together.

A **state** lifeline lists its `states`, top row first, and each `timeline` entry has a `state` from that list; a state that never occurs still gets its row, and the "Used states only" view drops it. A **value** lifeline has no `states`; each entry has a `value`, drawn in a segment that ends in a crossing at the next change. A value that does not fit its segment is cut with an ellipsis, and the full text is the segment's title.

## Messages

`{ "message": "authorize card", "kind": "sync", "from": "Order", "to": "Gateway", "at": 200, "toAt": 300 }`

`kind` is `sync` (filled head), `async` (open arrowhead) or `reply` (dashed, open arrowhead). `at` is when the message leaves the sender, `toAt` when it arrives (default: `at`, a vertical arrow). A message joins two different lifelines, and both must have started by then. An arrow lands on the level the lifeline has at that time.

## Constraints

- **Duration:** `{ "kind": "duration", "lifeline": "Gateway", "from": 300, "to": 1000, "label": "{<= 800 ms}" }`; `from` is before `to`. Drawn as a dimension line above the lane with an open arrowhead at each end.
- **Time:** `{ "kind": "time", "lifeline": "Gateway", "at": 1300, "label": "{t <= 1300 ms}" }`; a mark on the lifeline at that time.

`"violated": true` draws the constraint in the mark color and adds "(violated)" to its label. The "Constraints" switch of the page hides them all.

## Groups

A group is a zone around its lifelines: a subsystem, a tier, a party. At most sixteen; the five group colors cycle from the sixth. A lifeline with no `group` in a model that has groups is neutral, with a dashed head outline.

## Example

```json
{
  "title": "Online shop: paying for an order",
  "description": "From the click on Pay to the confirmation, as the browser, the shop and the payment provider see it",
  "unit": "ms",
  "end": 1400,
  "groups": [
    { "id": "customer", "label": "Customer" },
    { "id": "shop", "label": "Shop" },
    { "id": "provider", "label": "Payment provider" }
  ],
  "lifelines": [
    { "name": "Browser", "kind": "state", "type": "CheckoutPage", "group": "customer", "stereotypes": ["ui"],
      "states": ["Idle", "Submitting", "Confirmed"],
      "timeline": [ { "at": 0, "state": "Idle" }, { "at": 100, "state": "Submitting" }, { "at": 1200, "state": "Confirmed" } ] },
    { "name": "Basket total", "kind": "value", "group": "customer",
      "timeline": [ { "at": 0, "value": "59.90" }, { "at": 100, "value": "64.90 with shipping" } ] },
    { "name": "Order", "kind": "state", "type": "Order", "group": "shop",
      "states": ["Created", "Awaiting payment", "Paid", "Cancelled"],
      "timeline": [ { "at": 0, "state": "Created" }, { "at": 150, "state": "Awaiting payment" }, { "at": 1100, "state": "Paid" } ] },
    { "name": "Stock", "kind": "value", "group": "shop",
      "timeline": [ { "at": 0, "value": "12 in stock" }, { "at": 150, "value": "11 in stock, 1 reserved" }, { "at": 1100, "value": "11 in stock" } ] },
    { "name": "Gateway", "kind": "state", "type": "CardGateway", "group": "provider", "stereotypes": ["external"],
      "states": ["Idle", "Authorizing", "Approved", "Declined"],
      "timeline": [ { "at": 0, "state": "Idle" }, { "at": 300, "state": "Authorizing" }, { "at": 1000, "state": "Approved" }, { "at": 1300, "state": "Idle" } ] }
  ],
  "messages": [
    { "message": "submit order", "kind": "sync", "from": "Browser", "to": "Order", "at": 100, "toAt": 150 },
    { "message": "reserve", "kind": "async", "from": "Order", "to": "Stock", "at": 150 },
    { "message": "authorize card", "kind": "sync", "from": "Order", "to": "Gateway", "at": 200, "toAt": 300 },
    { "message": "approved", "kind": "reply", "from": "Gateway", "to": "Order", "at": 1000, "toAt": 1100 },
    { "message": "order paid", "kind": "async", "from": "Order", "to": "Browser", "at": 1100, "toAt": 1200 }
  ],
  "constraints": [
    { "kind": "duration", "lifeline": "Gateway", "from": 300, "to": 1000, "label": "{<= 800 ms}" },
    { "kind": "duration", "lifeline": "Browser", "from": 100, "to": 1200, "label": "{<= 1000 ms}", "violated": true },
    { "kind": "time", "lifeline": "Gateway", "at": 1300, "label": "{t <= 1300 ms}" }
  ]
}
```
