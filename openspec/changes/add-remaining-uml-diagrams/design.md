## Layout

- **Structure and flow types** use the driver and elkjs: containers (component, node, composite state, structured classifier) are nested zones, ports are elkjs ports on a node's or a zone's border, layered top to bottom (flow) or left to right (component). Each has the grid fallback.
- **Partitions** in an activity are lanes: columns in the order of the model, elkjs places the rows, each node is then centered in its lane and the connectors are routed again with the shared router. No interruptible region crosses a lane border.
- **Regions** of a state are zones side by side inside their state, with a dashed separator.
- **Interaction overview** reuses the activity's renderer. An inline interaction is drawn small, as a frame with its participants and messages, by the sequence layout; more than eight messages is a validation error that suggests `ref`.
- **Timing** is deterministic, no library: one track per lifeline, x is time to scale, or by order when the model gives no numbers. State lifelines are step lines over named state rows; value lifelines are lanes with crossings.

## Models

Same conventions as the existing types: `title`, `description`, nodes with `name` or `id`, `from` and `to`, sixteen groups at most, positions and styles rejected, every error names its element. Model files: `.component`, `.deployment`, `.composite`, `.state`, `.activity`, `.overview`, `.timing` + `.uml.json`.

- **component**: `components` (name, parent, stereotypes, provides, requires, ports, artifacts), `interfaces`, `connectors` (assembly, delegation, dependency, realization). A required and a provided interface of the same name joined by an assembly are drawn as one ball in its socket.
- **deployment**: `nodes` (node, device, execution environment; parent), `artifacts` (node, manifests), `paths` (protocol), `specifications`, `dependencies`.
- **composite**: `classifier` with `parts` (name, type, multiplicity, ports), `ports`, `connectors`; `collaborations` with roles and bindings.
- **state**: `states` (kind, parent, region, entry, do, exit, internal), pseudostates as states with a kind, `transitions` (trigger, guard, effect).
- **activity**: `nodes` (kind), `partitions`, `flows` (control or object, guard, weight), `regions` (interruptible).
- **overview**: the activity's control nodes plus `ref` and `interaction` nodes, `flows`.
- **timing**: `unit`, `lifelines` (states or values, `timeline` of at and state or value), `messages`, `constraints` (duration or time, optional `violated`).

## View options

Detail levels as in the existing types: "All details", what the type leaves out, "Names only". Switches only where they help: Dependencies (component, deployment), Constraints (timing).

## Comments in AskStage

Every node, connector, port, state change and constraint registers a stable reference, so it can be commented on.

## Token roles

None added.
