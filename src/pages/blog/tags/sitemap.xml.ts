import type { APIRoute } from 'astro';
import { BLOG_URL } from '../../../lib/constants';
import { sitemapResponse } from '../../../lib/sitemap';
import { getTagCounts, tagPath } from '../../../lib/tags';

export const GET: APIRoute = async () => {
  const { tags } = await getTagCounts();
  return sitemapResponse([
    {
      url: `${BLOG_URL}/blog/tags`,
      changeFrequency: 'weekly',
      priority: 0.6,
    },
    ...tags.map(([tag]) => ({
      url: `${BLOG_URL}${tagPath(tag)}`,
      changeFrequency: 'weekly' as const,
      priority: 0.7,
    })),
  ]);
};
