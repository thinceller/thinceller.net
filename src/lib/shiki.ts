import { createHighlighterCore, type HighlighterCore } from 'shiki/core';
import { createJavaScriptRegexEngine } from 'shiki/engine/javascript';

// Preparing a grammar is most of a post page's CPU time in a new isolate, so each
// one is loaded only when a post uses it.
const LANGUAGES = {
  astro: () => import('shiki/langs/astro.mjs'),
  bash: () => import('shiki/langs/bash.mjs'),
  css: () => import('shiki/langs/css.mjs'),
  diff: () => import('shiki/langs/diff.mjs'),
  html: () => import('shiki/langs/html.mjs'),
  javascript: () => import('shiki/langs/javascript.mjs'),
  json: () => import('shiki/langs/json.mjs'),
  jsonc: () => import('shiki/langs/jsonc.mjs'),
  markdown: () => import('shiki/langs/markdown.mjs'),
  nix: () => import('shiki/langs/nix.mjs'),
  postcss: () => import('shiki/langs/postcss.mjs'),
  rust: () => import('shiki/langs/rust.mjs'),
  sql: () => import('shiki/langs/sql.mjs'),
  toml: () => import('shiki/langs/toml.mjs'),
  tsx: () => import('shiki/langs/tsx.mjs'),
  typescript: () => import('shiki/langs/typescript.mjs'),
  yaml: () => import('shiki/langs/yaml.mjs'),
};

type Language = keyof typeof LANGUAGES;

const ALIASES: Record<string, Language> = {
  cjs: 'javascript',
  js: 'javascript',
  mjs: 'javascript',
  cts: 'typescript',
  mts: 'typescript',
  ts: 'typescript',
  md: 'markdown',
  rs: 'rust',
  sh: 'bash',
  shell: 'bash',
  shellscript: 'bash',
  zsh: 'bash',
  yml: 'yaml',
};

const isLanguage = (name: string): name is Language =>
  Object.hasOwn(LANGUAGES, name);

let highlighter: Promise<HighlighterCore> | undefined;

// The JavaScript engine is used because Workers cannot compile the default
// engine's inlined WebAssembly at runtime.
const getHighlighter = (): Promise<HighlighterCore> => {
  highlighter ??= createHighlighterCore({
    themes: [import('shiki/themes/night-owl.mjs')],
    langs: [],
    engine: createJavaScriptRegexEngine({ forgiving: true }),
  });
  return highlighter;
};

const PRE_CLASS =
  'overflow-x-auto rounded-md p-4 mb-6 border border-gray-700 dark:border-gray-600';

export async function highlight(code: string, language = ''): Promise<string> {
  const shiki = await getHighlighter();
  const name = Object.hasOwn(ALIASES, language) ? ALIASES[language] : language;
  const known = isLanguage(name);
  if (name === 'markdown') {
    // Fenced code inside Markdown is highlighted only by grammars already loaded.
    await shiki.loadLanguage(...Object.values(LANGUAGES));
  } else if (known) {
    await shiki.loadLanguage(LANGUAGES[name]);
  }
  return shiki.codeToHtml(code, {
    lang: known ? name : 'text',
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
