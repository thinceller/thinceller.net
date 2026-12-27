import { env, waitUntil } from 'cloudflare:workers';

// Part of the storage key. Stored images outlive deploys, so increase it whenever the
// image looks different: the layout, the fonts, the avatar, or the site name.
const DESIGN_VERSION = 1;

async function storageKey(title: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(title),
  );
  return `og/v${DESIGN_VERSION}/${Buffer.from(digest).toString('hex')}.png`;
}

/**
 * The post's social image, drawn once per title and then read from R2. The route
 * cache is separate in each region and emptied by every deploy, and drawing takes
 * about 0.3 seconds of CPU time.
 */
export async function getPostImage(
  title: string,
  origin: string,
): Promise<ArrayBuffer | ReadableStream> {
  const key = await storageKey(title);
  // Skipped in development, so that design changes show up immediately.
  const stored = import.meta.env.DEV
    ? null
    : await env.MEDIA.get(key).catch((error: unknown) => {
        console.error('[og-image] Failed to read from R2:', error);
        return null;
      });
  if (stored) return stored.body;

  const { renderPostImage } = await import('./og-image');
  const { image, complete } = await renderPostImage(title, origin);
  if (complete && !import.meta.env.DEV) {
    waitUntil(
      env.MEDIA.put(key, image, {
        httpMetadata: { contentType: 'image/png' },
      }).catch((error: unknown) => {
        console.error('[og-image] Failed to write to R2:', error);
      }),
    );
  }
  return image;
}
