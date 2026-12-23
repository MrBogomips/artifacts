# erd

Draws an entity relationship diagram (ERD) in crow's foot notation from a description, SQL DDL or an ORM model, as one self-contained HTML page. The skill writes a small JSON model; a script validates it, lays the diagram out and writes the page, so every diagram has the plugin's shared look.

## What it draws

- Tables with their columns, types and key chips (PK, FK, UK); a `null` marker on a nullable column.
- Relationships with the cardinality at each end, solid when **owned** (the child exists only as part of its parent) and dashed when **referenced** (the child only points to it). Say which, or leave it to the skill: a foreign key inside the child's primary key is owned.
- Up to sixteen groups of tables, each a colored and labelled area.

The page's controls, the review in AskStage and the themes are in the plugin's README: [Pages](../../README.md#pages).

## Inputs

| You give | The skill does |
|---|---|
| A description in plain words | sensible columns and types, keys marked, both cardinalities of every relationship |
| `CREATE TABLE` statements | one entity per table, every column with its type and constraints; cardinalities follow from `NOT NULL` and `UNIQUE` |
| An ORM model | reads it as a schema, as above |
| A change request ("add a shipment table linked to order") | edits the model and writes the page again |

By default the model `<name>.erd.json` and the page `<name>.erd.html` go to `./erd/`; name a file or a folder to put them elsewhere.

## Example

```
Draw an ERD of customers, orders, order lines, products and payments. An order line
belongs to its order; an order only references its customer. Group them as Sales
(customer, order, order line, payment) and Catalog (product).
```

The model format, with a complete example, is in [references/model.md](references/model.md). To write a page from a model yourself, from the plugin's root:

```
python3 shared/scripts/artifact_page.py order.erd.json
```

## Requirements

`python3` (3.8 or later, standard library only). The page loads its layout library from a CDN when it opens; offline it falls back to a simple grid and says so.

<!-- performance:start -->
## Performance

With the plugin, the same prompts took 46.9% fewer tokens, 87.9% less time and 67.1% less cost than without it (medians of 3 runs per arm, summed over 3 cases).

| Case | Tokens (without → with) | Time (without → with) | Cost per run (without → with) |
|---|---:|---:|---:|
| easy | 141,706 → 106,580 (-24.8%) | 145.5 s → 21.5 s (-85.2%) | $0.43 → $0.18 (-58.1%) |
| medium | 278,482 → 86,633 (-68.9%) | 308.8 s → 30.7 s (-90.1%) | $0.90 → $0.21 (-76.7%) |
| complex | 161,452 → 115,405 (-28.5%) | 222.1 s → 29.7 s (-86.6%) | $0.73 → $0.29 (-60.4%) |
| **Total** | 581,640 → 308,618 (-46.9%) | 676.4 s → 82.0 s (-87.9%) | $2.05 → $0.68 (-67.1%) |

Tokens count input, cache and output over every model of the session; time is wall-clock; cost is in USD. Each case shows the median of its runs; the total adds the medians of the cases.

- **Evaluated:** 2026-11-17, plugin 0.2.0, model claude-opus-5-5, effort medium, 3 runs per arm.
- **Result:** meets target; goal: at least 20.0% fewer tokens and 20.0% less time. **Decision:** adopt (2026-11-17).
<!-- performance:end -->
