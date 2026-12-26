# thinceller.net (EmDash)

[EmDash](https://github.com/emdash-cms/emdash) on Astro, running on Cloudflare Workers with D1 and R2. It will replace the Next.js site in the repository root and is staged at new.thinceller.net behind Cloudflare Access.

```bash
pnpm install
pnpm dev        # http://localhost:4321, admin at /_emdash/admin
pnpm typecheck
pnpm deploy     # build and deploy to staging
```

See [AGENTS.md](AGENTS.md) for the pages, schema, and conventions. Based on the EmDash blog template (MIT, see [LICENSE](LICENSE)).
