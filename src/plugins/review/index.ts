import type { PluginDescriptor } from 'emdash';
import { definePlugin } from 'emdash';

const ID = 'review';
const VERSION = '0.1.0';
const ADMIN_ENTRY = '/src/plugins/review/admin.tsx';

/** Adds a panel to the post editor that checks the unsaved body with textlint. */
export function reviewPlugin(): PluginDescriptor {
  return {
    id: ID,
    version: VERSION,
    format: 'native',
    entrypoint: '/src/plugins/review/index.ts',
    adminEntry: ADMIN_ENTRY,
  };
}

export function createPlugin() {
  return definePlugin({
    id: ID,
    version: VERSION,
    displayName: '校正',
    admin: { entry: ADMIN_ENTRY },
  });
}
