# ADR 0005 — Put domain logic in `@unimaps/shared`, consumed as source

- Status: Accepted
- Date: 2026-11-28

## Context

Campus data joins three concerns that are easy to get subtly wrong:

- the **coordinate contract** (GeoJSON `[lng, lat]` vs Leaflet `[lat, lng]`),
- **category styling** (colors, labels, fallback for unknown categories),
- **search** (Fuse.js index, intent detection, distance re-ranking).

These were inside the app and intertwined with React and Leaflet. Any future
client (admin tool, public site, native shell) would have to copy them.

## Decision

Extract the framework-agnostic parts into `packages/shared`:

```
packages/shared/src/
├── types.ts       # Campus, Place, Geometry, FeatureCollection, LayerKey
├── geo.ts         # haversine, fmtDist, fmtWalk, featureCenter, findFeature
├── categories.ts  # CATEGORIES, CAT_KEYS, getCat, DEFAULT_CAT
├── search.ts      # buildIndex, aiSearch, detectIntent, normalize
└── index.ts       # re-exports
```

The package is **published to the workspace as source**: `exports` maps `.` to
`./src/index.ts`, so Vite compiles it as part of the app and HMR works without a
watch build. There is no `build` script today; one would be added only when a
non-bundler consumer appears.

## Consequences

- One definition of coordinates, categories and search; tests live next to the
  logic and run in a Node environment.
- The package must stay free of React, DOM and Leaflet imports. `featureCenter`
  returns Leaflet-order `Position` but imports nothing from Leaflet.
- `packages/shared` cannot be published to a registry as-is (no emitted output,
  `private: true`).
- Consumers (currently only `apps/app`) transpile its TypeScript; a plain Node
  consumer would need a build step.

## Alternatives considered

- **Keep helpers in `apps/app/src/lib`.** Rejected: no boundary enforcement, and
  Leaflet-facing code would creep back in.
- **Emit `dist` and consume the build.** Rejected: extra build step and stale
  artifacts during development for a single consumer.

## References

- [Data model](../architecture/data-model.md)
- [Monorepo architecture](../architecture/overview.md)
