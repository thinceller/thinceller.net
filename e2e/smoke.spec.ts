import { expect, type Page, test } from '@playwright/test';
import {
  DECK_URL,
  DRAFT,
  POST,
  POST_DATE,
  POST_PATH,
  POST_URL,
  TAG,
  TAG_PATH,
} from './fixtures';

test.describe('ページ表示確認', () => {
  test('トップページ（/）が正常に表示される', async ({ page }) => {
    const response = await page.goto('/');
    expect(response?.status()).toBe(200);
    await expect(page.getByRole('main')).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    const avatar = page.getByRole('img', { name: "thinceller's avatar" });
    await expect(avatar).toHaveJSProperty('complete', true);
    expect(
      await avatar.evaluate((image: HTMLImageElement) => image.naturalWidth),
    ).toBeGreaterThan(0);
  });

  test('Aboutページ（/about）が正常に表示される', async ({ page }) => {
    const response = await page.goto('/about');
    expect(response?.status()).toBe(200);
    await expect(page.getByRole('main')).toBeVisible();
  });

  test('ブログ一覧ページ（/blog）が公開済みの記事だけを表示する', async ({
    page,
  }) => {
    const response = await page.goto('/blog');
    expect(response?.status()).toBe(200);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByRole('link', { name: POST.title })).toBeVisible();
    await expect(page.getByText(DRAFT.title)).toHaveCount(0);
  });

  test('記事詳細ページが本文を表示する', async ({ page }) => {
    const response = await page.goto(POST_PATH);
    expect(response?.status()).toBe(200);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      POST.title,
    );
    await expect(page.getByText(`${POST_DATE} 公開`)).toBeVisible();

    const article = page.getByRole('article').first();
    await expect(article).toContainText('本文の段落です');
    await expect(article.locator('.code-title')).toHaveText('src/index.ts');
    await expect(article.locator('pre.shiki')).toHaveText(
      'const answer: number = 42;',
    );
    // A deck that cannot be fetched falls back to a link.
    await expect(article.getByRole('link', { name: DECK_URL })).toBeVisible();

    const card = article.locator(`a[href="${POST_URL}"]`);
    await expect(card).toContainText(POST.title);
    await expect(card).toContainText(POST.excerpt);
    await expect(
      card.locator(`img[src="${POST_URL}/opengraph-image"]`),
    ).toHaveCount(1);
  });

  test('Xのシェアボタンが記事のタイトルだけを投稿文にする', async ({
    request,
  }) => {
    // X's script replaces the link in a browser, so the HTML is checked instead.
    const html = await (await request.get(POST_PATH)).text();
    const button = html.match(/<a[^>]*twitter-share-button[^>]*>/)?.[0];
    expect(button).toContain(`data-text="${POST.title}"`);
  });

  test('タグ一覧とタグページが記事を表示する', async ({ page }) => {
    await page.goto('/blog/tags');
    await page.getByRole('link', { name: TAG.label }).click();
    await expect(page).toHaveURL(TAG_PATH);
    await expect(page.getByRole('heading', { level: 1 })).toContainText(
      TAG.label,
    );
    await expect(page.getByRole('link', { name: POST.title })).toBeVisible();
  });

  test('存在しない記事・下書き・タグ・OG画像は404を返す', async ({
    request,
  }) => {
    for (const path of [
      '/does-not-exist',
      '/blog/does-not-exist',
      '/blog/does-not-exist/opengraph-image',
      `/blog/${DRAFT.slug}`,
      `/blog/${DRAFT.slug}/opengraph-image`,
      '/blog/tags/does-not-exist',
    ]) {
      const response = await request.get(path);
      expect(response.status(), path).toBe(404);
    }
  });

  test('HSTSを返し、旧OG画像のURLを転送する', async ({ request }) => {
    const home = await request.get('/');
    expect(home.headers()['strict-transport-security']).toContain('max-age=');

    const image = await request.get('/opengraph-image', { maxRedirects: 0 });
    expect(image.status()).toBe(301);
    expect(image.headers().location).toBe('/images/opengraph-image.png');
  });

  test('記事のOG画像がPNGを返す', async ({ request }) => {
    const response = await request.get(`${POST_PATH}/opengraph-image`);
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toBe('image/png');
  });
});

test.describe('Markdown応答', () => {
  const markdown = { Accept: 'text/markdown' };

  test('全ページがAcceptに応じてMarkdownとHTMLを返し分ける', async ({
    request,
  }) => {
    for (const path of [
      '/',
      '/about',
      '/blog',
      POST_PATH,
      '/blog/tags',
      TAG_PATH,
    ]) {
      for (const [accept, type] of [
        ['text/markdown', 'text/markdown; charset=utf-8'],
        ['text/markdown, text/html, */*', 'text/markdown; charset=utf-8'],
        ['text/html, text/markdown;q=0.5', 'text/html'],
        ['text/markdown;q=0, */*', 'text/html'],
        ['text/html,application/xhtml+xml,*/*;q=0.8', 'text/html'],
        ['*/*', 'text/html'],
      ]) {
        const response = await request.get(path, {
          headers: { Accept: accept },
        });
        const label = `${path} (${accept})`;
        expect(response.status(), label).toBe(200);
        expect(response.headers()['content-type'], label).toContain(type);
        expect(response.headers().vary, label).toContain('Accept');
      }
    }
  });

  test('記事のMarkdownがメタデータと本文を含む', async ({ request }) => {
    const response = await request.get(POST_PATH, { headers: markdown });
    expect(await response.text()).toBe(`---
title: "${POST.title}"
description: "${POST.excerpt}"
url: "https://thinceller.net${POST_PATH}"
published: "${POST.publishedAt}"
updated: "${POST.modifiedAt}"
tags: ["${TAG.label}"]
---

# ${POST.title}

本文の段落です

## 最初の見出し

\`src/index.ts\`

\`\`\`typescript
const answer: number = 42;
\`\`\`

### 小見出し

[${DECK_URL}](<${DECK_URL}>)

[${POST.title}](<${POST_URL}>)

最後の段落です
`);
  });

  test('一覧のMarkdownは公開済みの記事だけを載せ、下書きは404を返す', async ({
    request,
  }) => {
    const list = await request.get('/blog', { headers: markdown });
    const body = await list.text();
    expect(body).toContain(`(<https://thinceller.net${POST_PATH}>)`);
    expect(body).not.toContain(DRAFT.title);

    const draft = await request.get(`/blog/${DRAFT.slug}`, {
      headers: markdown,
    });
    expect(draft.status()).toBe(404);
  });
});

test.describe('フィードとサイトマップ', () => {
  test('/blog/rss.xml が有効なXMLを返す', async ({ request }) => {
    const response = await request.get('/blog/rss.xml');
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toMatch(/xml/);
    const body = await response.text();
    expect(body).toContain('<?xml');
    expect(body).toContain('<rss');
    expect(body).toContain(POST.title);
    expect(body).not.toContain(DRAFT.title);
  });

  test('/blog/atom.xml が有効なXMLを返す', async ({ request }) => {
    const response = await request.get('/blog/atom.xml');
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toMatch(/xml/);
    const body = await response.text();
    expect(body).toContain('<?xml');
    expect(body).toContain('<feed');
  });

  test('サイトマップが本番のURLを返す', async ({ request }) => {
    for (const [path, url] of [
      ['/sitemap.xml', '/about'],
      ['/blog/sitemap.xml', POST_PATH],
      ['/blog/tags/sitemap.xml', TAG_PATH],
    ]) {
      const response = await request.get(path);
      expect(response.status(), path).toBe(200);
      expect(await response.text()).toContain(
        `<loc>https://thinceller.net${url}</loc>`,
      );
    }
  });
});

type Entity = { '@type': string; '@id': string; [key: string]: unknown };

async function getGraph(page: Page, path: string): Promise<Entity[]> {
  await page.goto(path);
  const text = await page
    .locator('script[type="application/ld+json"]')
    .textContent();
  const data = JSON.parse(text ?? '');
  expect(data['@context']).toBe('https://schema.org');
  return data['@graph'];
}

const typesOf = (graph: Entity[]) => graph.map((entity) => entity['@type']);
const find = (graph: Entity[], type: string) => {
  const entity = graph.find((candidate) => candidate['@type'] === type);
  if (!entity) throw new Error(`${type} not found`);
  return entity;
};

test.describe('構造化データ（JSON-LD）', () => {
  test('トップページに WebSite, Person, WebPage が含まれる', async ({
    page,
  }) => {
    const graph = await getGraph(page, '/');
    expect(typesOf(graph)).toEqual(['WebSite', 'Person', 'WebPage']);
    expect(find(graph, 'WebSite')['@id']).toContain('#website');
    expect(find(graph, 'Person')['@id']).toContain('#person');
  });

  test('記事ページの BlogPosting が日時と著者を持つ', async ({ page }) => {
    const graph = await getGraph(page, POST_PATH);
    expect(typesOf(graph)).toEqual([
      'WebSite',
      'Person',
      'WebPage',
      'BlogPosting',
      'BreadcrumbList',
    ]);

    const posting = find(graph, 'BlogPosting');
    expect(posting.datePublished).toBe(POST.publishedAt);
    expect(posting.dateModified).toBe(POST.modifiedAt);
    expect(posting.author).toEqual({ '@id': find(graph, 'Person')['@id'] });
    expect(posting.mainEntityOfPage).toEqual({
      '@id': find(graph, 'WebPage')['@id'],
    });
    expect(find(graph, 'BreadcrumbList').itemListElement).toHaveLength(3);
  });

  test('Aboutページに ProfilePage と BreadcrumbList が含まれる', async ({
    page,
  }) => {
    const graph = await getGraph(page, '/about');
    expect(typesOf(graph)).toContain('BreadcrumbList');
    expect(find(graph, 'ProfilePage').mainEntity).toEqual({
      '@id': find(graph, 'Person')['@id'],
    });
  });

  test('ブログ一覧ページに CollectionPage と BreadcrumbList が含まれる', async ({
    page,
  }) => {
    const graph = await getGraph(page, '/blog');
    expect(typesOf(graph)).toContain('CollectionPage');
    expect(find(graph, 'BreadcrumbList').itemListElement).toHaveLength(2);
  });
});

test.describe('操作', () => {
  test('トップ → ブログ一覧 → 記事詳細 の遷移が正常に動作する', async ({
    page,
  }) => {
    await page.goto('/');
    await page
      .getByRole('navigation')
      .getByRole('link', { name: 'Blog' })
      .click();
    await expect(page).toHaveURL('/blog');
    await page.getByRole('link', { name: POST.title }).click();
    await expect(page).toHaveURL(POST_PATH);
    await expect(page.getByRole('article').first()).toBeVisible();
  });

  test('目次から見出しへ移動できる', async ({ page }) => {
    await page.goto(POST_PATH);
    const toc = page.getByRole('navigation', { name: '目次' });
    await expect(toc.getByRole('link')).toHaveText([
      '最初の見出し',
      '小見出し',
    ]);
    await toc.getByRole('link', { name: '小見出し' }).click();
    await expect(page.locator(':target')).toHaveText('小見出し');
  });

  test('テーマの切り替えが再読み込み後も保たれる', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto('/about');
    const html = page.locator('html');
    await expect(html).toHaveAttribute('data-theme', 'light');
    await page.getByRole('button', { name: 'ダークモードに切り替え' }).click();
    await expect(html).toHaveAttribute('data-theme', 'dark');
    await page.reload();
    await expect(html).toHaveAttribute('data-theme', 'dark');
  });

  test('スマートフォンのメニューから移動できる', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto('/');
    await page.getByRole('button', { name: 'Toggle navigation menu' }).click();
    await page.getByRole('link', { name: 'About' }).click();
    await expect(page).toHaveURL('/about');
  });
});
