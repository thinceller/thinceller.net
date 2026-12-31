import type { ContentEntry, InferCollectionData } from 'emdash';
import { getEmDashCollection, getSeoMeta } from 'emdash';
import { BLOG_NAME, BLOG_URL } from './constants';

export type PostEntry = ContentEntry<InferCollectionData<'posts'>>;

export type Post = {
  slug: string;
  title: string;
  description: string;
  publishedTime: string;
  modifiedTime?: string;
  tags: string[];
};

export function toPost(entry: PostEntry): Post {
  const { data } = entry;
  return {
    slug: entry.id,
    title: data.title,
    description: data.excerpt ?? '',
    // Drafts have no publish date yet but are rendered in previews.
    publishedTime: (data.publishedAt ?? data.createdAt).toISOString(),
    modifiedTime: data.modified_at ?? undefined,
    tags: (data.terms?.tag ?? []).map((term) => term.label),
  };
}

export const postPath = (slug: string) => `/blog/${encodeURIComponent(slug)}`;

export function getPostSeo(entry: PostEntry) {
  const path = postPath(entry.id);
  return getSeoMeta(entry, {
    siteTitle: BLOG_NAME,
    siteUrl: BLOG_URL,
    path,
    defaultOgImage: `${BLOG_URL}${path}/opengraph-image`,
  });
}

type Options = { limit?: number; tagSlugs?: string[] };

/**
 * Published posts, newest first. Throws when the query fails, so that an empty
 * page is never stored in the route cache.
 */
export async function getPosts({ limit, tagSlugs }: Options = {}) {
  const { entries, error, cacheHint } = await getEmDashCollection('posts', {
    orderBy: { published_at: 'desc' },
    limit,
    where: tagSlugs ? { tag: tagSlugs } : undefined,
  });
  if (error) throw error;
  return { posts: entries.map(toPost), cacheHint };
}
