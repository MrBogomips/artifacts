# UML deployment diagram model

The file the skill writes: `<name>.deployment.uml.json`, plain JSON holding data only. The validator rejects any field not listed below.

## Modelling from a source

- **Infrastructure as code.**
  - Terraform: a VM, a host or a cluster is a `node` (a physical machine a `device`, a runtime such as a cluster or a JVM an `environment`); a VPC, a region or a subnet that holds them is a node with those as `parent`. A security group rule or a peering between two resources is a `path`, with the protocol and port as `protocol`.
  - Kubernetes: the cluster is an `environment`, each namespace or node pool a node inside it; a Deployment, a StatefulSet or an image is an `artifact` on the node it runs on, its replicas, resources and ports the `properties` of a `specification`. A Service between two workloads is a `path`, and a path joins two different nodes, never artifacts: give each of those workloads a node of its own (its pods) inside the cluster or namespace.
  - docker-compose: the host is a node, each service an artifact (the image) on it; `depends_on` is a `dependency` between the artifacts, a published port a `path` from the outside node.
- **A topology description in prose.** One node per machine, site or tier the text names, nested when it says one is inside another; one artifact per thing deployed; one path per "talks to", with its protocol when the text gives it. Ask which kind (device, environment) when it matters.
- **A component model.** Each component the user wants shown goes under `components`; add an artifact that `manifests` it on the node where it runs.

## Fields

```text
model          title (required), description, nodes (required, at least one), artifacts, components, paths, dependencies, specifications
node           id (required, unique), name (required), kind, parent, stereotypes
artifact       id (required, unique), name (required), node (required, the node it is deployed on), manifests, stereotypes
component      id (required, unique), name (required)
path           from, to (required, node ids), protocol, label, fromMultiplicity, toMultiplicity
dependency     from, to (required, ids of a node, artifact or component), label
specification  id (required, unique), artifact (required), name, properties (required, at least one)
property       name (required, unique within the specification), value (required, text)
```

Every field except those marked required is optional. Nodes, artifacts, components and specifications share one namespace of ids.

- `kind` is `node` (the default), `device` or `environment`; the last two are drawn with the chips «device» and «execution environment». `stereotypes` are words without guillemets.
- `parent` is the id of the node that holds this one, to any depth, without a cycle. A node that holds nodes or artifacts is drawn as a larger box around them; at most sixteen of them, each with its own group color in order of the file. A node outside every such box (the model has some) is neutral with a dashed outline.
- An artifact is drawn inside its node with the page icon. `manifests` lists the components it is the physical form of: each is drawn with a dashed arrow «manifest» from the artifact.
- A `path` is a communication path between two different nodes, a solid line with `protocol` in guillemets and `label` on it, and `fromMultiplicity` and `toMultiplicity` at the ends (n, n..m, n..* or *).
- A `dependency` is a dashed line with an open arrowhead at `to`, `label` on it; it does not join a specification.
- A `specification` is drawn as a node with the properties as `name = value` rows, joined by a dashed line with an open arrowhead to its artifact. The Without specifications level hides it; Names only hides artifacts, components and specifications, and keeps the nodes and their paths.

## Example

```json
{
  "title": "Online shop deployment",
  "nodes": [
    { "id": "client", "name": "Customer browser", "kind": "device" },
    { "id": "region", "name": "Cloud region eu-west" },
    { "id": "web", "name": "Web server", "parent": "region" },
    { "id": "cluster", "name": "Kubernetes cluster", "kind": "environment", "parent": "region" },
    { "id": "db", "name": "Database server", "parent": "region" }
  ],
  "components": [ { "id": "orders", "name": "Order service" } ],
  "artifacts": [
    { "id": "site", "name": "storefront.zip", "node": "web" },
    { "id": "jar", "name": "order-service.jar", "node": "cluster", "manifests": ["orders"] }
  ],
  "paths": [
    { "from": "client", "to": "web", "protocol": "HTTPS" },
    { "from": "web", "to": "cluster", "protocol": "gRPC" },
    { "from": "cluster", "to": "db", "protocol": "JDBC", "fromMultiplicity": "1..*", "toMultiplicity": "1" }
  ],
  "dependencies": [ { "from": "jar", "to": "site", "label": "serves" } ],
  "specifications": [
    { "id": "spec", "artifact": "jar", "properties": [ { "name": "replicas", "value": "3" }, { "name": "memory", "value": "512Mi" } ] }
  ]
}
```
