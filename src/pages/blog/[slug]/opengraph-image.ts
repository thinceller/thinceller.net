import type { APIRoute } from 'astro';
import { decodeSlug, getEmDashEntry } from 'emdash';
import { getPostImage } from '../../../lib/og-image-cache';

export const GET: APIRoute = async ({ params, cache, url }) => {
  const slug = decodeSlug(params.slug);
  if (!slug) return new Response(null, { status: 404 });

  const { entry, error, cacheHint } = await getEmDashEntry('posts', slug);
  if (error) throw error;
  cache?.set(cacheHint);
  if (!entry) return new Response(null, { status: 404 });

  return new Response(await getPostImage(entry.data.title, url.origin), {
    headers: {
      'Content-Type': 'image/png',
      // Titles can change, so browsers must check for a new image.
      'Cache-Control': 'public, max-age=0, must-revalidate',
    },
  });
};
