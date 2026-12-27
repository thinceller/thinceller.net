import type { APIRoute } from 'astro';
import { decodeSlug, getEmDashEntry } from 'emdash';
import { renderPostImage } from '../../../lib/og-image';

const THIRTY_DAYS = 60 * 60 * 24 * 30;

export const GET: APIRoute = async ({ params, cache, url }) => {
  const slug = decodeSlug(params.slug);
  if (!slug) return new Response(null, { status: 404 });

  const { entry, error, cacheHint } = await getEmDashEntry('posts', slug);
  if (error) throw error;
  cache?.set(cacheHint);
  if (!entry) return new Response(null, { status: 404 });

  const { response, complete } = await renderPostImage(
    entry.data.title,
    url.origin,
  );
  // Drawing is slow and the image depends only on the title. An incomplete image
  // keeps the route's shorter lifetime, so that it is drawn again.
  if (complete) cache?.set({ maxAge: THIRTY_DAYS });
  return response;
};
