type SitemapEntry = {
  url: string;
  lastModified?: string;
  changeFrequency: 'daily' | 'weekly';
  priority: number;
};

const escapeXml = (text: string): string =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function sitemapResponse(entries: SitemapEntry[]): Response {
  const urls = entries.map(
    ({ url, lastModified, changeFrequency, priority }) => `<url>
<loc>${escapeXml(url)}</loc>
${lastModified ? `<lastmod>${lastModified}</lastmod>\n` : ''}<changefreq>${changeFrequency}</changefreq>
<priority>${priority}</priority>
</url>`,
  );
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join('\n')}
</urlset>
`,
    { headers: { 'Content-Type': 'application/xml; charset=utf-8' } },
  );
}
