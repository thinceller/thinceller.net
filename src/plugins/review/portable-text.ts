import type { TxtDocumentNode } from '@textlint/ast-node-types';

export interface Span {
  _type: string;
  _key: string;
  text?: string;
  marks?: string[];
}

export interface Block {
  _type: string;
  _key: string;
  style?: string;
  listItem?: string;
  children?: Span[];
  markDefs?: { _key: string; href?: string }[];
}

/** Where a block sits in the text given to textlint. */
interface BlockSource {
  key: string;
  start: number;
  /** Ranges of the block's own text, without the Markdown markers. */
  spans: [number, number][];
}

interface Node {
  type: string;
  range: [number, number];
  children?: Node[];
  [property: string]: unknown;
}

export function isTextBlock(block: Block): boolean {
  return block._type === 'block' && blockText(block) !== '';
}

export function blockText(block: Block): string {
  return (block.children ?? []).map((span) => span.text ?? '').join('');
}

/**
 * Builds textlint's syntax tree directly, because going through Markdown would
 * need escaping. Some rules match Markdown in the source, so list and bold
 * markers are written into it.
 */
export function toTextlintAst(blocks: Block[]) {
  let text = '';
  const sources: BlockSource[] = [];
  const children: Node[] = [];

  const write = (part: string): Node['range'] => {
    const start = text.length;
    text += part;
    return [start, text.length];
  };

  const writeInline = (block: Block, source: BlockSource): Node[] => {
    const nodes: Node[] = [];
    let strong: { start: number; children: Node[] } | undefined;
    const closeStrong = () => {
      if (!strong) return;
      const [, end] = write('**');
      const range: Node['range'] = [strong.start, end];
      nodes.push({ type: 'Strong', children: strong.children, range });
      strong = undefined;
    };
    for (const span of block.children ?? []) {
      if (!span.text) continue;
      if (!span.marks?.includes('strong')) closeStrong();
      else strong ??= { start: write('**')[0], children: [] };
      const range = write(span.text);
      source.spans.push(range);
      (strong?.children ?? nodes).push(inlineNode(block, span, range));
    }
    closeStrong();
    return nodes;
  };

  for (const block of blocks) {
    if (block._type === 'block' && !isTextBlock(block)) continue;
    if (text) write('\n\n');

    // Rules look at what follows a paragraph, so other blocks keep their place.
    if (block._type !== 'block') {
      const isCode = block._type === 'code' || block._type === 'codeFile';
      children.push(
        isCode
          ? { type: 'CodeBlock', value: '', range: write('```\n```') }
          : { type: 'Html', value: '<div>', range: write('<div>') },
      );
      continue;
    }

    const start = text.length;
    const source: BlockSource = { key: block._key, start, spans: [] };
    sources.push(source);
    const ordered = block.listItem === 'number';
    if (block.listItem) write(ordered ? '1. ' : '- ');
    const bodyStart = text.length;
    const inline = writeInline(block, source);
    const node = blockNode(block, inline, [bodyStart, text.length]);
    if (!block.listItem) {
      children.push(node);
      continue;
    }

    const range: Node['range'] = [start, text.length];
    const item: Node = { type: 'ListItem', children: [node], range };
    const previous = children.at(-1);
    if (previous?.type === 'List' && previous.ordered === ordered) {
      previous.children?.push(item);
      previous.range[1] = text.length;
    } else {
      children.push({
        type: 'List',
        ordered,
        children: [item],
        range: [...range],
      });
    }
  }

  const document = withPositions(
    { type: 'Document', children, range: [0, text.length] },
    text,
  );
  return { text, sources, ast: document as unknown as TxtDocumentNode };
}

/** Turns a range of the text given to textlint into offsets in one block's text. */
export function toBlockRange(
  sources: BlockSource[],
  [start, end]: readonly [number, number],
) {
  const source = sources.findLast((block) => block.start <= start);
  if (!source) return null;
  const offset = (index: number) =>
    source.spans.reduce(
      (sum, [from, to]) => sum + Math.max(0, Math.min(index, to) - from),
      0,
    );
  return { blockKey: source.key, start: offset(start), end: offset(end) };
}

function inlineNode(block: Block, span: Span, range: Node['range']): Node {
  const marks = span.marks ?? [];
  if (marks.includes('code')) return { type: 'Code', value: span.text, range };

  let node: Node = { type: 'Str', value: span.text, range };
  if (marks.includes('em'))
    node = { type: 'Emphasis', children: [node], range };
  const link = block.markDefs?.find(
    (def) => def.href && marks.includes(def._key),
  );
  if (link) node = { type: 'Link', url: link.href, children: [node], range };
  return node;
}

function blockNode(block: Block, children: Node[], range: Node['range']): Node {
  const heading = /^h([1-6])$/.exec(block.style ?? '');
  if (heading) {
    return { type: 'Header', depth: Number(heading[1]), children, range };
  }
  const paragraph = { type: 'Paragraph', children, range };
  return block.style === 'blockquote'
    ? { type: 'BlockQuote', children: [paragraph], range }
    : paragraph;
}

function withPositions(root: Node, text: string): Node {
  const lineStarts = [0];
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '\n') lineStarts.push(i + 1);
  }
  const position = (index: number) => {
    const line = lineStarts.findLastIndex((start) => start <= index);
    return { line: line + 1, column: index - lineStarts[line] };
  };
  const visit = (node: Node): Node => ({
    ...node,
    raw: text.slice(...node.range),
    loc: { start: position(node.range[0]), end: position(node.range[1]) },
    ...(node.children && { children: node.children.map(visit) }),
  });
  return visit(root);
}
