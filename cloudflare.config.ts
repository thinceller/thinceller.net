import { bindings, defineConfig, exports, triggers } from 'cf/config';

export default defineConfig({
  worker: {
    name: 'thinceller-net-emdash',
    compatibilityDate: '2026-02-24',
    compatibilityFlags: ['nodejs_compat'],
    entrypoint: './src/worker.ts',
    domains: ['new.thinceller.net'],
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
    triggers: [
      // The apex is served by a route over a proxied placeholder A record (192.0.2.1). If the route
      // is dropped or the record stops being proxied, the site goes down.
      triggers.fetch({ pattern: 'thinceller.net/*', zone: 'thinceller.net' }),
      triggers.scheduled({
        schedule: '* * * * *',
      }),
    ],
    env: {
      // Audience tag of the Access application that covers thinceller.net/_emdash and all of new.thinceller.net.
      CF_ACCESS_AUDIENCE: bindings.text(
        'f48e4b4ac488b0e8e349dcf403aa9408591155881021442eac709bd30dde72c0',
      ),
      DB: bindings.d1({
        name: 'thinceller-net-emdash',
      }),
      MEDIA: bindings.r2({
        name: 'thinceller-net-emdash-media',
      }),
      EMDASH_ROOMS: bindings.durableObject({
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
});
