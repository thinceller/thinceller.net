import type { APIRoute } from 'astro';
import { BLOG_URL } from '../lib/constants';

export const prerender = true;

export const GET: APIRoute = () =>
  new Response(`User-Agent: *
Content-Signal: search=yes, ai-input=yes, ai-train=no
Allow: /
Allow: /_emdash/api/media/file/
Disallow: /_emdash/

Host: ${BLOG_URL}
Sitemap: ${BLOG_URL}/sitemap.xml
Sitemap: ${BLOG_URL}/blog/sitemap.xml
Sitemap: ${BLOG_URL}/blog/tags/sitemap.xml
`);
