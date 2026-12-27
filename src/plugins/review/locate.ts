import { type Block, blockText, isTextBlock } from './portable-text';

/**
 * Finds a piece of a block's text in the open editor. The editor's DOM has no
 * block keys, so a block is matched by its text and its place among blocks
 * with the same text. Returns null when the text is no longer there.
 */
export function findInEditor(
  editor: Element,
  blocks: Block[],
  blockKey: string,
  start: number,
  end: number,
): Range | null {
  const textBlocks = blocks.filter(isTextBlock);
  const index = textBlocks.findIndex((block) => block._key === blockKey);
  if (index < 0) return null;
  const text = blockText(textBlocks[index]);
  const ordinal = textBlocks
    .slice(0, index)
    .filter((block) => blockText(block) === text).length;

  const element = [...editor.querySelectorAll('p, h1, h2, h3, h4, h5, h6')]
    .filter((candidate) => {
      // The editor itself has the attribute while the post is read-only.
      const excluded = candidate.closest('table, [contenteditable="false"]');
      return !excluded || excluded === editor;
    })
    .filter((candidate) => renderedText(candidate) === text)[ordinal];
  return element ? toRange(element, start, end) : null;
}

/** Text nodes and line breaks that stand for characters of the block. */
function textNodes(element: Element): (Text | HTMLBRElement)[] {
  const walker = document.createTreeWalker(
    element,
    NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
    (node) => {
      if (node instanceof Text) return NodeFilter.FILTER_ACCEPT;
      if ((node as Element).getAttribute('contenteditable') === 'false') {
        return NodeFilter.FILTER_REJECT;
      }
      return node instanceof HTMLBRElement &&
        !node.classList.contains('ProseMirror-trailingBreak')
        ? NodeFilter.FILTER_ACCEPT
        : NodeFilter.FILTER_SKIP;
    },
  );
  const nodes: (Text | HTMLBRElement)[] = [];
  while (walker.nextNode()) {
    nodes.push(walker.currentNode as Text | HTMLBRElement);
  }
  return nodes;
}

function nodeText(node: Text | HTMLBRElement): string {
  return node instanceof Text ? node.data : '\n';
}

function renderedText(element: Element): string {
  return textNodes(element).map(nodeText).join('');
}

function toRange(element: Element, start: number, end: number): Range {
  const range = document.createRange();
  let offset = 0;
  let started = false;
  for (const node of textNodes(element)) {
    const next = offset + nodeText(node).length;
    if (!started && start < next) {
      if (node instanceof Text) range.setStart(node, start - offset);
      else range.setStartBefore(node);
      started = true;
    }
    if (started && end <= next) {
      if (node instanceof Text) range.setEnd(node, end - offset);
      else range.setEndAfter(node);
      return range;
    }
    offset = next;
  }
  // A finding can be at the very end, such as a missing full stop.
  range.selectNodeContents(element);
  range.collapse(false);
  return range;
}
