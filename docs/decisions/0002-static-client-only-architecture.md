# ADR 0002 — Keep UniMaps a client-only static SPA

- Status: Accepted
- Date: 2026-11-28

## Context

UniMaps renders a campus map from JSON/GeoJSON files fetched at runtime. There
is no server code, database, session or API in either source repository. Every
feature that exists — map, markers, polygons, search, favourites, layers,
heatmap, geolocation, straight-line routing — runs entirely in the browser.

The migration asked for a professional monorepo, not a product rewrite. The
risk of introducing a backend "because a monorepo usually has one" is a
half-built API with no callers.

## Decision

Preserve the static, client-only architecture:

- The deployable artifact is `apps/app/dist`, served by any static host.
- Campus data is operator-provided JSON/GeoJSON under `/data/`.
- No server application, API service, database or queue is added.
- The repository keeps a single application (`apps/app`); no `apps/web` or
  `apps/admin` was invented, because no landing page or admin UI exists.

## Consequences

- Deployment is a stateless container or CDN — no migrations, backups or
  database credentials to manage.
- Features that require a server (true turn-by-turn routing, accounts, live
  occupancy, analytics, remote content management) cannot be built without a
  new decision and a new application.
- Data correctness is the operator's responsibility: the client validates
  almost nothing (see audit `UNI-001`, `UNI-018`) and the app fails soft to an
  empty map.
- Secrets cannot exist client-side; any future map-provider key must be
  restricted by referrer and is public by construction.

## Alternatives considered

- **Add a small API for routing.** Rejected for the migration: it would need a
  routing graph dataset that does not exist, and no requirement asked for it.
- **Server-side rendering for SEO.** Rejected: there is no per-place content to
  index yet, and SSR would add a Node runtime to a static product.

## References

- [Architecture overview](../architecture/overview.md)
- [Audit: architecture](../audit/2026-11-28/architecture-audit.md)
