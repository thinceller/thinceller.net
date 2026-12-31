import { defineMiddleware } from 'astro:middleware';

export const onRequest = defineMiddleware(async (_context, next) => {
  const original = await next();
  // Responses passed through from a fetch, such as images, have immutable headers.
  const response = new Response(original.body, original);
  // Same policy the site had on Vercel; browsers already remember it. Static files
  // skip the Worker and get theirs from public/_headers.
  response.headers.set('Strict-Transport-Security', 'max-age=63072000');
  // The Workers Cache would otherwise serve one format to clients that want the other.
  if (
    /^text\/(html|markdown)/.test(response.headers.get('Content-Type') ?? '')
  ) {
    response.headers.append('Vary', 'Accept');
  }
  return response;
});
