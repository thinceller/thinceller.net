import { env } from 'cloudflare:workers';
import { ImageResponse, type VNode } from '@cf-wasm/og/workerd';
import { BLOG_NAME } from './constants';

const asset = async (path: string, origin: string): Promise<ArrayBuffer> => {
  const url = new URL(path, origin);
  // The dev server serves public/ itself and leaves the ASSETS binding empty.
  const response = await (import.meta.env.DEV
    ? fetch(url)
    : env.ASSETS.fetch(url));
  if (!response.ok) throw new Error(`Missing asset ${path}`);
  return response.arrayBuffer();
};

const toDataUrl = (buffer: ArrayBuffer, type: string): string =>
  `data:${type};base64,${Buffer.from(buffer).toString('base64')}`;

const node = (
  type: string,
  style: Record<string, string | number>,
  props: Record<string, unknown>,
) => ({ type, props: { ...props, style } });

export async function renderPostImage(
  title: string,
  origin: string,
): Promise<{ response: Response; complete: boolean }> {
  const [bold, regular, avatar] = await Promise.all([
    asset('/fonts/NOTONOTO35HS-Bold.ttf', origin),
    asset('/fonts/NOTONOTO35HS-Regular.ttf', origin),
    asset('/images/avatar.jpg', origin),
  ]);

  const card = node(
    'div',
    {
      boxSizing: 'border-box',
      padding: 80,
      width: '100%',
      height: '100%',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'space-between',
      fontFamily: 'NOTONOTO',
      color: '#000',
      backgroundColor: '#fff',
      backgroundImage:
        'radial-gradient(circle at 25px 25px, lightgray 2%, transparent 0%), radial-gradient(circle at 75px 75px, lightgray 2%, transparent 0%)',
      backgroundSize: '100px 100px',
    },
    {
      children: [
        node(
          'div',
          { fontSize: 60, fontWeight: 700, lineHeight: 1.5 },
          { children: title },
        ),
        node(
          'div',
          {
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'space-between',
          },
          {
            children: [
              node(
                'img',
                { borderRadius: '50%' },
                {
                  src: toDataUrl(avatar, 'image/jpeg'),
                  width: 140,
                  height: 140,
                },
              ),
              node('div', { fontSize: 32 }, { children: BLOG_NAME }),
            ],
          },
        ),
      ],
    },
  );

  // False when a glyph or emoji could not be fetched and is missing from the image.
  let complete = true;
  const response = await ImageResponse.async(card as VNode, {
    width: 1200,
    height: 630,
    // The library's default is immutable for a year, but titles can change.
    headers: { 'Cache-Control': 'public, max-age=0, must-revalidate' },
    fonts: [
      { name: 'NOTONOTO', data: regular, weight: 400, style: 'normal' },
      { name: 'NOTONOTO', data: bold, weight: 700, style: 'normal' },
    ],
    loadAdditionalAsset: async (_language, _segment, next) => {
      const loaded = await next();
      if (loaded.length === 0) complete = false;
      return loaded;
    },
  });
  return { response, complete };
}
