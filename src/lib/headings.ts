import type { PortableTextBlock } from 'emdash';
import GithubSlugger from 'github-slugger';

export type Heading = { id: string; text: string; level: 2 | 3 };

const HEADING_STYLE = /^h[1-6]$/;

/**
 * Assigns an anchor ID to every heading, keyed by the block's `_key`, and
 * collects the h2 and h3 headings for the table of contents.
 */
export function collectHeadings(blocks: PortableTextBlock[]) {
  const slugger = new GithubSlugger();
  const ids = new Map<string, string>();
  const toc: Heading[] = [];

  for (const block of blocks) {
    if (block._type !== 'block' || !('style' in block)) continue;
    const { style, children } = block as {
      style?: string;
      children?: { text?: string }[];
    };
    if (!style || !HEADING_STYLE.test(style)) continue;

    const text = (children ?? []).map((child) => child.text ?? '').join('');
    const id = slugger.slug(text);
    ids.set(block._key, id);
    if (style === 'h2') toc.push({ id, text, level: 2 });
    if (style === 'h3') toc.push({ id, text, level: 3 });
  }

  return { ids, toc };
}
