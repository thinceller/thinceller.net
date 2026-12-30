/// <reference types="astro/client" />

declare namespace App {
  interface Locals {
    /** Anchor IDs by Portable Text block key, set by the post page. */
    headingIds?: Map<string, string>;
    /** Link card data by URL, prefetched by the post page. */
    ogp?: Map<string, Promise<import('./lib/ogp').OgpData | null>>;
    /** Speaker Deck player data by URL, prefetched by the post page. */
    speakerDecks?: Map<
      string,
      Promise<import('./lib/speaker-deck').SpeakerDeckData | null>
    >;
  }
}

declare namespace Cloudflare {
  interface Env {
    ASSETS: Fetcher;
  }
}
