import { Feed } from 'feed';
import { BLOG_AUTHOR, BLOG_NAME, BLOG_URL } from './constants';
import type { Post } from './posts';

export function createFeed(posts: Post[]): Feed {
  const author = { name: BLOG_AUTHOR, link: BLOG_URL };
  const updated = posts[0]?.modifiedTime ?? posts[0]?.publishedTime;

  const feed = new Feed({
    title: BLOG_NAME,
    description: `${BLOG_AUTHOR}の技術ブログ`,
    id: BLOG_URL,
    link: BLOG_URL,
    language: 'ja',
    image: `${BLOG_URL}/favicon.ico`,
    favicon: `${BLOG_URL}/favicon.ico`,
    copyright: `© ${new Date().getFullYear()} ${BLOG_AUTHOR}`,
    updated: updated ? new Date(updated) : new Date(),
    generator: 'Feed for Node.js',
    feedLinks: {
      rss2: `${BLOG_URL}/blog/rss.xml`,
      atom: `${BLOG_URL}/blog/atom.xml`,
    },
    author,
  });

  for (const post of posts) {
    const url = `${BLOG_URL}/blog/${encodeURIComponent(post.slug)}`;
    const published = new Date(post.publishedTime);
    feed.addItem({
      title: post.title,
      id: url,
      link: url,
      description: post.description,
      content: post.description ? `<p>${post.description}</p>` : undefined,
      date: post.modifiedTime ? new Date(post.modifiedTime) : published,
      published,
      author: [author],
    });
  }

  return feed;
}

export const feedResponse = (body: string, type: 'rss' | 'atom'): Response =>
  new Response(body, {
    headers: {
      'Content-Type': `application/${type}+xml; charset=utf-8`,
      'Cache-Control': 'public, max-age=3600',
    },
  });
