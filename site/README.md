# Documentation site

The source of <https://mrbogomips.github.io/artifacts/>, the documentation of the `artifacts` plugin, in English (at the root) and Italian (under `it/`).

It is an Astro site on Starlight, themed and checked by the MrBogomips site harness: `@mrbogomips/theme` gives the look, the header and footer, the language switch and the theme switch; `@mrbogomips/seo` gives the metadata, the sitemap, `llms.txt`, the Markdown copies and the gates. The site's URL, base path, languages, colour and texts come from its entry, `artifacts`, in the harness's registry. It is not part of the plugin: it has its own `package.json` and lockfile, and uses Node and pnpm.

## Build and preview

Requirements: Node 24 and pnpm 11.

```sh
cd site
pnpm install
pnpm build                  # astro build and the harness's build checks
pnpm preview                # http://localhost:4321/artifacts/
```

The harness packages are private on GitHub Packages: a developer reads them with a classic token that has only `read:packages`, in the user-level `~/.npmrc`, never in the repository; the site's own `.npmrc` only names the registry of the `@mrbogomips` scope.

The build needs a release of `@mrbogomips/seo` whose registry has the `artifacts` entry: 0.15.1 as published does not.

A page takes its date from git: a new page does not build until it is committed.

## Gates

```sh
pnpm check:static
pnpm check:browser          # needs: pnpm exec playwright install chromium
pnpm check:previews
```

## Publishing

`.github/workflows/pages.yml` builds the site, runs the gates and deploys `site/dist/` to GitHub Pages. It runs on every push to `main` that changes `site/**` or the workflow, and can be started by hand from the Actions tab. A pull request does not run it: what is published is what is merged.

## The pictures of the artifacts

Every type has a picture made from a model in `examples/`: one made-up shop, told by all of them. The boards have a model for each language, the diagrams share one. The pictures show the plugin's own pages with the `default` theme, and are never retouched.

```sh
node scripts/shots.mjs              # all of them, light and dark
node scripts/shots.mjs shop.erd     # the ones named
```

Take them again when a release changes the look of a page. `scripts/details.mjs` holds the part of each page shown on the home and on phones; `src/data/artifacts.ts` holds the names, the texts and the link of each type. A new type needs a model, a crop, an entry there and a section in a page.

## The home

`index.mdx` and its Italian twin only render `src/components/home/Home.astro`.

- **Words**, in both languages, in `text.ts`, with the version the home names, the install commands and the measurements. A release updates the version; the measurements are those of the README, never others.
- **The opening** in `scene.ts`: the same four things in five notations, a drawing for wide screens and one for phones.
- **What the reader does** in `play.ts`.
- **Without scripts** every part shows its final state. The browser gate compares the text with and without scripts: mark what shows one at a time, or only with scripts, `data-parity-panel`.

## Writing a page

A page is an MDX file under `src/content/docs/`, listed in the sidebar of `astro.config.mjs`, with a `title` of 18 to 48 characters and a `description` of 70 to 160. Every page has an Italian twin with the same file name under `it/`, except `404.md`: do not add `it/404.md`, the checks fail.

- **Sources**: the `SKILL.md`, README and references of each skill, checked against the code. Where they disagree, the code wins.
- **Headings** carry a fixed anchor before their text: `## <a id="edit" />Edit by hand`. The Italian page keeps the same anchors.
- **Links** between pages are absolute, with the base and a final slash: `/artifacts/erd/`, and `/artifacts/it/erd/` in Italian.
- **Pictures**: `<Shot id="erd" lang="en" />`, with `first` on the first of the page.
- **Mermaid** diagrams need `accTitle`, which becomes the caption, and `accDescr`.
