# Architecture overview

## Context

UniMaps is a **client-only single-page application** in production. The browser
loads a static bundle, fetches JSON/GeoJSON campus files over HTTP and renders
them with Leaflet.

There is no database or writable backend. The repository also contains
`apps/api`, a **read-only auxiliary HTTP API** over the same campus files, used
for local development (`pnpm dev`) and tooling. It is not part of the production
container, so the deployed topology below remains entirely static.

```
┌──────────────┐        HTTPS         ┌─────────────────────────────┐
│   Browser    │ ───────────────────► │ Static host (nginx / CDN)   │
│  UniMaps SPA │ ◄─────────────────── │ index.html + assets + /data │
└──────┬───────┘                      └─────────────────────────────┘
       │
       │ tiles / fonts / marker images (third parties)
       ├──────────────► https://*.basemaps.cartocdn.com
       ├──────────────► https://unpkg.com
       └──────────────► https://fonts.googleapis.com / fonts.gstatic.com
```

### Runtime topology

| Component         | Responsibility                                                          |
| ----------------- | ----------------------------------------------------------------------- |
| `apps/app`        | React SPA: map, search, favourites, routing UI, deep links              |
| `apps/api`        | Read-only HTTP API over `/data` (development/tooling; not deployed)     |
| `@unimaps/shared` | Framework-free domain logic: types, GeoJSON helpers, categories, search |
| Static server     | nginx-unprivileged container (or any static host)                       |
| Campus data       | Operator-provided JSON/GeoJSON under `/data/`                           |

There is **no writable backend**, so features that would normally need one (real
routing, accounts, analytics, live occupancy) are out of scope by construction.
The existing "routing" is a straight line between two points with a
distance-based walking estimate. `apps/api` only re-exposes the static dataset.

## Request flow

1. `index.html` loads the hashed JS/CSS bundle.
2. `App` mounts `useCampusData`, which fetches `/data/campuses.json`.
3. The first campus becomes active; `geo.json` and `places.json` are fetched in
   parallel.
4. The Zustand store receives the data and Leaflet layers are (re)built.
5. UI overlays (header, campus bar, legend, detail sheet, panels) subscribe to
   the same store.

Data loading is fail-soft: a failed fetch produces a transient toast and the app
continues with an empty map. See the audit finding **UNI-003**.

## Deployment topology

```
Internet ──► Platform reverse proxy (TLS) ──► unimaps-app container :8080
                                                   │
                                                   └── nginx (uid 101, read-only rootfs)
                                                       ├── /            → index.html
                                                       ├── /assets/*    → immutable cache
                                                       ├── /data/*      → operator data
                                                       └── /healthz     → 200 ok
```

TLS is terminated outside the container. Compose files never publish TLS ports
and never contain secrets.

## Architectural constraints

- **Static-first**: everything must work from files; no server-side rendering.
- **Single client**: one student-facing SPA. There is no admin UI or separate
  marketing site in the codebase, so none was invented during the migration.
- **Provider-bound**: map tiles come from CARTO's public raster service and
  marker icons from unpkg. Both are external dependencies at runtime.
- **Coordinate contract**: GeoJSON `[lng, lat]` in files, `[lat, lng]` in
  Leaflet-facing code. Mixing them silently moves markers to the wrong place.

## Related documents

- [Frontend architecture](frontend.md)
- [Data model](data-model.md)
- [Deployment](../deployment/overview.md)
- [ADR 0001 — pnpm monorepo](../decisions/0001-pnpm-monorepo.md)
