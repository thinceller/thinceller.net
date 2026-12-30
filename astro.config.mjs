import { fileURLToPath } from 'node:url';
import cloudflare from '@astrojs/cloudflare';
import { cacheCloudflare } from '@astrojs/cloudflare/cache';
import react from '@astrojs/react';
import { access, d1, r2 } from '@emdash-cms/cloudflare';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';
import emdash from 'emdash/astro';
import { codeFilePlugin } from './src/plugins/code-file/index.ts';
import { linkCardPlugin } from './src/plugins/link-card/index.ts';
import { reviewPlugin } from './src/plugins/review/index.ts';
import { speakerDeckPlugin } from './src/plugins/speaker-deck/index.ts';

const DAY = 60 * 60 * 24;

// EmDash purges these tags when the matching content changes, so pages can stay
// cached for long. If a purge fails, a page can stay stale for up to maxAge + swr.
// "all" is never purged automatically; it is a manual switch for every page.
const posts = {
  maxAge: DAY,
  swr: DAY,
  tags: ['posts', 'emdash:taxonomy:tag', 'all'],
};

const browserModule = (name) =>
  fileURLToPath(
    new URL(`./src/plugins/review/browser/${name}.cjs`, import.meta.url),
  );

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
    // The route adds the post's own tag. Without "posts", a change to another post
    // does not purge the image, which is slow to draw.
    '/blog/[slug]/opengraph-image': { ...posts, tags: ['all'] },
    '/blog/tags': posts,
    '/blog/tags/[tag]': posts,
    '/blog/rss.xml': posts,
    '/blog/atom.xml': posts,
    '/blog/sitemap.xml': posts,
    '/blog/tags/sitemap.xml': posts,
  },
  // The Next.js site served its social image here, and shared links still point to it.
  redirects: { '/opengraph-image': '/images/opengraph-image.png' },
  vite: {
    plugins: [tailwindcss()],
    resolve: {
      // textlint's rules import these, and Vite gives browsers empty modules for Node's APIs.
      alias: {
        assert: browserModule('assert'),
        path: 'path-browserify',
        untildify: browserModule('untildify'),
      },
    },
    // An editor tab left open across a deploy still asks for the review worker by its old name, so
    // the name has no hash. It is outside /_astro, where files are cached as immutable.
    worker: {
      rolldownOptions: { output: { entryFileNames: 'workers/[name].js' } },
    },
    // Only the review worker imports these. Vite would find them on its first run and reload the editor.
    optimizeDeps: {
      include: [
        '@textlint/kernel',
        '@textlint-ja/textlint-rule-preset-ai-writing',
        'textlint-rule-preset-ja-spacing',
        'textlint-rule-preset-ja-technical-writing',
        'textlint-rule-spellcheck-tech-word',
      ],
    },
  },
  integrations: [
    react(),
    emdash({
      database: d1({ binding: 'DB', session: 'auto', coalesce: true }),
      storage: r2({ binding: 'MEDIA' }),
      plugins: [
        codeFilePlugin(),
        linkCardPlugin(),
        speakerDeckPlugin(),
        reviewPlugin(),
      ],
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
