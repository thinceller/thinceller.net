import { expect, test as setup } from '@playwright/test';
import { CONTENT, DRAFT, POST, TAG } from './fixtures';

setup('テスト用の記事を用意する', async ({ request, baseURL }) => {
  const headers = { origin: baseURL ?? '', 'X-EmDash-Request': '1' };
  const api = async (method: 'GET' | 'POST', path: string, data?: object) => {
    const response = await request.fetch(`/_emdash/api/${path}`, {
      method,
      headers,
      data,
    });
    expect(response.ok(), `${method} ${path}: ${response.status()}`).toBe(true);
    return (await response.json()).data;
  };

  await request.get('/_emdash/api/setup/dev-bypass?content=0');

  // The local database outlives a test run, so existing fixtures are reused.
  const { terms } = await api('GET', 'taxonomies/tag/terms');
  if (!terms.some((term: { slug: string }) => term.slug === TAG.slug)) {
    await api('POST', 'taxonomies/tag/terms', TAG);
  }

  const { items } = await api('GET', 'content/posts?limit=100');
  type Item = { id: string; slug: string; status: string };
  const find = (slug: string): Item | undefined =>
    items.find((item: Item) => item.slug === slug);

  let post = find(POST.slug);
  if (!post) {
    const { item } = await api('POST', 'content/posts', {
      slug: POST.slug,
      data: {
        title: POST.title,
        excerpt: POST.excerpt,
        content: CONTENT,
        modified_at: POST.modifiedAt,
      },
      taxonomies: { tag: [TAG.slug] },
      publishedAt: POST.publishedAt,
    });
    post = item as Item;
  }
  if (post.status !== 'published') {
    await api('POST', `content/posts/${post.id}/publish`, {
      publishedAt: POST.publishedAt,
    });
  }
  if (!find(DRAFT.slug)) {
    await api('POST', 'content/posts', {
      slug: DRAFT.slug,
      data: { title: DRAFT.title, content: CONTENT },
    });
  }
});
