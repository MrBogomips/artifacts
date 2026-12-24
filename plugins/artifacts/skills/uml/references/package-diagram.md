# UML package diagram model

The file the skill writes: `<name>.package.uml.json`, plain JSON holding data only. The validator rejects any field not listed below.

## Modelling from a source

- **A source tree.**
  - Every folder, module or namespace that holds code is a package, nested as the tree is (`parent`); `id` is its path, `name` its folder name. A folder that only groups other folders is still a package.
  - An import from a file of one folder to a file of another is one `import` dependency from the importing package to the imported one, whatever the number of files. Leave out imports inside one package, and an import of a package from its own parent or child: nesting says so.
  - Use `access` or `merge` only when the source or the user says so (a private import, a package extension); a use that is not an import (configuration, a runtime lookup) is a plain `dependency` with a `label`.
  - A stereotype only when the folder says what it is. List `members` (public classes, interfaces, enums) only when the user wants the content shown; mark an interface or an enumeration with its `kind`.
- **A layered or modular architecture described in prose.** One package per layer or module, nested when the text says one holds another; one dependency per "uses" (`import` unless the text says otherwise), from the user to the used. A stereotype only when the text names one (`model`, `profile`, `layer`).
- **A class diagram model.** Each package of the model becomes a package, its classifiers become `members`, and a dependency between packages is added for every relationship that joins classifiers of two different packages, once per pair.

## Fields

```text
model          title (required), description, packages (required, at least one, at most sixteen), dependencies
package        id (required, unique), name (required), parent, stereotypes, members
member         name (required, unique within the package), kind
dependency     from, to (required, package ids), kind (required), label
```

Every field except those marked required is optional.

- `title` becomes the page title and heading; `description`, when present, appears under it.
- `id` names the package in the model (`parent` and dependencies refer to it) and is never drawn; `name` is the text in the folder's tab. Two packages may share a `name` at different places of the tree, never an `id`.
- `stereotypes` is a list of words without the guillemets: `["model"]` is drawn as a chip reading «model» in the tab, `["profile"]` as «profile».

## Nesting

`parent` is the id of the package that holds this one. A package without `parent` is at the top. Nesting may be any number of levels deep and must not form a cycle. A package that holds packages is drawn as a larger folder whose body contains the folders of its children; a package that holds none is drawn as a folder with its members listed in the body.

## Members

`members` lists the elements a package owns, one row each, in the order of the file. `kind` is `class` (the default, drawn as the bare name), `interface` or `enumeration`; the last two are drawn with their keyword «interface» or «enumeration» after the name. A member is a row, never a box of its own: list the elements that make the package's content clear, not necessarily all of them. A package that holds packages may have members too; they are drawn above its children.

## Packages and colors

At most sixteen packages. Each takes a group color in order of the file; the five colors cycle from the sixth package, so two packages may share a color and only the names tell them apart.

## Dependencies

`from` is the client and `to` the supplier, both package ids. `kind` is required:

| `kind` | Meaning | Drawn |
|---|---|---|
| `import` | the client uses the public elements of the supplier | dashed line, open arrowhead at the supplier, label «import» |
| `access` | as import, the elements stay private to the client | dashed line, open arrowhead, label «access» |
| `merge` | the client's elements extend the supplier's | dashed line, open arrowhead, label «merge» |
| `dependency` | a plain use | dashed line, open arrowhead, no keyword |

`label` is a short word written on the line: after the keyword for the first three kinds (`«import» uses`), alone for a plain dependency. A package cannot depend on itself, nor on a package that contains it or that it contains: nesting already says so. Draw a dependency between the two packages that actually use each other, at whichever level of the tree they are.

## Example

```json
{
  "title": "Layers of an online shop",
  "description": "Presentation, application, domain and infrastructure.",
  "packages": [
    { "id": "shop", "name": "shop", "stereotypes": ["model"] },
    { "id": "presentation", "name": "presentation", "parent": "shop" },
    { "id": "application", "name": "application", "parent": "shop",
      "members": [ { "name": "PlaceOrder" } ] },
    { "id": "domain", "name": "domain", "parent": "shop" },
    { "id": "ordering", "name": "ordering", "parent": "domain",
      "members": [ { "name": "Order" }, { "name": "OrderRepository", "kind": "interface" }, { "name": "OrderState", "kind": "enumeration" } ] },
    { "id": "billing", "name": "billing", "parent": "domain", "members": [ { "name": "Invoice" } ] },
    { "id": "infrastructure", "name": "infrastructure", "parent": "shop" },
    { "id": "persistence", "name": "persistence", "parent": "infrastructure" },
    { "id": "audit", "name": "audit", "stereotypes": ["profile"] }
  ],
  "dependencies": [
    { "from": "presentation", "to": "application", "kind": "import" },
    { "from": "application", "to": "domain", "kind": "import" },
    { "from": "persistence", "to": "ordering", "kind": "import" },
    { "from": "billing", "to": "ordering", "kind": "access" },
    { "from": "shop", "to": "audit", "kind": "merge" },
    { "from": "application", "to": "audit", "kind": "dependency", "label": "logs to" }
  ]
}
```

`audit` has no parent, so it is drawn beside `shop` at the top level.
