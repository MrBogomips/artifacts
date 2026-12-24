# UML component diagram model

The file the skill writes: `<name>.component.uml.json`, plain JSON holding data only. The validator rejects any field not listed below.

## Modelling from a source

- **A service or module architecture described in prose.**
  - One component per service, module or deployable unit the text names; a container component (`parent` on its parts) only when the text says one holds the others (a platform, a bounded context, a monolith with modules).
  - One interface per capability a component offers to another: the text "A calls B to place orders" gives the interface `Orders`, provided by B, required by A, and an `assembly` from A to B. A call that names no capability is a plain `dependency`.
  - A port only when the text names a door of the component (an API, a queue, an admin console); otherwise the interface sits on the component.
- **Source code.**
  - A module, package or library with its own public API is a component; its public interfaces, traits or abstract classes are the `interfaces` it `provides`. What it imports from another module is an interface that module provides, or a `dependency`.
  - A class that implements another module's abstraction is a `realization`.
  - A build output (a jar, a wheel, a container image) goes under `artifacts` of the component it builds.
- **A package diagram model.** Each package becomes a component, nested as the packages are; each `import` dependency becomes a `dependency`. Ask before inventing interfaces.

## Fields

```text
model          title (required), description, components (required, at least one), interfaces, connectors
component      id (required, unique, no dot), name (required), parent, stereotypes, provides, requires, ports, artifacts
port           id (required, unique within the component, no dot), name, provides, requires
interface      id (required, unique), name (required)
connector      kind (required), from, to (required), interface, label
```

Every field except those marked required is optional.

- `id` names a component in the model and is never drawn; `name` is the text on the node. `stereotypes` are words without guillemets: `["service"]` is drawn as a chip reading «service».
- `provides` and `requires` list interface ids. A provided interface is drawn as a ball (a circle on a short line), a required one as a socket (a half circle).
- A **port** is a square on the border of its component. It carries at most one interface, so give each interface its own port. `name` is written beside it.
- `artifacts` lists names (`order-service.jar`): each is drawn as an artifact (a page icon) joined to the component by a dashed `manifest` arrow. The Names only level and Without artifacts hide them.

## Containers

`parent` is the id of the component that holds this one. A component that holds components is drawn as a container: its children inside, its ports on its border, the component icon at its top right. Containers take group colors in order of the file; a component outside every container (the model has containers) is neutral with a dashed outline. At most sixteen containers.

## Connectors

A connector end is a component id, or `component.port` for a port; a dependency and a realization join components only, never ports. `interface` goes on an assembly only.

| `kind` | Joins | Drawn |
|---|---|---|
| `assembly` | a requirer (`from`) and a provider (`to`) of the interface named in `interface` | the ball of the provider in the socket of the requirer, at the middle of the line, the interface's name beside it |
| `delegation` | a port of a container and a part inside it, or a port of that part | a solid line with an open arrowhead at `to` |
| `dependency` | two components | dashed line, open arrowhead at the supplier (`to`), `label` on the line |
| `realization` | the realizing component (`from`) and the realized one (`to`) | dashed line, hollow triangle at `to` |

A delegation follows the interface of the container's port: a provided one goes from the port inward (`from` the port), a required one from the part outward (`to` the port); the validator checks it. An assembly's ends must provide and require the interface: the validator checks it at the component, or at the port when the end names one. Interfaces that no assembly joins and no delegation reaches are drawn on the border of their component. A connector cannot join a component to itself.

## Example

```json
{
  "title": "Online shop components",
  "interfaces": [
    { "id": "orders", "name": "Orders" },
    { "id": "payments", "name": "Payments" },
    { "id": "search", "name": "Search" }
  ],
  "components": [
    { "id": "web", "name": "Web client", "stereotypes": ["ui"], "requires": ["orders"] },
    { "id": "shop", "name": "Shop platform", "ports": [ { "id": "checkout", "name": "checkout", "provides": ["orders"] } ] },
    { "id": "order", "name": "Order service", "parent": "shop",
      "ports": [ { "id": "api", "name": "api", "provides": ["orders"] }, { "id": "pay", "name": "pay", "requires": ["payments"] } ],
      "artifacts": ["order-service.jar"] },
    { "id": "catalogue", "name": "Catalogue", "parent": "shop", "provides": ["search"] },
    { "id": "gateway", "name": "Payment gateway", "stereotypes": ["external"], "provides": ["payments"] }
  ],
  "connectors": [
    { "kind": "assembly", "from": "web", "to": "shop.checkout", "interface": "orders" },
    { "kind": "delegation", "from": "shop.checkout", "to": "order.api" },
    { "kind": "assembly", "from": "order.pay", "to": "gateway", "interface": "payments" },
    { "kind": "dependency", "from": "order", "to": "catalogue", "label": "looks up" }
  ]
}
```

`catalogue` provides `search` to nobody in this diagram, so its ball is drawn on its border.
