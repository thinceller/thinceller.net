export type OgpData = {
  title: string;
  description?: string;
  image?: string;
};

const ENTITIES: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&#x27;': "'",
  '&apos;': "'",
};

const decodeEntities = (text: string): string =>
  text.replace(/&(?:amp|lt|gt|quot|#39|#x27|apos);/g, (m) => ENTITIES[m] ?? m);

function parseMeta(html: string): Map<string, string> {
  const meta = new Map<string, string>();
  for (const [tag] of html.matchAll(/<meta\s[^>]*>/gi)) {
    const key = tag.match(/\b(?:property|name)=["']([^"']+)["']/i)?.[1];
    const content = tag.match(/\bcontent=(?:"([^"]*)"|'([^']*)')/i);
    const value = content?.[1] ?? content?.[2];
    if (key && value && !meta.has(key.toLowerCase())) {
      meta.set(key.toLowerCase(), decodeEntities(value));
    }
  }
  return meta;
}

/** Returns null when the page cannot be fetched. */
export async function fetchOgp(url: string): Promise<OgpData | null> {
  try {
    const response = await fetch(url, {
      headers: {
        // Some sites answer with Markdown unless HTML is requested.
        Accept: 'text/html',
        'User-Agent':
          'Mozilla/5.0 (compatible; OGPBot/1.0; +https://thinceller.net)',
      },
      signal: AbortSignal.timeout(5000),
      cf: { cacheEverything: true, cacheTtlByStatus: { '200-299': 86400 } },
    } as RequestInit);
    if (!response.ok) return null;

    const html = await response.text();
    const meta = parseMeta(html);
    const titleTag = html.match(/<title[^>]*>([^<]+)<\/title>/i)?.[1];
    const image = meta.get('og:image') ?? meta.get('twitter:image');

    return {
      title:
        meta.get('og:title') ??
        meta.get('twitter:title') ??
        (titleTag ? decodeEntities(titleTag.trim()) : url),
      description:
        meta.get('og:description') ??
        meta.get('twitter:description') ??
        meta.get('description'),
      image:
        image && URL.canParse(image, url)
          ? new URL(image, url).href
          : undefined,
    };
  } catch {
    return null;
  }
}
