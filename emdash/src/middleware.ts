import { defineMiddleware } from 'astro:middleware';

export const onRequest = defineMiddleware(async (context, next) => {
  const response = await next();
  // The temporary subdomain duplicates thinceller.net, so keep it out of search results.
  if (context.url.hostname === 'new.thinceller.net') {
    response.headers.set('X-Robots-Tag', 'noindex');
  }
  return response;
});
