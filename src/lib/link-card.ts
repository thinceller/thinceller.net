import { decodeSlug, getEmDashEntry } from 'emdash';
import { BLOG_URL } from './constants';
import { fetchOgp, type OgpData } from './ogp';
import { getPostSeo } from './posts';

/** Returns null when the lookup failed and is worth retrying. */
export async function getLinkCard(url: string): Promise<OgpData | null> {
  if (!URL.canParse(url)) return { title: url };
  const { hostname, pathname } = new URL(url);
  if (hostname !== new URL(BLOG_URL).hostname) return fetchOgp(url);

  // A Worker cannot fetch its own custom domain (522), so posts are read from
  // the database and other pages of this site have no data.
  const slug = decodeSlug(pathname.match(/^\/blog\/([^/]+)\/?$/)?.[1]);
  if (!slug) return { title: url };
  const { entry, error } = await getEmDashEntry('posts', slug);
  if (error) return null;
  if (!entry) return { title: url };

  const { ogTitle, description, ogImage } = getPostSeo(entry);
  return {
    title: ogTitle,
    description: description ?? undefined,
    image: ogImage ?? undefined,
  };
}
