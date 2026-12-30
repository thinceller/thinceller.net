import type { PluginDescriptor } from 'emdash';
import { definePlugin } from 'emdash';

const ID = 'speaker-deck';
const VERSION = '0.1.0';

/**
 * Speaker Deck slides, embedded from the URL of the deck.
 * Rendered by src/components/post/SpeakerDeck.astro.
 */
export function speakerDeckPlugin(): PluginDescriptor {
  return {
    id: ID,
    version: VERSION,
    format: 'native',
    entrypoint: '/src/plugins/speaker-deck/index.ts',
  };
}

export function createPlugin() {
  return definePlugin({
    id: ID,
    version: VERSION,
    displayName: 'Speaker Deck',
    admin: {
      portableTextBlocks: [
        {
          type: 'speakerDeck',
          label: 'Speaker Deck',
          description: 'Speaker Deck のスライドを埋め込む',
          category: '埋め込み',
          placeholder: 'https://speakerdeck.com/user/slide',
        },
      ],
    },
  });
}
