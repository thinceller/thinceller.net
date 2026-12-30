export const TAG = { slug: 'e2e-next-js', label: 'Next.js e2e' };

export const POST = {
  slug: 'e2e-記事',
  title: 'E2Eテスト用の記事',
  excerpt: 'E2Eテストで使う記事の概要です',
  publishedAt: '2025-01-02T16:00:00.000Z',
  modifiedAt: '2025-02-03T00:00:00.000Z',
};
/** 16:00 UTC is already the next day in Japan. */
export const POST_DATE = '2025-01-03';
export const POST_PATH = `/blog/${encodeURIComponent(POST.slug)}`;
export const POST_URL = `https://thinceller.net${POST_PATH}`;
export const TAG_PATH = `/blog/tags/${encodeURIComponent(TAG.label)}`;

/** Does not exist, so the result is the same with and without network access. */
export const DECK_URL = 'https://speakerdeck.com/thinceller/e2e-does-not-exist';

export const DRAFT = { slug: 'e2e-draft', title: 'E2Eテスト用の下書き' };

const text = (style: string, value: string) => ({
  _type: 'block',
  _key: crypto.randomUUID(),
  style,
  markDefs: [],
  children: [
    { _type: 'span', _key: crypto.randomUUID(), text: value, marks: [] },
  ],
});

export const CONTENT = [
  text('normal', '本文の段落です'),
  text('h2', '最初の見出し'),
  {
    _type: 'codeFile',
    _key: crypto.randomUUID(),
    filename: 'src/index.ts',
    language: 'typescript',
    code: 'const answer: number = 42;',
  },
  text('h3', '小見出し'),
  { _type: 'speakerDeck', _key: crypto.randomUUID(), id: DECK_URL },
  { _type: 'linkPreview', _key: crypto.randomUUID(), id: POST_URL },
  text('normal', '最後の段落です'),
];
