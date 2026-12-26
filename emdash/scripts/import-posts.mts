/**
 * Copies _posts/*.mdx from the Next.js blog into an EmDash site. Posts whose
 * slug already exists are skipped, so it is safe to run again. A post left
 * unpublished by a failed run is reported; delete it permanently, not just to
 * the trash (which keeps its slug), before running again. Delete this script
 * once the Next.js blog is gone.
 *
 *   node scripts/import-posts.mts http://localhost:4321
 *   CF_ACCESS_TOKEN=$(cloudflared access token -app=<url>) node scripts/import-posts.mts <url>
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { markdownToPortableText } from 'emdash/client';
import matter from 'gray-matter';

type Block = { _type: string; _key: string; [field: string]: unknown };
type MediaItem = {
  id: string;
  url: string;
  width?: number;
  height?: number;
};

const ROOT = join(import.meta.dirname, '../..');
const POSTS_DIR = join(ROOT, '_posts');
const baseUrl = process.argv[2]?.replace(/\/$/, '');
if (!baseUrl) throw new Error('Usage: import-posts.mts <site url>');

const LANGUAGES: Record<string, string> = {
  ts: 'typescript',
  js: 'javascript',
  txt: 'plaintext',
  text: 'plaintext',
};
const toLanguage = (name = '') => LANGUAGES[name] ?? name;

async function authenticate(): Promise<Record<string, string>> {
  if (process.env.CF_ACCESS_TOKEN) {
    return { 'cf-access-token': process.env.CF_ACCESS_TOKEN };
  }
  const { hostname } = new URL(baseUrl);
  if (hostname !== 'localhost') throw new Error('CF_ACCESS_TOKEN is required');
  const response = await fetch(
    `${baseUrl}/_emdash/api/setup/dev-bypass?content=0`,
    { redirect: 'manual' },
  );
  const cookies = response.headers.getSetCookie();
  return { cookie: cookies.map((cookie) => cookie.split(';')[0]).join('; ') };
}

const auth = await authenticate();

async function api<T>(
  method: string,
  path: string,
  body?: FormData | object,
): Promise<T> {
  const isForm = body instanceof FormData;
  const response = await fetch(`${baseUrl}/_emdash/api/${path}`, {
    method,
    redirect: 'error',
    headers: {
      ...auth,
      origin: baseUrl,
      'X-EmDash-Request': '1',
      ...(body && !isForm ? { 'content-type': 'application/json' } : {}),
    },
    body: isForm ? body : body && JSON.stringify(body),
  });
  const text = await response.text();
  if (!response.ok) {
    throw new Error(`${method} ${path}: ${response.status} ${text}`);
  }
  return JSON.parse(text).data as T;
}

async function uploadImage(src: string, alt: string): Promise<Block> {
  const file = readFileSync(join(ROOT, 'public', src));
  const form = new FormData();
  const name = src.split('/').at(-1) ?? src;
  form.append('file', new Blob([file], { type: 'image/png' }), name);
  form.append('alt', alt);
  form.append('deduplicate', 'true');
  const { item } = await api<{ item: MediaItem }>('POST', 'media', form);
  return {
    _type: 'image',
    _key: crypto.randomUUID(),
    asset: { _ref: item.id, url: item.url },
    alt,
    width: item.width,
    height: item.height,
  };
}

/** Embeds a block that Markdown cannot express, as the EmDash client does. */
const embed = (block: Omit<Block, '_key'>): string =>
  `\n<!--ec:block ${JSON.stringify({ ...block, _key: crypto.randomUUID() })} -->\n`;

async function toPortableText(mdx: string): Promise<Block[]> {
  // Code is taken out first so that JSX inside it is left alone.
  const code: string[] = [];
  let markdown = mdx.replace(
    /^```(\w*)(?::(\S+))?\n([\s\S]*?)\n?^```$/gm,
    (_, language: string, filename: string | undefined, source: string) => {
      const block = {
        language: toLanguage(language) || undefined,
        code: source,
      };
      code.push(
        embed(
          filename
            ? { _type: 'codeFile', filename, ...block }
            : { _type: 'code', ...block },
        ),
      );
      return `@@CODE${code.length - 1}@@`;
    },
  );

  for (const [tag] of markdown.matchAll(/<Image\s[\s\S]*?\/>/g)) {
    const src = tag.match(/src="([^"]+)"/)?.[1];
    const alt = tag.match(/alt="([^"]+)"/)?.[1] ?? '';
    if (!src) throw new Error(`Unsupported image: ${tag}`);
    const { _key, ...image } = await uploadImage(src, alt);
    markdown = markdown.replace(tag, () => embed(image as Omit<Block, '_key'>));
  }

  markdown = markdown
    .replace(/<OgpCard url="([^"]+)" \/>/g, (_, id: string) =>
      embed({ _type: 'linkPreview', id }),
    )
    // EmDash strips <video> from HTML blocks, so it needs a video block.
    .replace(
      /^<a href="[^"]+">\s*<video[\s\S]*?<source\s+src="([^"]+)"[\s\S]*?<\/a>$/gm,
      (_, url: string) => embed({ _type: 'video', asset: { _ref: url, url } }),
    )
    .replace(/^---$/gm, () => embed({ _type: 'break', style: 'lineBreak' }))
    // Posts link to each other with a bare slug.
    .replace(/\]\((\d{4}-\d{2}-\d{2}-[\w-]+)\)/g, '](/blog/$1)');

  const leftover = markdown
    .replace(/`[^`\n]*`/g, '')
    .match(/<[A-Za-z][^>]*>?|!\[/);
  if (leftover) throw new Error(`Unsupported syntax: ${leftover[0]}`);

  markdown = markdown.replace(
    /@@CODE(\d+)@@/g,
    (_, index: string) => code[Number(index)] ?? '',
  );
  return markdownToPortableText(markdown) as Block[];
}

const toTermSlug = (label: string): string =>
  label
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-|-$/g, '');

type Term = { slug: string; label: string };
const { terms } = await api<{ terms: Term[] }>('GET', 'taxonomies/tag/terms');
const termSlugs = new Map(terms.map((term) => [term.label, term.slug]));

async function ensureTerm(label: string): Promise<string> {
  const known = termSlugs.get(label);
  if (known) return known;
  const slug = toTermSlug(label);
  await api('POST', 'taxonomies/tag/terms', { slug, label });
  termSlugs.set(label, slug);
  return slug;
}

const { items } = await api<{ items: { slug: string; status: string }[] }>(
  'GET',
  'content/posts?limit=100',
);
const existing = new Map(items.map((item) => [item.slug, item.status]));

for (const file of readdirSync(POSTS_DIR).sort()) {
  const slug = file.replace(/\.mdx$/, '');
  const status = existing.get(slug);
  if (status === 'published') {
    console.log(`skip       ${slug}`);
    continue;
  }
  if (status) {
    console.error(`INCOMPLETE ${slug} (${status})`);
    process.exitCode = 1;
    continue;
  }

  const { data, content } = matter(readFileSync(join(POSTS_DIR, file), 'utf8'));
  const blocks = await toPortableText(content);
  const tags: string[] = [];
  for (const tag of data.tags ?? []) tags.push(await ensureTerm(tag));

  const { item } = await api<{ item: { id: string } }>(
    'POST',
    'content/posts',
    {
      slug,
      data: {
        title: data.title,
        excerpt: data.description.trim(),
        content: blocks,
        ...(data.modifiedTime ? { modified_at: data.modifiedTime } : {}),
      },
      taxonomies: { tag: tags },
      createdAt: data.publishedTime,
      publishedAt: data.publishedTime,
    },
  );
  await api('POST', `content/posts/${item.id}/publish`, {
    publishedAt: data.publishedTime,
  });
  console.log(`created    ${slug} (${blocks.length} blocks)`);
}
