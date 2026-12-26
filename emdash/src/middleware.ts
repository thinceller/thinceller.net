import { defineMiddleware } from 'astro:middleware';

export const onRequest = defineMiddleware(async (context, next) => {
  const original = await next();
  // Responses passed through from a fetch, such as images, have immutable headers.
  const response = new Response(original.body, original);
  // Same policy the site had on Vercel; browsers already remember it. Static files
  // skip the Worker and get theirs from public/_headers.
  response.headers.set('Strict-Transport-Security', 'max-age=63072000');
  // The temporary subdomain duplicates thinceller.net, so keep it out of search results.
  if (context.url.hostname === 'new.thinceller.net') {
    response.headers.set('X-Robots-Tag', 'noindex');
  }
  return response;
});
