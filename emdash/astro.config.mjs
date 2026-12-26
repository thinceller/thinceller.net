import cloudflare from "@astrojs/cloudflare";
import { cacheCloudflare } from "@astrojs/cloudflare/cache";
import react from "@astrojs/react";
import { access, d1, r2 } from "@emdash-cms/cloudflare";
import { defineConfig, fontProviders } from "astro/config";
import emdash from "emdash/astro";
import { Features } from "lightningcss";
import { codeFilePlugin } from "./src/plugins/code-file/index.ts";

// EmDash purges these tags when the matching content changes, so pages can stay
// cached for long. If a purge fails, a page can stay stale for up to maxAge + swr.
// Author (byline) edits purge nothing; refresh "all" by hand after changing one.
const cached = (...tags) => ({
	maxAge: 60 * 60 * 24,
	swr: 60 * 60 * 24,
	tags: [...tags, "all"],
});
const FOOTER = "emdash:widget-area:footer";
const SETTINGS = "emdash:settings";
const SIDEBAR = "emdash:widget-area:sidebar";
const TAGS = "emdash:taxonomy:tag";

export default defineConfig({
	output: "server",
	adapter: cloudflare(),
	i18n: {
		defaultLocale: "ja",
		locales: ["ja"],
	},
	cache: { provider: cacheCloudflare() },
	// /search is left out on purpose: its results differ per query.
	routeRules: {
		"/": cached("posts", TAGS, FOOTER),
		"/blog": cached("posts", TAGS, FOOTER),
		"/blog/[slug]": cached("posts", TAGS, SIDEBAR, FOOTER),
		"/tag/[slug]": cached("posts", TAGS, FOOTER),
		"/pages/[slug]": cached("pages", FOOTER),
		"/rss.xml": cached("posts", SETTINGS),
		"/sitemap.xml": cached("posts", "pages", SETTINGS),
		"/sitemap-[collection].xml": cached("posts", "pages", SETTINGS),
	},
	image: {
		layout: "constrained",
		responsiveStyles: true,
	},
	vite: {
		css: {
			// Keep light-dark() native so the footer theme switcher works in
			// production. For older browsers, Lightning CSS otherwise rewrites
			// it into variables that follow only prefers-color-scheme, which the
			// :root.light / :root.dark color-scheme rules in Base.astro can't
			// reach. Browsers without light-dark() get the light fallback in
			// tokens.css.
			lightningcss: { exclude: Features.LightDark },
		},
	},
	integrations: [
		react(),
		emdash({
			database: d1({ binding: "DB", session: "auto", coalesce: true }),
			storage: r2({ binding: "MEDIA" }),
			plugins: [codeFilePlugin()],
			// Cached pages are shared, so the toolbar cannot be rendered into them.
			toolbar: "client",
			auth: access({
				teamDomain: "thinceller.cloudflareaccess.com",
				audienceEnvVar: "CF_ACCESS_AUDIENCE",
				// The admin already exists, so an unknown email is a mistake rather than a new user.
				autoProvision: false,
			}),
		}),
	],
	fonts: [
		{
			provider: fontProviders.google(),
			name: "Inter",
			cssVariable: "--font-body",
			weights: [400, 500, 600, 700],
			fallbacks: ["sans-serif"],
		},
		{
			provider: fontProviders.google(),
			name: "JetBrains Mono",
			cssVariable: "--font-mono",
			weights: [400, 500],
			fallbacks: ["monospace"],
		},
	],
	devToolbar: { enabled: false },
});
