import type { APIRoute } from 'astro';
import { createFeed, feedResponse } from '../../lib/feed';
import { getPosts } from '../../lib/posts';

export const GET: APIRoute = async () => {
  const { posts } = await getPosts();
  return feedResponse(createFeed(posts).atom1(), 'atom');
};
