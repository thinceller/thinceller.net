import type { APIRoute } from 'astro';
import { BLOG_URL } from '../../lib/constants';
import { getPosts } from '../../lib/posts';
import { sitemapResponse } from '../../lib/sitemap';

export const GET: APIRoute = async () => {
  const { posts } = await getPosts();
  return sitemapResponse(
    posts.map((post) => ({
      url: `${BLOG_URL}/blog/${encodeURIComponent(post.slug)}`,
      lastModified: post.modifiedTime ?? post.publishedTime,
      changeFrequency: 'daily',
      priority: 0.8,
    })),
  );
};
