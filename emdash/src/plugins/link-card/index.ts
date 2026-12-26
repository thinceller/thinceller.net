import type { PluginDescriptor } from 'emdash';
import { definePlugin } from 'emdash';

const ID = 'link-card';
const VERSION = '0.1.0';

/**
 * Link card that shows the Open Graph data of a URL. The block type and its
 * `id` field match `@emdash-cms/plugin-embeds`, so the official plugin can
 * replace this one without converting stored content.
 */
export function linkCardPlugin(): PluginDescriptor {
  return {
    id: ID,
    version: VERSION,
    format: 'native',
    entrypoint: '/src/plugins/link-card/index.ts',
  };
}

export function createPlugin() {
  return definePlugin({
    id: ID,
    version: VERSION,
    displayName: 'リンクカード',
    admin: {
      portableTextBlocks: [
        {
          type: 'linkPreview',
          label: 'リンクカード',
          icon: 'link-external',
          description: 'リンク先のタイトルと画像を表示するカード',
          category: '埋め込み',
          placeholder: 'https://example.com/',
        },
      ],
    },
  });
}
