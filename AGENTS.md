This is an EmDash site -- a CMS built on Astro with a full admin UI.

## Commands

```bash
pnpm dev              # Start the Astro dev server
npx emdash types      # Regenerate TypeScript types from a running site
```

The admin UI is at `http://localhost:4321/_emdash/admin`.

## Key Files

| File                     | Purpose                                                                |
| ------------------------ | ---------------------------------------------------------------------- |
| `astro.config.mjs`       | Astro config with `emdash()` integration, database, and storage        |
| `src/live.config.ts`     | EmDash loader registration (boilerplate -- don't modify)               |
| `seed/seed.json`         | Schema for fresh databases (collections, fields, taxonomies)           |
| `emdash-env.d.ts`        | Generated types for collections (auto-regenerated on dev server start) |
| `src/layouts/Base.astro` | Base layout and page metadata                                          |
| `src/pages/`             | Astro pages -- all server-rendered                                     |

## Skills

Agent skills are in `.agents/skills/`. Load them when working on specific tasks:

- **building-emdash-site** -- Querying content, rendering Portable Text, schema design, seed files, site features (menus, widgets, search, SEO, comments, bylines). Start here.
- **creating-plugins** -- Building EmDash plugins with hooks, storage, admin UI, API routes, and Portable Text block types.
- **emdash-cli** -- CLI commands for content management, seeding, type generation, and visual editing flow.

## Documentation

The EmDash docs are available as an MCP server at `https://docs.emdashcms.com/mcp`. When you need to verify an API, hook, config option, field type, or pattern, call `search_docs` against the live documentation rather than relying on training-data recall. The docs reflect current behaviour; assumptions may not.

`.mcp.json` registers the docs server for Claude Code.

## Rules

- All content pages must be server-rendered (`output: "server"`). No `getStaticPaths()` for CMS content.
- `entry.id` is the slug (for URLs). `entry.data.id` is the database ULID (for API calls like `getEntryTerms`).
- Pass content-query hints to `Astro.cache.set(cacheHint)`.
- Taxonomy names in queries must match the seed's `"name"` field exactly (e.g., `"category"` not `"categories"`).

## This site

thinceller.net: a personal site and tech blog in Japanese, ported from Next.js. Keep the design, URLs, page titles, heading anchors, and JSON-LD stable.

| Page                               | Path                                                          |
| ---------------------------------- | ------------------------------------------------------------- |
| Home (latest posts, Zenn articles) | `/`                                                           |
| About                              | `/about`                                                      |
| Post list                          | `/blog`                                                       |
| Post                               | `/blog/[slug]`                                                |
| Post social image                  | `/blog/[slug]/opengraph-image`                                |
| Tag list, posts by tag             | `/blog/tags`, `/blog/tags/[label]`                            |
| Feeds                              | `/blog/rss.xml`, `/blog/atom.xml`                             |
| Sitemaps                           | `/sitemap.xml`, `/blog/sitemap.xml`, `/blog/tags/sitemap.xml` |

Tag URLs use the tag's label, not its slug (`/blog/tags/Next.js`).

## Schema

- `posts`: `title`, `excerpt` (also the SEO description), `content` (Portable Text), `modified_at` (optional, the reader-facing update date). The publish date is the built-in `publishedAt`.
- `tag` taxonomy. EmDash creates `category` on every fresh database; the seed detaches it from posts because it is unused.
- EmDash menus, widgets, comments, and search are not used.

## Post body

`src/components/PostBody.astro` maps Portable Text blocks to components in `src/components/post/`. Block types it does not list, such as `video`, `table`, and `htmlBlock`, use EmDash's built-in renderers. Plain elements (paragraphs, lists, quotes) are styled by `.post-body` in `src/styles/global.css`.

- `codeFile` (`src/plugins/code-file/`): code with a file name. Use it instead of `filename` on the built-in `code` block, which the admin editor drops on save.
- `linkPreview` (`src/plugins/link-card/`): link card. `src/pages/blog/[slug]/index.astro` fetches its data before rendering, so that a failed fetch can shorten the page's cache lifetime. A link to a post on this site reads the database instead, because the Worker cannot fetch its own domain. Links to other pages on this site show only the URL.
- `speakerDeck` (`src/plugins/speaker-deck/`): Speaker Deck slides from the deck's URL. The post page looks up the player's URL through oEmbed, like the link card's data. A failed lookup shows a plain link.
- Code is highlighted by Shiki. A new language must be added to `src/lib/shiki.ts`.

## Markdown for agents

Every page above that returns HTML also returns Markdown from the same URL when the request's `Accept` header prefers `text/markdown`. The page's frontmatter checks `prefersMarkdown()` and returns `markdownResponse()` (`src/lib/markdown.ts`). A new page needs the same check, and a new block type needs a case in `postBodyMarkdown()`. A prerendered page cannot do this, because static files skip the Worker.

The middleware adds `Vary: Accept` to both formats, so the Workers Cache stores one copy for each `Accept` value.

## Review panel

`src/plugins/review/` adds a 校正 panel to the post editor's settings. It runs textlint on the unsaved body in a Web Worker in the browser, so it adds nothing to the Cloudflare Worker's code or CPU time.

- `.textlintrc.json` sets the rules here and for the textlint CLI. A new rule or preset must also be imported in `lint.worker.ts`.
- Portable Text is turned into textlint's syntax tree directly (`portable-text.ts`). Only text blocks are checked, not code, embeds, tables, or the title and excerpt.
- `browser/` and the aliases in `astro.config.mjs` replace the Node modules that textlint's rules import.

## Caching

Public pages are stored in the Workers Cache for a day and purged by tag when a post changes (`routeRules` in `astro.config.mjs`). A post's social image is kept for up to 30 days and purged only when that post changes. Every deploy empties the cache. Add a rule for every new public page that reads posts. Throw when a query fails (`getPosts` does), so that an empty page is never cached.

## Style

Tailwind CSS v4 with the default theme plus the `text-custom-*` sizes. Dark mode follows `data-theme` on `<html>`. Reuse the existing spacing and borders. Biome formats and lints the repository (`pnpm lint`).

Colours are named by role in `src/styles/global.css`, and each switches between its light and dark value by itself. Use these instead of a `gray-*`/`blue-*` pair with `dark:`:

| Role                             | Classes                                                  |
| -------------------------------- | -------------------------------------------------------- |
| Page, card background            | `bg-canvas`, `bg-surface`                                |
| Text: default, secondary, faint  | `text-ink`, `text-muted`, `text-faint`                   |
| Border: default, subtle, card    | `border-line`, `border-line-subtle`, `border-line-card`  |
| Link: in text, standalone, hover | `text-link`, `text-link-strong`, `hover:text-link-hover` |

Rarely used colours stay plain `dark:` pairs.
