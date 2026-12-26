import cloudflare from '@astrojs/cloudflare';
import { cacheCloudflare } from '@astrojs/cloudflare/cache';
import react from '@astrojs/react';
import { access, d1, r2 } from '@emdash-cms/cloudflare';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';
import emdash from 'emdash/astro';
import { codeFilePlugin } from './src/plugins/code-file/index.ts';
import { linkCardPlugin } from './src/plugins/link-card/index.ts';

const DAY = 60 * 60 * 24;

// EmDash purges these tags when the matching content changes, so pages can stay
// cached for long. If a purge fails, a page can stay stale for up to maxAge + swr.
// "all" is never purged automatically; it is a manual switch for every page.
const posts = {
  maxAge: DAY,
  swr: DAY,
  tags: ['posts', 'emdash:taxonomy:tag', 'all'],
};

export default defineConfig({
  output: 'server',
  adapter: cloudflare(),
  // Emits about.html instead of about/index.html, which would redirect to /about/.
  build: { format: 'file' },
  i18n: {
    defaultLocale: 'ja',
    locales: ['ja'],
  },
  cache: { provider: cacheCloudflare() },
  routeRules: {
    // Shorter than the others because it also lists Zenn articles.
    '/': { ...posts, maxAge: 60 * 60 },
    '/blog': posts,
    '/blog/[slug]': posts,
    '/blog/[slug]/opengraph-image': posts,
    '/blog/tags': posts,
    '/blog/tags/[tag]': posts,
    '/blog/rss.xml': posts,
    '/blog/atom.xml': posts,
    '/blog/sitemap.xml': posts,
    '/blog/tags/sitemap.xml': posts,
  },
  // The Next.js site served its social image here, and shared links still point to it.
  redirects: { '/opengraph-image': '/images/opengraph-image.png' },
  vite: { plugins: [tailwindcss()] },
  integrations: [
    react(),
    emdash({
      database: d1({ binding: 'DB', session: 'auto', coalesce: true }),
      storage: r2({ binding: 'MEDIA' }),
      plugins: [codeFilePlugin(), linkCardPlugin()],
      // Cached pages are shared, so the toolbar cannot be rendered into them.
      toolbar: 'client',
      auth: access({
        teamDomain: 'thinceller.cloudflareaccess.com',
        audienceEnvVar: 'CF_ACCESS_AUDIENCE',
        // The admin already exists, so an unknown email is a mistake rather than a new user.
        autoProvision: false,
      }),
    }),
  ],
  devToolbar: { enabled: false },
});
