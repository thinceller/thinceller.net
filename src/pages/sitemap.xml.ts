import type { APIRoute } from 'astro';
import { BLOG_URL } from '../lib/constants';
import { sitemapResponse } from '../lib/sitemap';

export const prerender = true;

export const GET: APIRoute = () =>
  sitemapResponse([
    { url: BLOG_URL, changeFrequency: 'daily', priority: 1 },
    { url: `${BLOG_URL}/about`, changeFrequency: 'daily', priority: 0.5 },
    { url: `${BLOG_URL}/blog`, changeFrequency: 'daily', priority: 0.9 },
  ]);
