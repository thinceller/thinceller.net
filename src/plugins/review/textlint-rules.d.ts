type Rule = import('@textlint/kernel').TextlintKernelRule['rule'];

interface RulePreset {
  rules: Record<string, Rule>;
  rulesConfig: Record<string, Record<string, unknown> | boolean>;
}

declare module '@textlint-ja/textlint-rule-preset-ai-writing' {
  const preset: RulePreset | { default: RulePreset };
  export default preset;
}

declare module 'textlint-rule-preset-ja-spacing' {
  const preset: RulePreset;
  export default preset;
}

declare module 'textlint-rule-preset-ja-technical-writing' {
  const preset: RulePreset;
  export default preset;
}

declare module 'textlint-rule-spellcheck-tech-word' {
  const rule: Rule;
  export default rule;
}
