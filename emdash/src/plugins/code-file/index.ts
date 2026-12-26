import type { PluginDescriptor } from 'emdash';
import { definePlugin } from 'emdash';

const ID = 'code-file';
const VERSION = '0.1.0';

// IDs match the language picker of EmDash's own code block, which has no Nix.
const LANGUAGES = [
  ['tsx', 'TSX'],
  ['typescript', 'TypeScript'],
  ['javascript', 'JavaScript'],
  ['json', 'JSON'],
  ['yaml', 'YAML'],
  ['bash', 'Bash'],
  ['html', 'HTML'],
  ['css', 'CSS'],
  ['astro', 'Astro'],
  ['markdown', 'Markdown'],
  ['nix', 'Nix'],
  ['toml', 'TOML'],
  ['rust', 'Rust'],
  ['sql', 'SQL'],
  ['plaintext', 'テキスト'],
] as const;

/**
 * Code block with a file name. EmDash's own code block renders `filename`,
 * but its editor drops the value on save, so the file name needs its own block.
 * Rendered by src/components/post/CodeBlock.astro.
 */
export function codeFilePlugin(): PluginDescriptor {
  return {
    id: ID,
    version: VERSION,
    format: 'native',
    entrypoint: '/src/plugins/code-file/index.ts',
  };
}

export function createPlugin() {
  return definePlugin({
    id: ID,
    version: VERSION,
    displayName: 'ファイル名付きコード',
    admin: {
      portableTextBlocks: [
        {
          type: 'codeFile',
          label: 'ファイル名付きコード',
          icon: 'code',
          description: 'ファイル名を表示するコードブロック',
          category: 'コード',
          fields: [
            {
              type: 'text_input',
              action_id: 'filename',
              label: 'ファイル名',
              placeholder: 'src/index.ts',
            },
            {
              type: 'select',
              action_id: 'language',
              label: '言語',
              options: LANGUAGES.map(([value, label]) => ({ value, label })),
            },
            {
              type: 'text_input',
              action_id: 'code',
              label: 'コード',
              multiline: true,
            },
          ],
        },
      ],
    },
  });
}
