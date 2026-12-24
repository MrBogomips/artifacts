# UML use case diagram model

The file the skill writes: `<name>.usecase.uml.json`, plain JSON holding data only. The validator rejects any field not listed below, and any position, size or style.

## Modelling from a source

- **User stories** ("as a <role> I want <goal>"). Each distinct role is an actor, each goal a use case with an association from its actor; the same goal wanted by two roles is one use case with two associations. A role that is another system is an actor with the `box` notation.
- **Functional requirements or a functional specification.** A system, module or product area the text names is a subject, and the functions it provides are use cases with that `subject`. The users and the systems that call in are actors, outside every subject. A function that "always uses" or "needs" another is an `include` from the one that needs to the one used (the way to share a step among several use cases); an optional or conditional behaviour ("may also", "when ... then") is an `extend` from the optional use case to the base, with the `condition` and, when the base names the place, its `extensionPoint`. A "kind of" between roles or between functions is a `generalization`, from the specific to the general.
- **A list of actors and features.** Actors from the first list, one use case per feature, an association per "who does what".
- Name use cases for the goal, with a verb phrase, not for a screen or a step; add multiplicities, stereotypes and abstract flags only when the source says so; use a subject only when the source names a system boundary. Do not invent actors or use cases to make the diagram look fuller: ask when a role or a goal is unclear.

## Fields

```text
model          title (required), description, actors (required, at least one), useCases (required, at least one), subjects (at most sixteen), relationships
actor          id (required, unique), name (required), notation, abstract, stereotypes
useCase        id (required, unique), name (required), subject, abstract, stereotypes, extensionPoints
subject        id (required, unique), name (required)
relationship   kind (required), from, to (required, ids), fromMultiplicity, toMultiplicity, condition, extensionPoint, label
```

Every field except those marked required is optional.

- `title` becomes the page title and heading; `description`, when present, appears under it.
- `id` names an element in the model and is never drawn; `name` is the text on the page. Actors and use cases share one namespace of ids: no actor and use case have the same id, so a relationship names its ends without a prefix.
- `stereotypes` is a list of words without the guillemets: `["system"]` is drawn as a chip reading «system».
- `abstract: true` draws the name in italics.

## Actors

An actor is a role outside the system: a person, an organisation or another system. `notation` is `figure` (the default, a stick figure with the name under it) or `box` (a classifier box with the chip «actor»); use `box` for a system actor. An actor stands outside every subject and has no `subject` field.

## Use cases and extension points

A use case is something an actor gets done, named by a verb phrase (`Place order`). `subject` is the id of the subject it belongs to; a use case with no subject, in a model that has subjects, is drawn outside every subject. `extensionPoints` lists the points at which another use case may extend this one, by name, unique within the use case; the page shows them inside the ellipse under the heading `extension points`.

## Subjects

A subject is the system or module a group of use cases belongs to, drawn as a rectangle around them with its name at the top. Subjects do not nest and hold use cases only. At most sixteen; each takes a group color in the order of the file, and the five colors cycle from the sixth subject. A model with no subject draws its use cases in the accent color.

## Relationships

`from` and `to` are ids. `kind` is required:

| `kind` | Joins | Direction | Drawn |
|---|---|---|---|
| `association` | an actor and a use case | write it from the actor to the use case (either order is accepted) | solid line, no end mark, the multiplicities at the ends |
| `include` | two use cases | from the including use case to the included one, which it always uses | dashed line, open arrowhead at the included one, label «include» |
| `extend` | two use cases | from the extending use case to the extended one, which it optionally adds to | dashed line, open arrowhead at the extended one, label «extend» and the condition in brackets |
| `generalization` | two actors, or two use cases | from the child to the parent | solid line, hollow triangle at the parent |

- `fromMultiplicity` and `toMultiplicity` apply to associations only: how many instances sit at that end. The grammar is `n`, `n..m`, `n..*` or `*`, whole numbers, `n` not greater than `m` (`1`, `0..1`, `*`, `1..*`, `2..5`). They belong to the `from` end and the `to` end as written.
- `condition` and `extensionPoint` apply to an extend only: the condition under which the extension happens (`voucher entered`), and the extension point of the extended use case where it happens, which must be listed in that use case's `extensionPoints`.
- `label` is a short word written on the line, after the keyword for include and extend.
- No relationship joins an element to itself, and includes and generalizations form no cycle. An association between two use cases or two actors is not drawn: use a generalization, an include or an extend.

## Example

```json
{
  "title": "Online shop",
  "description": "Who uses the shop front and the back office, and for what.",
  "subjects": [
    { "id": "front", "name": "Shop front" },
    { "id": "back", "name": "Back office" }
  ],
  "actors": [
    { "id": "customer", "name": "Customer" },
    { "id": "member", "name": "Registered customer" },
    { "id": "clerk", "name": "Warehouse clerk" },
    { "id": "payment", "name": "Payment service", "notation": "box" }
  ],
  "useCases": [
    { "id": "browse", "name": "Browse catalogue", "subject": "front" },
    { "id": "order", "name": "Place order", "subject": "front", "extensionPoints": ["payment"] },
    { "id": "login", "name": "Log in", "subject": "front" },
    { "id": "discount", "name": "Apply discount", "subject": "front" },
    { "id": "pay", "name": "Pay", "subject": "front", "abstract": true },
    { "id": "card", "name": "Pay by card", "subject": "front" },
    { "id": "ship", "name": "Ship order", "subject": "back" },
    { "id": "report", "name": "Export report" }
  ],
  "relationships": [
    { "kind": "association", "from": "customer", "to": "browse" },
    { "kind": "association", "from": "customer", "to": "order", "fromMultiplicity": "1", "toMultiplicity": "*" },
    { "kind": "association", "from": "clerk", "to": "ship" },
    { "kind": "association", "from": "clerk", "to": "report" },
    { "kind": "association", "from": "pay", "to": "payment" },
    { "kind": "include", "from": "order", "to": "login" },
    { "kind": "extend", "from": "discount", "to": "order", "condition": "voucher entered", "extensionPoint": "payment" },
    { "kind": "generalization", "from": "member", "to": "customer" },
    { "kind": "generalization", "from": "card", "to": "pay" }
  ]
}
```

`report` names no subject, so it is drawn outside both.
