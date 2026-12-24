# UML composite structure diagram model

The file the skill writes: `<name>.composite.uml.json`, plain JSON holding data only. The validator rejects any field not listed below. One diagram shows the internal structure of one classifier (a class or a component).

## Modelling from a source

- **Code.** The classifier is the class or component. Each field or injected collaborator it owns (composition, a constructor parameter that it keeps) is a `part`, named like the field with the type of the field and the multiplicity of a collection. A public interface the class implements is a port that `provides` it, an interface it depends on a port that `requires` it. A call from one part to another is a `connector`; the wiring that passes a request from the classifier's port to a part is a `delegation`.
- **A design description in prose.** One part for each thing the text says the classifier is made of, one connector for each "talks to", `self.<port>` for the places where it meets the outside. A pattern the text names (a collaboration among roles) goes under `collaborations`, with the parts that play its roles.
- **A component model.** The component whose inside is wanted is the classifier; its children are the parts. The diagram of the component model keeps the relations among components; this one keeps the relations inside one.

## Fields

```text
model          title (required), description, classifier (required), interfaces, parts (required, at least one), connectors, collaborations
classifier     name (required), stereotypes, ports
interface      id (required, unique), name (required)
part           id (required, unique), name (required), type, multiplicity, parent, stereotypes, provides, requires, ports
port           id (required, unique in its owner), name, provides, requires (one interface in all)
connector      from, to (required), kind, interface, label, fromMultiplicity, toMultiplicity
collaboration  id (required, unique), name (required), type, bindings (required, at least one)
binding        role (required), part (required)
```

Every field except those marked required is optional. Ids contain no dot; `self` is reserved for the classifier. Parts and collaborations share one namespace of ids.

- A part is drawn `name : Type` with its multiplicity (n, n..m, n..* or *) in a chip; give a connector end a multiplicity only when it says something the chip does not. `parent` is the id of a part that holds this one; a part that holds parts is drawn as a container around them (at most sixteen). A part without `parent` stands directly in the classifier.
- `provides` and `requires` on a part are interface ids drawn as a ball or a socket on its border; on a port, as the interface of that port (a port carries one).
- A connector end is `part`, `part.port`, or `self.port` for a port of the classifier, which a plain `connector` cannot join: use a delegation. `interface` goes on an assembly only, the two multiplicities on a plain `connector` only. `kind` is `connector` (the default: a solid line with `label` and the two multiplicities), `assembly` (`from` requires `interface`, `to` provides it: drawn as a ball in its socket) or `delegation` (between a port of the classifier, or of a part that holds parts, and a part inside it: an arrow). A delegation follows the interface of the port: a provided one goes from the port inward (`from` the port, `to` the part), a required one from the part outward (`from` the part, `to` the port).
- A collaboration is a dashed ellipse inside the classifier, with a dashed line labelled with the role to each part that plays one of its roles.
- The Names only level keeps the parts and the connectors (an assembly as a line labelled with its interface) and hides collaborations, ports, balls, sockets and delegations.

## Example

```json
{
  "title": "Order service, internal structure",
  "classifier": {
    "name": "OrderService",
    "ports": [ { "id": "api", "name": "api", "provides": ["orders"] } ]
  },
  "interfaces": [
    { "id": "orders", "name": "Orders" },
    { "id": "stock", "name": "StockLevels" }
  ],
  "parts": [
    { "id": "handler", "name": "handler", "type": "OrderHandler", "ports": [ { "id": "in", "name": "in", "provides": ["orders"] } ], "requires": ["stock"] },
    { "id": "lines", "name": "lines", "type": "OrderLine", "multiplicity": "1..*" },
    { "id": "store", "name": "store", "type": "OrderStore", "provides": ["stock"] }
  ],
  "connectors": [
    { "kind": "delegation", "from": "self.api", "to": "handler.in" },
    { "kind": "assembly", "from": "handler", "to": "store", "interface": "stock" },
    { "from": "handler", "to": "lines", "fromMultiplicity": "1", "toMultiplicity": "1..*" }
  ],
  "collaborations": [
    { "id": "checkout", "name": "Checkout", "type": "Purchase", "bindings": [ { "role": "buyer", "part": "handler" }, { "role": "seller", "part": "store" } ] }
  ]
}
```
