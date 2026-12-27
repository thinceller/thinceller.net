# thinceller.net

[EmDash](https://github.com/emdash-cms/emdash) on Astro, running on Cloudflare Workers with D1 and R2. It serves [thinceller.net](https://thinceller.net/). The same Worker also answers at new.thinceller.net. Cloudflare Access protects thinceller.net/_emdash and all of new.thinceller.net.

```bash
pnpm install
pnpm dev        # http://localhost:4321, admin at /_emdash/admin
pnpm typecheck
pnpm test:e2e
pnpm run deploy # build and deploy to production (thinceller.net) by hand
```

## Deployment

[Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/) deploys `main` to production and gives every other branch a [Preview](https://developers.cloudflare.com/workers/previews/), whose URL it comments on the pull request. Its settings live in the Cloudflare dashboard (Worker `thinceller-net-emdash` > Settings > Builds):

| Setting           | Value                    |
| ----------------- | ------------------------ |
| Production branch | `main`                   |
| Build command     | (empty)                  |
| Deploy command    | `pnpm run deploy`        |
| Preview command   | `npx cf previews deploy` |
| Preview builds    | enabled                  |

Previews share one D1 database, R2 bucket, and KV namespace, all separate from production. To fill them with the published posts, open any Preview's `/blog` once so that EmDash creates the tables, then run `pnpm preview:sync`. Pages cached before the sync stay empty until the next push to that branch.

The Cloudflare Access application `thinceller.net previews` puts every Preview behind the same Google login as the admin. The admin itself does not work in Previews, whose database has no users.

See [AGENTS.md](AGENTS.md) for the pages, schema, and conventions. Based on the EmDash blog template (MIT, see [LICENSE](LICENSE)).
