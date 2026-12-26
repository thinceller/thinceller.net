import { ZENN_USERNAME } from './constants';

export type ZennArticle = {
  id: number;
  title: string;
  published_at: string;
  path: string;
  emoji: string;
  liked_count: number;
};

/** Returns null when Zenn cannot be reached. */
export async function getLatestZennArticles(
  limit: number,
): Promise<ZennArticle[] | null> {
  try {
    const res = await fetch(
      `https://zenn.dev/api/articles?username=${ZENN_USERNAME}&order=latest`,
      { signal: AbortSignal.timeout(5000) },
    );
    if (!res.ok) return null;
    const data = (await res.json()) as { articles?: ZennArticle[] };
    return data.articles?.slice(0, limit) ?? [];
  } catch {
    return null;
  }
}
