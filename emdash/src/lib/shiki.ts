import { createHighlighterCore, type HighlighterCore } from 'shiki/core';
import { createJavaScriptRegexEngine } from 'shiki/engine/javascript';

let highlighter: Promise<HighlighterCore> | undefined;

// The JavaScript engine is used because Workers cannot compile the default
// engine's inlined WebAssembly at runtime.
const getHighlighter = (): Promise<HighlighterCore> => {
  highlighter ??= createHighlighterCore({
    themes: [import('shiki/themes/night-owl.mjs')],
    langs: [
      import('shiki/langs/astro.mjs'),
      import('shiki/langs/bash.mjs'),
      import('shiki/langs/css.mjs'),
      import('shiki/langs/diff.mjs'),
      import('shiki/langs/html.mjs'),
      import('shiki/langs/javascript.mjs'),
      import('shiki/langs/json.mjs'),
      import('shiki/langs/jsonc.mjs'),
      import('shiki/langs/markdown.mjs'),
      import('shiki/langs/nix.mjs'),
      import('shiki/langs/rust.mjs'),
      import('shiki/langs/sql.mjs'),
      import('shiki/langs/toml.mjs'),
      import('shiki/langs/tsx.mjs'),
      import('shiki/langs/typescript.mjs'),
      import('shiki/langs/yaml.mjs'),
    ],
    engine: createJavaScriptRegexEngine({ forgiving: true }),
  });
  return highlighter;
};

const PRE_CLASS =
  'overflow-x-auto rounded-md p-4 mb-6 border border-gray-700 dark:border-gray-600';

export async function highlight(code: string, language = ''): Promise<string> {
  const shiki = await getHighlighter();
  const known =
    shiki.getLoadedLanguages().includes(language) || language === 'text';
  return shiki.codeToHtml(code, {
    lang: known ? language : 'text',
    theme: 'night-owl',
    transformers: [
      {
        pre(node) {
          this.addClassToHast(node, PRE_CLASS);
        },
      },
    ],
  });
}
