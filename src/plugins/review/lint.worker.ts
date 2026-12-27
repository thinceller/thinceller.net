import {
  TextlintKernel,
  type TextlintKernelPlugin,
  type TextlintKernelRule,
  type TextlintMessage,
} from '@textlint/kernel';
import aiWriting from '@textlint-ja/textlint-rule-preset-ai-writing';
import dictionaryUrl from 'kuromojin/dict/kuromojin.dict?url';
import jaSpacing from 'textlint-rule-preset-ja-spacing';
import jaTechnicalWriting from 'textlint-rule-preset-ja-technical-writing';
import spellcheckTechWord from 'textlint-rule-spellcheck-tech-word';
import config from '../../../.textlintrc.json';
import { type Block, toBlockRange, toTextlintAst } from './portable-text';

export interface Finding {
  message: string;
  blockKey: string;
  /** Offsets in the block's text. */
  start: number;
  end: number;
}

export interface LintRequest {
  id: number;
  blocks: Block[];
}

export type LintResponse = { id: number } & (
  | { findings: Finding[] }
  | { error: string }
);

type Options = Record<string, unknown> | boolean;

Object.assign(globalThis, {
  kuromojin: { dicPath: dictionaryUrl },
  // textlint-rule-prh asks for the working directory to resolve rule files, which are not used here.
  process: { env: {}, cwd: () => '/' },
});

const RULES: Record<string, TextlintKernelRule['rule']> = {
  'spellcheck-tech-word': spellcheckTechWord,
};
const PRESETS: Record<string, RulePreset> = {
  'preset-ja-technical-writing': jaTechnicalWriting,
  'preset-ja-spacing': jaSpacing,
  '@textlint-ja/preset-ai-writing': unwrapDefault(aiWriting),
};

const rules = Object.entries(config.rules as Record<string, Options>).flatMap(
  ([name, options]) => loadRules(name, options),
);

function loadRules(name: string, options: Options): TextlintKernelRule[] {
  if (options === false) return [];
  if (RULES[name]) return [{ ruleId: name, rule: RULES[name], options }];
  const preset = PRESETS[name];
  if (!preset) {
    throw new Error(`${name} is in .textlintrc.json but not in lint.worker.ts`);
  }
  const overrides = options === true ? {} : options;
  return Object.entries(preset.rules).flatMap(([id, rule]) => {
    const ruleOptions = (overrides[id] ??
      preset.rulesConfig[id] ??
      true) as Options;
    if (ruleOptions === false) return [];
    return [{ ruleId: `${name}/${id}`, rule, options: ruleOptions }];
  });
}

/** An ES module compiled to CommonJS arrives with its exports under `default`. */
function unwrapDefault(preset: RulePreset | { default: RulePreset }) {
  return 'default' in preset ? preset.default : preset;
}

async function lint(blocks: Block[]): Promise<Finding[]> {
  const { text, sources, ast } = toTextlintAst(blocks);
  const plugin: TextlintKernelPlugin['plugin'] = {
    Processor: class {
      availableExtensions() {
        return ['.pt'];
      }
      processor() {
        return {
          preProcess: () => ast,
          postProcess: (messages: TextlintMessage[]) => ({
            messages,
            filePath: 'post.pt',
          }),
        };
      }
    },
  };
  const { messages } = await new TextlintKernel().lintText(text, {
    ext: '.pt',
    filePath: 'post.pt',
    plugins: [{ pluginId: 'portable-text', plugin }],
    rules,
  });
  return messages.flatMap((message) => {
    // Many rules report only the first character, and their fix covers the whole word.
    const { range } =
      message.fix && message.fix.range[0] < message.fix.range[1]
        ? message.fix
        : message;
    const position = toBlockRange(sources, range);
    return position ? [{ message: message.message, ...position }] : [];
  });
}

self.onmessage = async ({ data }: MessageEvent<LintRequest>) => {
  const { id, blocks } = data;
  let response: LintResponse;
  try {
    response = { id, findings: await lint(blocks) };
  } catch (error) {
    response = { id, error: String(error) };
  }
  self.postMessage(response);
};
