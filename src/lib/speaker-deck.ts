export type SpeakerDeckData = {
  playerUrl: string;
  title: string;
  ratio: number;
};

type OEmbed = { title?: string; html?: string; ratio?: number };

/**
 * The player's URL has an ID that is not in the deck's URL, so it has to be
 * looked up. Returns null when the deck cannot be fetched.
 */
export async function fetchSpeakerDeck(
  url: string,
): Promise<SpeakerDeckData | null> {
  try {
    const response = await fetch(
      `https://speakerdeck.com/oembed.json?url=${encodeURIComponent(url)}`,
      {
        signal: AbortSignal.timeout(5000),
        cf: { cacheEverything: true, cacheTtlByStatus: { '200-299': 86400 } },
      } as RequestInit,
    );
    if (!response.ok) return null;

    const { title, html, ratio } = (await response.json()) as OEmbed;
    const id = html?.match(/\/\/speakerdeck\.com\/player\/(\w+)/)?.[1];
    if (!id) return null;

    return {
      playerUrl: `https://speakerdeck.com/player/${id}`,
      title: title ?? 'Speaker Deck',
      ratio: Number(ratio) || 16 / 9,
    };
  } catch {
    return null;
  }
}
