# Architecture decisions

Each decision is recorded as a short ADR: the context that forced a choice, the
choice itself, and what it costs. Decisions are numbered and never rewritten —
if one is reversed, a new ADR supersedes it and the old file is marked
`Superseded`.

| ADR                                             | Decision                                                         | Status   |
| ----------------------------------------------- | ---------------------------------------------------------------- | -------- |
| [0001](0001-pnpm-monorepo.md)                   | Consolidate both repositories into a pnpm monorepo               | Accepted |
| [0002](0002-static-client-only-architecture.md) | Keep UniMaps a client-only static SPA                            | Accepted |
| [0003](0003-leaflet-carto-map-stack.md)         | Preserve the Leaflet + CARTO raster map stack                    | Accepted |
| [0004](0004-incremental-typescript-adoption.md) | Adopt TypeScript incrementally, keeping UI code in JSX           | Accepted |
| [0005](0005-shared-domain-package.md)           | Put geo/category/search logic in `@unimaps/shared`               | Accepted |
| [0006](0006-nginx-unprivileged-runtime.md)      | Serve the build with unprivileged nginx, TLS outside             | Accepted |
| [0007](0007-legacy-prototype-preserved.md)      | Keep the static prototype under `legacy/`, outside the workspace | Accepted |
| [0008](0008-licensing-pending.md)               | Ship as `UNLICENSED` until ownership is confirmed                | Pending  |

## Writing a new ADR

1. Copy the structure of an existing file.
2. Use the next free number and a short kebab-case slug.
3. State the **decision** in the imperative ("Use …", "Preserve …"), not as a
   discussion.
4. List the consequences you are accepting, including the bad ones.
5. Reference audit finding IDs (`UNI-###`) where a consequence is a known gap,
   and add the ADR to the table above.

## Related

- [Architecture overview](../architecture/overview.md)
- [Migration report](../migration/README.md)
- [Post-migration audit](../audit/2026-11-28/README.md)
