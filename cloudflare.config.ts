import { bindings, defineConfig, exports, triggers } from 'cf/config';

export const PRODUCTION_DATABASE = {
  name: 'thinceller-net-emdash',
  id: 'efc01ba2-3744-498a-a9f6-f919fb2b83e1',
};
export const PREVIEW_DATABASE = {
  name: 'thinceller-net-emdash-preview',
  id: '13c6fae8-8dc5-40e6-bc25-0625a30b5fc3',
};
export const PRODUCTION_BUCKET = 'thinceller-net-emdash-media';
export const PREVIEW_BUCKET = 'thinceller-net-emdash-media-preview';
const PREVIEW_SESSION_KV_ID = '189ef0901e7b478a896a488a1f87fefb';

export default defineConfig(({ isPreview }) => ({
  worker: {
    name: 'thinceller-net-emdash',
    compatibilityDate: '2026-02-24',
    compatibilityFlags: ['nodejs_compat'],
    entrypoint: './src/worker.ts',
    domains: ['new.thinceller.net'],
    previewUrls: true,
    // The D1 primary runs in Osaka (KIX). Every render makes several D1 round trips, so keep the Worker beside it.
    placement: { mode: 'targeted', region: 'aws:ap-northeast-3' },
    observability: { enabled: true },
    // Site imports and exports need Workers Paid; Free's 10 ms CPU limit is unsuitable for media hashing.
    // For larger transfers, optionally set a higher CPU limit and redeploy after changing the plan or setting.
    // limits: {
    // 	cpuMs: 300000,
    // },
    // EmDash publishes scheduled posts and runs maintenance from this trigger. Every minute is
    // the interval it expects; a slower one delays scheduled posts.
    // Preview uploads fail if any trigger is set.
    triggers: isPreview
      ? undefined
      : [
          // The apex is served by a route over a proxied placeholder A record (192.0.2.1). If the route
          // is dropped or the record stops being proxied, the site goes down.
          triggers.fetch({
            pattern: 'thinceller.net/*',
            zone: 'thinceller.net',
          }),
          triggers.scheduled({
            schedule: '* * * * *',
          }),
        ],
    env: {
      // Audience tag of the Access application that covers thinceller.net/_emdash and all of new.thinceller.net.
      CF_ACCESS_AUDIENCE: bindings.text(
        'f48e4b4ac488b0e8e349dcf403aa9408591155881021442eac709bd30dde72c0',
      ),
      // EmDash migrates the database on the first request, so a Preview must never use the production one.
      DB: bindings.d1(isPreview ? PREVIEW_DATABASE : PRODUCTION_DATABASE),
      MEDIA: bindings.r2({
        name: isPreview ? PREVIEW_BUCKET : PRODUCTION_BUCKET,
      }),
      // Astro adds this binding itself, but Previews drop a KV binding without an ID.
      SESSION: isPreview && bindings.kv({ id: PREVIEW_SESSION_KV_ID }),
      // This binding always targets production, even from a Preview. EmDash works without it.
      EMDASH_ROOMS:
        !isPreview &&
        bindings.durableObject({
          worker: 'thinceller-net-emdash',
          exportName: 'EmDashRoom',
        }),
      // Sandboxed plugins require Worker Loader, available on Workers paid plans. Uncomment to enable:
      // LOADER: bindings.workerLoader(),
    },
    exports: {
      EmDashRoom: exports.durableObject({
        storage: 'sqlite',
      }),
    },
  },
}));
