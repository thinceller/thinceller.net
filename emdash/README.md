# thinceller.net (EmDash)

[EmDash](https://github.com/emdash-cms/emdash) on Astro, running on Cloudflare Workers with D1 and R2. It serves thinceller.net, in place of the Next.js site in the repository root. The same Worker also answers at new.thinceller.net. Cloudflare Access protects thinceller.net/_emdash and all of new.thinceller.net.

```bash
pnpm install
pnpm dev        # http://localhost:4321, admin at /_emdash/admin
pnpm typecheck
pnpm run deploy # build and deploy to production (thinceller.net)
```

See [AGENTS.md](AGENTS.md) for the pages, schema, and conventions. Based on the EmDash blog template (MIT, see [LICENSE](LICENSE)).
