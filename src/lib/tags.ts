import { getPosts } from './posts';

export const tagPath = (tag: string): string =>
  `/blog/tags/${encodeURIComponent(tag)}`;

/** Tags used by published posts with their post counts, most used first. */
export async function getTagCounts() {
  const { posts, cacheHint } = await getPosts();
  const counts = new Map<string, number>();
  for (const tag of posts.flatMap((post) => post.tags)) {
    counts.set(tag, (counts.get(tag) ?? 0) + 1);
  }
  return {
    tags: [...counts].sort((a, b) => b[1] - a[1]),
    cacheHint,
  };
}
