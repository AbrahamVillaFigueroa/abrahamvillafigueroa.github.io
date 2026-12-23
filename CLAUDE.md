# Personal website — CLAUDE.md

Static personal site and blog built with [Eleventy](https://www.11ty.dev/) (v3). Posts are written in org-mode. The site language is **Spanish**.

## Git workflow — read this first

This project is worked on from several machines and is only kept in sync manually through git. There must be exactly **one** authoritative version, the one on `main` at the remote. So:

**Before making any change**, check that the local repository is up to date:

```bash
git status          # is the working tree clean? are we on main?
git fetch origin
git status -sb      # behind origin/main? then pull before touching anything
git pull --rebase   # if behind
```

If the working tree already has uncommitted changes, or the branch has diverged from `origin/main`, stop and ask before proceeding — don't build new work on top of an unclear state.

**After making any change**, commit it and push it:

```bash
git add <files>
git commit -m "mensaje breve"
git push
```

Don't leave finished work uncommitted or unpushed at the end of a task. A push to `main` also triggers the GitHub Pages deploy (see [Deployment](#deployment)), so pushing is what actually publishes the change.

## Commands

```bash
npm start       # dev server with live reload at localhost:8080
npm run build   # production build → _site/
```

## Project structure

```
.eleventy.js          # Eleventy config: plugins, filters, input/output dirs
src/
  _data/site.js       # global metadata: title, url, author, language
  _includes/
    base.njk          # the only HTML layout (sidebar nav, dark-mode toggle, inline SVG icons)
  assets/
    style.css         # all styles — no frameworks, no build step
    fonts/            # self-hosted WOFF2 fonts (Literata serif, Courier Prime mono, both OFL; the repo is public, so no commercial fonts here)
  index.njk           # homepage (intro + 4 most recent posts)
  posts/              # org-mode blog posts (one file = one post) → /weblog/<slug>/
  pages/              # org-mode standalone pages (enlaces) → /<slug>/
  paginas/
    pagina.njk        # generates one page per org file in pages/ via pagination
  fragmentos/         # org-mode miscelánea fragments (one file = one quote/image/note)
    img/              # images for fragments → /miscelanea/img/
  miscelanea/
    index.njk         # the shuffled grid at /miscelanea/
    fragmento.njk     # generates /miscelanea/<slug>/ per fragment
  publicaciones.md    # /publicaciones/ page
  weblog/
    index.njk         # post listing
    post.njk          # generates one page per org post via pagination
    etiquetas.njk     # one page per tag, posts and fragments mixed in one grid
    etiquetas.11tydata.js  # builds the tag list from both collections (pagination.before)
    etiquetas-index.njk  # tag index at /weblog/etiquetas/
    feed.njk          # Atom feed → /weblog/feed.xml
lib/
  miscelanea.js       # turns posts and fragments into uniform "tarjetas"; merged tags
.github/workflows/
  deploy.yml          # builds and deploys to GitHub Pages on push to main
```

## Writing a post

Create a `.org` file in `src/posts/`. Metadata comes from org keywords at the top:

```org
#+TITLE: El título de la entrada
#+DATE: 2026-05-01
#+FILETAGS: :etiqueta-uno:etiqueta-dos:

Contenido aquí.
```

- `#+FILETAGS:` uses the `:tag:` colon-delimited format.
- The URL of the post is derived from the filename: `mi-entrada.org` → `/weblog/mi-entrada/`.
- Posts are sorted newest-first automatically.

## Adding a fragment to the miscelánea

Create a `.org` file in `src/fragmentos/`. Every keyword except `#+DATE:` is optional:

```org
#+TIPO: cita              ← cita | imagen | nota (default: nota, or imagen if #+IMAGEN: is set)
#+TITLE: Opcional
#+FUENTE: Autor, /Obra/, p. 12  ← attribution for a quote, caption for an image
#+IMAGEN: img/foto.jpg    ← relative to src/fragmentos/ (or an absolute URL)
#+FORMATO: vertical       ← images only: horizontal (default, two columns) | vertical (one column)
#+DATE: 2026-12-05
#+FILETAGS: :cine:libros:

Texto de la cita o de la nota.
```

`#+FUENTE:` is plain text with org italics: put a book's or whole work's title in `/slashes/` and an article's or chapter's in “quotes” (`Autor, “Artículo”, p. 3`). Only the title is italic; the rest of the line is upright (`fuenteHtml` in `lib/miscelanea.js`). sitio's papis completion writes it this way.

- Tags are the **same** as the weblog's: `/weblog/etiquetas/<tag>/` shows posts and fragments together in one grid, without distinguishing them.
- The grid is reordered on every visit: the three newest items stay at the front (shuffled among themselves) and the rest is shuffled (newest-first without JavaScript). A card spans one or two columns by type and length (`tamano()` in `lib/miscelanea.js`) and is as tall as its content (the script in `_includes/barajar.njk` sizes each card's grid rows). Text past a word budget (`PRESUPUESTO`) is cut with "…" and read in full on the fragment's page. Quote cards don't show the source.
- A fragment page shows its date and tags (the tags are the way to related items), an up-arrow icon back to `/miscelanea/`, and a shuffle icon that opens a random fragment.
- Images are served as-is: resize photos before adding them.

## How the org plugin works

`eleventy-plugin-org` is **not** a standard Eleventy template engine. It reads `.org` files from a directory (`orgDir`), converts them to HTML, and exposes collections. It is registered three times in `.eleventy.js`:

- `src/posts/` → `collections.org` (blog posts) and `collections.orgTags` — array of `{ tagName, posts[] }`, one entry per tag
- `src/pages/` → `collections.orgPages` (standalone pages)
- `src/fragmentos/` → `collections.orgFragmentos` (miscelánea)

Each item has `{ data.slug, title, date, tags, content }`, plus any other org keyword on `data`, lowercased (the plugin runs `uniorg-extract-keywords`): that is how `#+TIPO:` becomes `item.data.tipo`. Post pages are generated by `src/weblog/post.njk` using Eleventy pagination over `collections.org` (one page per item). Standalone pages work the same way via `src/paginas/pagina.njk` over `collections.orgPages`, and fragment pages via `src/miscelanea/fragmento.njk` over `collections.orgFragmentos`. Tag pages do **not** use the plugin's `orgTags`: `etiquetas.11tydata.js` builds them from posts and fragments together.

**Important:** post metadata lives at `post.data.slug`, `post.title`, `post.date`, `post.tags`, `post.content` — not as standard Eleventy front matter.

## Custom filters (`.eleventy.js`)

| Filter | Usage | Purpose |
|---|---|---|
| `head` | `collection \| head(n)` | First N items of an array |
| `isoDate` | `date \| isoDate` | Formats a date as `YYYY-MM-DD` |
| `spanishDate` | `date \| spanishDate` | Formats a date as `D de mes de AAAA` |
| `stripLeadingSlash` | `post.data.slug \| stripLeadingSlash` | Removes the leading `/` from slugs for building URLs |
| `demoteHeadings` | `content \| demoteHeadings` | Rewrites `h1` → `h2` in org content so body headings sit below the page title |
| `localizeFootnotes` | `content \| localizeFootnotes` | Renames the org plugin's "Footnotes:" heading to Spanish |
| `fixFootnoteLinks` | `content \| fixFootnoteLinks` | Rewrites footnote hrefs to same-page anchors (the plugin emits slug-based URLs that 404) |
| `comoTarjetas` | `collections.org \| comoTarjetas("weblog")` | Normalizes posts (`"weblog"`) or fragments (`"miscelanea"`) into cards for `tarjeta.njk` |
| `agruparEtiquetas` | `tarjetas \| agruparEtiquetas` | `[{ tagName, items[] }]` across cards, alphabetical |

The RSS plugin (`@11ty/eleventy-plugin-rss`) also adds `dateToRfc3339` and `getNewestCollectionItemDate`.

## Styles and dark mode

All styles are in `src/assets/style.css`. Design tokens are CSS custom properties on `:root` (light) and `[data-theme="dark"]`. No JavaScript build step — the CSS is copied as-is.

**Links have one format, defined once** in the "Links" section of `style.css`: text colour with a thin grey underline; on hover or keyboard focus, text and underline turn `--accent`. The current page's link has a thicker underline. Icon links (an `a` whose direct child is an `.icon`) go from grey to `--accent` with no underline, and cards get an accent outline. Don't add link colours or underlines to a section's own rules.

The dark-mode toggle button in `base.njk` sets `data-theme` on `<html>` and persists the choice in `localStorage`. A small inline `<script>` in `<head>` applies the saved theme before paint to avoid flash.

## Copyright and licence

Abraham's own texts are CC BY-NC-ND 4.0. The footer in `base.njk` (`.pie`) and the feed's `<rights>` say so, from `license` and `year` in `src/_data/site.js`. "Salvo material ajeno" excludes quotes, other people's images, the fonts and the ASCII art. A CC licence can't be withdrawn from copies already out, so don't change it without asking.

## Deployment

Push to `main` → GitHub Actions builds the site and deploys `_site/` to GitHub Pages via the official Pages actions. Requires **Settings → Pages → Source: GitHub Actions** to be enabled in the repo.

Update `url` in `src/_data/site.js` to match the actual GitHub Pages URL before first deploy.
