# Content Pools

Cross-cutting seam for Content API resources that are read by client components
but must be fetched on the server and hydrated into the React Query cache.

## Entry points

- `@/platform/content-pools` — client-safe: `usePool`, `getContentPool`,
  `fetchContentPool`, and the `ContentPoolType` / `ContentPoolItem` types.
- `@/platform/content-pools/server` — server-only: `prefetchContentPools` and
  the `ContentPoolsBoundary` server component.

Keeping the entries separate matters: the server entry imports the DI server
container, and importing it from a client component must fail the build rather
than silently ship server code.

## Contract

- `usePool<T>(type)` reads only the hydrated cache. The query function refuses to
  run in the browser, so a pool that was not prefetched renders empty.
- Global pools (page-title variants, newsletter, chat bubble, prize wheel) are
  prefetched in the locale layouts.
- Page-scoped pools are wrapped in `ContentPoolsBoundary` so each route ships
  only the pools it uses.
- `staleTime` and `gcTime` are infinite; freshness comes from ISR revalidation
  (`revalidate: 3600`) and proactive invalidation when the Content API releases
  content.
- `getContentPool` degrades to `undefined`; `fetchContentPool` throws. Use the
  graceful variant in services that merely enrich a page, the throwing variant
  for prefetching.
- Pools are not bundled translations: every locale, including English, is served
  by the Content API.

See `adr/0029-content-resource-model-pools-and-dedicated-endpoints.md`.
