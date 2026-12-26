import type { APIRoute } from 'astro';
import { decodeSlug, getEmDashEntry } from 'emdash';
import { renderPostImage } from '../../../lib/og-image';

export const GET: APIRoute = async ({ params, cache, url }) => {
  const slug = decodeSlug(params.slug);
  if (!slug) return new Response(null, { status: 404 });

  const { entry, error, cacheHint } = await getEmDashEntry('posts', slug);
  if (error) throw error;
  cache?.set(cacheHint);
  if (!entry) return new Response(null, { status: 404 });

  return renderPostImage(entry.data.title, url.origin);
};
