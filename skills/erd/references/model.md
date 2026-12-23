# ERD model

The file the skill writes: `<name>.erd.json`, plain JSON holding data only. The validator rejects any field not listed below.

## Modelling from a source

- From a description: entities with sensible columns and types, keys marked, every relationship with its cardinality at both ends.
- From SQL DDL or an ORM model: every table is an entity, every column keeps its name and type, `PRIMARY KEY` columns get `pk`, foreign key columns get `fk`, a column with its own `UNIQUE` gets `uk`, a column without `NOT NULL` that is not in the primary key gets `nullable`, every foreign key is a relationship from the child (`from`, which holds the key) to the parent (`to`). A `NOT NULL` key gives `toCard` `1`, a nullable one `0..1`; a `UNIQUE` key gives `fromCard` `0..1`, otherwise `0..*`. Use `1..*` only when the user says "at least one".
- Relationship kind: take it from the user's words (`order_line` owned by `order`; the rest referenced). When they say nothing, set `owned` when the child's primary key includes the joining foreign key, otherwise leave it out (it defaults to `referenced`).
- Groups: only when the user names areas, subject areas or bounded contexts.

## Fields

```text
model          title (required), description, groups, entities (required, at least one), relationships
group          id (required, unique), label
entity         name (required, unique), group (an id from groups), columns (required, at least one)
column         name (required, unique within the entity), type (required, text as written in the schema),
               pk (primary key), fk (foreign key; a column may be both), uk (unique), nullable (may be empty);
               pk, fk, uk and nullable are optional and default to false
relationship   from, to (entity names), fromCard, toCard, kind, columns, label
```

- `title` becomes the page title and heading; `description`, when present, appears under it.
- `groups`: at most sixteen (the five group colors are assigned in order and cycle from the sixth, every zone carries its label), each entity in at most one; when the model defines groups, an entity without `group` is drawn in the neutral color (outside every group); when it defines none, every table is drawn in the accent color.
- `type` is shown as written: `uuid`, `varchar(80)`, `numeric(10,2)`.
- `pk` columns are drawn bold with a PK chip; several `pk` columns form a composite key. An `fk` column gets an FK chip, a `uk` column a UK chip (chips in the order PK, FK, UK). Column order is the order of the file. The page's key-columns level shows exactly the columns marked `pk`, `fk` or `uk`.
- `uk` marks a column with a `UNIQUE` constraint on its own; leave it off the columns of a composite key. `nullable` marks a column that may be empty and is drawn with a `null` marker before its type; a primary key column is never nullable.

## Relationships

By convention `from` is the child, the entity that holds the foreign key, and `to` is the parent it points to.

`fromCard` and `toCard` give the cardinality at each end, that is how many of that entity relate to one of the other:

| Value | Meaning | Mark at that end |
|---|---|---|
| `1` | exactly one | two bars |
| `0..1` | zero or one | ring and bar |
| `1..*` | one or more | bar and crow's foot |
| `0..*` | zero or more | ring and crow's foot |

A customer places many orders, an order is placed by exactly one customer: `from: "order"`, `to: "customer"`, `fromCard: "0..*"`, `toCard: "1"`.

`kind` is `owned` or `referenced`, and defaults to `referenced`:

- `owned` (identifying): the child exists only as part of the parent and its primary key includes the joining foreign key, like an order line in its order. Drawn as a solid connector.
- `referenced` (non-identifying): the child only points to the parent, like an order to its customer. Drawn as a dashed connector, which the reader can hide on the page.

`columns`, optional, names the joining columns as `[column of from, column of to]`, for example `["customer_id", "id"]`; both must exist in their entities. Leave it out for a composite join or when the schema does not say. `label` is a short phrase shown beside the connector (`placed by`).

A relationship from an entity to itself (an employee and their manager) is valid and is drawn as a loop.

## Example

```json
{
  "title": "Order schema",
  "description": "Customers place orders made of lines for products; customers can be referred by other customers.",
  "groups": [
    { "id": "sales", "label": "Sales" },
    { "id": "catalog", "label": "Catalog" }
  ],
  "entities": [
    { "name": "customer", "group": "sales", "columns": [
      { "name": "id", "type": "uuid", "pk": true },
      { "name": "email", "type": "text", "uk": true },
      { "name": "referred_by", "type": "uuid", "fk": true, "nullable": true } ] },
    { "name": "order", "group": "sales", "columns": [
      { "name": "id", "type": "uuid", "pk": true },
      { "name": "customer_id", "type": "uuid", "fk": true },
      { "name": "placed_at", "type": "timestamp" } ] },
    { "name": "order_line", "group": "sales", "columns": [
      { "name": "order_id", "type": "uuid", "pk": true, "fk": true },
      { "name": "line_no", "type": "int", "pk": true },
      { "name": "product_id", "type": "uuid", "fk": true },
      { "name": "quantity", "type": "int" } ] },
    { "name": "product", "group": "catalog", "columns": [
      { "name": "id", "type": "uuid", "pk": true },
      { "name": "title", "type": "text" } ] },
    { "name": "audit_log", "columns": [
      { "name": "id", "type": "bigint", "pk": true },
      { "name": "action", "type": "text" } ] }
  ],
  "relationships": [
    { "from": "order", "to": "customer", "fromCard": "0..*", "toCard": "1",
      "kind": "referenced", "columns": ["customer_id", "id"], "label": "placed by" },
    { "from": "order_line", "to": "order", "fromCard": "1..*", "toCard": "1",
      "kind": "owned", "columns": ["order_id", "id"] },
    { "from": "order_line", "to": "product", "fromCard": "0..*", "toCard": "1",
      "columns": ["product_id", "id"] },
    { "from": "customer", "to": "customer", "fromCard": "0..*", "toCard": "0..1",
      "columns": ["referred_by", "id"], "label": "referred by" }
  ]
}
```

Every grouped entity names a group id from `groups`; `audit_log` has no group, so it takes the neutral color.
