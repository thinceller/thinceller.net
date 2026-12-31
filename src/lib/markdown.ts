import type { PortableTextBlock } from 'emdash';
import { portableTextToMarkdown } from 'emdash/client';
import { BLOG_URL } from './constants';
import { formatDate } from './date';
import type { Post } from './posts';

/**
 * Whether the client names Markdown in its Accept header and likes it at least
 * as much as HTML. Wildcards alone keep HTML, since browsers and crawlers send them.
 */
export function prefersMarkdown(request: Request): boolean {
  const quality = new Map<string, number>();
  for (const range of (request.headers.get('Accept') ?? '').split(',')) {
    const [type, ...params] = range
      .split(';')
      .map((part) => part.trim().toLowerCase());
    const q = params.find((param) => param.startsWith('q='))?.slice(2);
    quality.set(type, q === undefined ? 1 : Number(q) || 0);
  }
  const markdown = quality.get('text/markdown') ?? 0;
  const html =
    quality.get('text/html') ?? quality.get('text/*') ?? quality.get('*/*');
  return markdown > 0 && markdown >= (html ?? 0);
}

type Metadata = {
  title: string;
  description: string;
  url: string;
  published?: string;
  updated?: string;
  tags?: string[];
};

/** JSON strings and arrays are valid YAML, so values need no other escaping. */
export function markdownResponse(metadata: Metadata, body: string): Response {
  const frontmatter = Object.entries(metadata)
    .filter(([, value]) => value !== undefined)
    .map(([key, value]) => `${key}: ${JSON.stringify(value)}`)
    .join('\n');
  return new Response(
    `---\n${frontmatter}\n---\n\n# ${escapeText(metadata.title)}\n\n${body.trim()}\n`,
    { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } },
  );
}

const escapeText = (text: string): string =>
  text.replace(/\s+/g, ' ').replace(/[\\`*_[\]<>~]/g, '\\$&');

export const markdownLink = (text: string, url: string): string =>
  URL.canParse(url, BLOG_URL)
    ? `[${escapeText(text)}](<${new URL(url, BLOG_URL).href}>)`
    : escapeText(text);

export const postListMarkdown = (posts: Post[]): string =>
  posts
    .map(({ slug, title, description, publishedTime }) => {
      const link = markdownLink(title, `/blog/${encodeURIComponent(slug)}`);
      const summary = description && `: ${escapeText(description)}`;
      return `- ${link} (${formatDate(publishedTime)})${summary}`;
    })
    .join('\n');

function codeMarkdown(code: string, language = '', filename?: string): string {
  const longest = Math.max(
    2,
    ...[...code.matchAll(/`+/g)].map(([run]) => run.length),
  );
  const fence = '`'.repeat(longest + 1);
  const block = `${fence}${language}\n${code}\n${fence}`;
  return filename ? `\`${filename}\`\n\n${block}` : block;
}

type MediaNode = {
  alt?: string;
  caption?: string;
  asset?: { _ref?: string; url?: string };
};

function imageMarkdown({ alt, caption, asset }: MediaNode): string {
  const url = asset?.url ?? `/_emdash/api/media/file/${asset?._ref}`;
  const image = `!${markdownLink(alt ?? '', url)}`;
  return caption ? `${image}\n\n${escapeText(caption)}` : image;
}

type TextBlock = PortableTextBlock & {
  style?: string;
  children?: { text?: string }[];
};
type TableRow = {
  cells: {
    content: { _type: string; text?: string }[];
    markDefs?: { _type: string; _key: string }[];
  }[];
};

// EmDash's own converter leaves tables it cannot represent exactly as JSON.
function tableMarkdown(rows: TableRow[]): string {
  const lines = rows.map(({ cells }) => {
    const texts = cells.map(({ content, markDefs }) =>
      portableTextToMarkdown([{ _type: 'block', children: content, markDefs }])
        .trim()
        .replaceAll('\\\n', '<br>')
        .replaceAll('|', '\\|'),
    );
    return `| ${texts.join(' | ')} |`;
  });
  const columns = rows[0]?.cells.length ?? 0;
  lines.splice(1, 0, `|${' --- |'.repeat(columns)}`);
  return lines.join('\n');
}

// EmDash's converter also leaves headings with line breaks as JSON.
function withoutHeadingBreaks(block: PortableTextBlock): PortableTextBlock {
  const { style, children } = block as TextBlock;
  if (!style?.startsWith('h')) return block;
  return {
    ...block,
    children: children?.map((child) => ({
      ...child,
      text: child.text?.replace(/[\r\n]+/g, ' '),
    })),
  } as PortableTextBlock;
}

/** Mirrors the block types in PostBody.astro. */
export async function postBodyMarkdown(
  blocks: PortableTextBlock[],
  { ogp, speakerDecks }: Pick<App.Locals, 'ogp' | 'speakerDecks'>,
): Promise<string> {
  const parts: string[] = [];
  // Converted together, because list items are separate blocks.
  let standard: PortableTextBlock[] = [];
  const flush = () => {
    if (standard.length > 0) {
      parts.push(portableTextToMarkdown(standard).trimEnd());
    }
    standard = [];
  };

  for (const block of blocks) {
    const custom = await customBlockMarkdown(block);
    if (custom === null) {
      standard.push(withoutHeadingBreaks(block));
      continue;
    }
    flush();
    parts.push(custom);
  }
  flush();
  return parts.filter(Boolean).join('\n\n');

  async function customBlockMarkdown(
    block: PortableTextBlock,
  ): Promise<string | null> {
    const node = block as {
      id?: string;
      code?: string;
      language?: string;
      filename?: string;
      html?: string;
      src?: string;
    } & MediaNode & { images?: MediaNode[]; rows?: TableRow[] };
    switch (block._type) {
      case 'break':
        return '---';
      case 'code':
      case 'codeFile':
        return codeMarkdown(node.code ?? '', node.language, node.filename);
      case 'htmlBlock':
        return node.html ?? '';
      case 'iframe':
        return node.src ? markdownLink(node.src, node.src) : '';
      case 'image':
        return imageMarkdown(node);
      case 'gallery':
        return (node.images ?? []).map(imageMarkdown).join('\n\n');
      case 'video': {
        const url = node.asset?.url;
        return url ? markdownLink(node.caption ?? url, url) : '';
      }
      case 'table':
        return tableMarkdown(node.rows ?? []);
      case 'linkPreview': {
        const url = node.id ?? '';
        return markdownLink((await ogp?.get(url))?.title ?? url, url);
      }
      case 'speakerDeck': {
        const url = node.id ?? '';
        return markdownLink((await speakerDecks?.get(url))?.title ?? url, url);
      }
      case 'block':
        return null;
      default:
        return '';
    }
  }
}
